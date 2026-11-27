import { randomUUID } from 'node:crypto'
import fs from 'node:fs'

// Load env before importing modules that read process.env at call time.
for (const file of ['.env.local', '.env']) {
  if (fs.existsSync(file)) {
    try {
      process.loadEnvFile(file)
    } catch {
      // Ignore malformed env files; Next.js will surface the real error.
    }
  }
}

async function main() {
  const { ensureSchema, getDb, normalizeStoredLanguages } = await import('../src/lib/db/index')
  const { posts } = await import('../src/lib/db/schema')
  const { readSeedPosts } = await import('../src/lib/content-files')
  const { derivePostContent } = await import('../src/lib/markdown-utils')
  const { normalizeLanguage } = await import('../src/lib/languages')

  // `ensureSchema` also migrates columns and normalizes legacy languages.
  await ensureSchema()

  const force = process.argv.includes('--force')
  const existing = await getDb().select({ id: posts.id }).from(posts).limit(1)

  if (existing.length > 0 && !force) {
    console.log(`[db] database already contains posts — skipping seed (use --force to reseed)`)
    return
  }

  if (force) {
    await getDb().delete(posts)
    console.log('[db] cleared existing posts')
  }

  const seeds = readSeedPosts()
  for (const seed of seeds) {
    const createdAt = seed.publishDate
    const updatedAt = seed.updatedDate ?? seed.publishDate
    const derived = derivePostContent(seed.body)
    await getDb()
      .insert(posts)
      .values({
        id: randomUUID(),
        slug: seed.slug,
        title: seed.title,
        description: seed.description,
        body: seed.body,
        format: seed.format,
        status: seed.status,
        pinned: seed.pinned,
        commentsEnabled: seed.commentsEnabled,
        language: normalizeLanguage(seed.language) ?? null,
        tags: seed.tags,
        heroImage: seed.heroImage,
        publishDate: seed.publishDate,
        updatedDate: seed.updatedDate,
        createdAt,
        updatedAt,
        words: derived.words,
        minutesRead: derived.minutesRead
      })
      .onConflictDoNothing()
  }

  console.log(`[db] seeded ${seeds.length} post(s) from content/memory`)
  await normalizeStoredLanguages()
}

main().catch((error) => {
  console.error('[db] setup failed:', error)
  process.exit(1)
})
