
import fs from 'node:fs'
import path from 'node:path'

import { createClient, type Client } from '@libsql/client'
import { drizzle, type LibSQLDatabase } from 'drizzle-orm/libsql'

import { LANGUAGE_CODES, normalizeLanguage } from '@/lib/languages'
import { derivePostContent } from '@/lib/markdown-utils'

import * as schema from './schema'

/**
 * One driver for both local development and production:
 * - local:      DATABASE_URL=file:./data/rememoi.db
 * - production: DATABASE_URL=libsql://<db>-<org>.turso.io + DATABASE_AUTH_TOKEN
 */

let client: Client | null = null
let database: LibSQLDatabase<typeof schema> | null = null
let schemaReady: Promise<void> | null = null

function ensureLocalDirectory(url: string) {
  if (!url.startsWith('file:')) return
  const filePath = url.slice('file:'.length)
  if (/^[a-z]+:\/\//i.test(filePath)) return
  const absolute = path.isAbsolute(filePath)
    ? filePath
    : path.resolve(/* turbopackIgnore: true */ process.cwd(), filePath)
  fs.mkdirSync(path.dirname(absolute), { recursive: true })
}

export function getClient() {
  if (!client) {
    const url = process.env.DATABASE_URL || 'file:./data/rememoi.db'
    ensureLocalDirectory(url)
    client = createClient({
      url,
      authToken: process.env.DATABASE_AUTH_TOKEN || undefined
    })
  }
  return client
}

export function getDb() {
  if (!database) {
    database = drizzle(getClient(), { schema })
  }
  return database
}

const DDL = [
  `CREATE TABLE IF NOT EXISTS posts (
    id TEXT PRIMARY KEY NOT NULL,
    slug TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    body TEXT NOT NULL,
    format TEXT NOT NULL,
    status TEXT NOT NULL,
    pinned INTEGER NOT NULL DEFAULT 0,
    comments_enabled INTEGER NOT NULL DEFAULT 1,
    language TEXT,
    tags TEXT NOT NULL,
    hero_image TEXT,
    publish_date INTEGER NOT NULL,
    updated_date INTEGER,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    words INTEGER NOT NULL DEFAULT 0,
    minutes_read TEXT NOT NULL DEFAULT ''
  )`,
  'CREATE UNIQUE INDEX IF NOT EXISTS posts_slug_unique ON posts(slug)',
  'CREATE INDEX IF NOT EXISTS posts_status_idx ON posts(status)',
  'CREATE INDEX IF NOT EXISTS posts_publish_date_idx ON posts(publish_date)',
  `CREATE TABLE IF NOT EXISTS images (
    id TEXT PRIMARY KEY NOT NULL,
    filename TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    size INTEGER NOT NULL,
    width INTEGER,
    height INTEGER,
    data BLOB NOT NULL,
    storage TEXT NOT NULL DEFAULT 'db',
    storage_key TEXT,
    created_at INTEGER NOT NULL
  )`
]

const TABLES_EXIST_SQL = `SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('posts', 'images')`

async function schemaExists() {
  try {
    const result = await getClient().execute(TABLES_EXIST_SQL)
    return result.rows.length >= 2
  } catch {
    return false
  }
}

function isLockedError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error)
  return /busy|locked|SQLITE_BUSY/i.test(message)
}

async function migrateImageColumns() {
  const client = getClient()
  const result = await client.execute('PRAGMA table_info(images)')
  const columns = new Set(result.rows.map((row) => String(row.name)))
  const statements: string[] = []
  if (!columns.has('storage')) {
    statements.push("ALTER TABLE images ADD COLUMN storage TEXT NOT NULL DEFAULT 'db'")
  }
  if (!columns.has('storage_key')) {
    statements.push('ALTER TABLE images ADD COLUMN storage_key TEXT')
  }
  if (statements.length === 0) return

  try {
    await client.batch(statements, 'write')
  } catch (error) {
    // Another build worker may have added the columns concurrently.
    const message = error instanceof Error ? error.message : String(error)
    if (!/duplicate column|already exists/i.test(message)) throw error
  }
}

/**
 * Reading stats used to live only in the markdown body, so every listing had to
 * select and re-parse it. They are stored next to the row now; this adds the
 * columns in place on existing databases and backfills them once.
 */
async function migratePostSummaryColumns() {
  const client = getClient()
  const result = await client.execute('PRAGMA table_info(posts)')
  const columns = new Set(result.rows.map((row) => String(row.name)))
  const statements: string[] = []
  if (!columns.has('words')) {
    statements.push('ALTER TABLE posts ADD COLUMN words INTEGER NOT NULL DEFAULT 0')
  }
  if (!columns.has('minutes_read')) {
    statements.push("ALTER TABLE posts ADD COLUMN minutes_read TEXT NOT NULL DEFAULT ''")
  }
  if (statements.length > 0) {
    try {
      await client.batch(statements, 'write')
    } catch (error) {
      // Another build worker may have added the columns concurrently.
      const message = error instanceof Error ? error.message : String(error)
      if (!/duplicate column|already exists/i.test(message)) throw error
    }
  }

  await backfillPostSummaryColumns()
}

const BACKFILL_BATCH_SIZE = 100

/** `minutes_read = ''` marks a row whose reading stats were never derived. */
async function backfillPostSummaryColumns() {
  const client = getClient()
  const pending = await client.execute("SELECT id, body FROM posts WHERE minutes_read = ''")
  if (pending.rows.length === 0) return

  try {
    const updates = pending.rows.map((row) => {
      const { words, minutesRead } = derivePostContent(String(row.body ?? ''))
      return {
        sql: 'UPDATE posts SET words = ?, minutes_read = ? WHERE id = ?',
        args: [words, minutesRead, String(row.id)]
      }
    })
    for (let start = 0; start < updates.length; start += BACKFILL_BATCH_SIZE) {
      await client.batch(updates.slice(start, start + BACKFILL_BATCH_SIZE), 'write')
    }
    console.log(`[db] backfilled reading stats for ${updates.length} post(s)`)
  } catch (error) {
    // Listings still render: readers fall back to values derived from `words`.
    console.warn('[db] failed to backfill post reading stats:', error)
  }
}

/**
 * Rewrites legacy free-text languages (`English`, `中文`, …) to canonical codes.
 * Listings compare `language` with `=`, so the column has to be canonical before
 * any query runs; rows already using a canonical code are skipped.
 */
export async function normalizeStoredLanguages() {
  const client = getClient()
  const placeholders = LANGUAGE_CODES.map(() => '?').join(', ')
  const result = await client.execute({
    sql: `SELECT id, language FROM posts WHERE language IS NOT NULL AND language NOT IN (${placeholders})`,
    args: [...LANGUAGE_CODES]
  })

  const updates = []
  for (const row of result.rows) {
    const current = String(row.language)
    const normalized = normalizeLanguage(current)
    if (!normalized || normalized === current) continue
    updates.push({
      sql: 'UPDATE posts SET language = ? WHERE id = ?',
      args: [normalized, String(row.id)]
    })
  }
  if (updates.length === 0) return

  await client.batch(updates, 'write')
  console.log(`[db] normalized language on ${updates.length} post(s)`)
}

async function createSchema() {
  const client = getClient()

  try {
    await client.execute('PRAGMA busy_timeout = 5000')
  } catch {
    // Remote libSQL may not expose PRAGMA execution; retries below still help.
  }

  // Fast path: `pnpm db:setup` has already created the tables. This avoids
  // concurrent DDL writes when Next.js spawns several build workers. Existing
  // deployments still get the media storage columns added in place.
  if (await schemaExists()) {
    await migrateImageColumns()
    await migratePostSummaryColumns()
    await normalizeStoredLanguages()
    return
  }

  for (let attempt = 1; attempt <= 4; attempt += 1) {
    try {
      await client.batch(DDL, 'write')
      await migrateImageColumns()
      await migratePostSummaryColumns()
      await normalizeStoredLanguages()
      return
    } catch (error) {
      if (attempt === 4 || !isLockedError(error)) throw error
      await new Promise((resolve) => setTimeout(resolve, attempt * 150))
    }
  }
}

/**
 * Creates tables when they do not exist yet. Kept idempotent so the project can
 * be bootstrapped with `pnpm db:setup` and also works on a fresh remote libSQL
 * database.
 */
export async function ensureSchema() {
  if (!schemaReady) {
    schemaReady = createSchema().catch((error) => {
      schemaReady = null
      throw error
    })
  }
  return schemaReady
}
