import { randomUUID } from 'node:crypto'

import { and, desc, eq, ne } from 'drizzle-orm'

import { ensureSchema, getDb } from '@/lib/db'
import { normalizeLanguage } from '@/lib/languages'
import { posts, type PostRow } from '@/lib/db/schema'
import { derivePostContent } from '@/lib/markdown-utils'
import type { PostInput, PostUpdateInput } from '@/lib/validation'
import type { AdminPostDTO, PostImage } from '@/types'

function normalizeTags(tags: string[]) {
  return Array.from(new Set(tags.map((tag) => tag.trim().toLowerCase()).filter(Boolean)))
}

function normalizeHeroImage(image: PostImage | null | undefined): PostImage | null {
  if (!image?.src) return null
  return {
    src: image.src,
    alt: image.alt,
    width: image.width,
    height: image.height,
    color: image.color
  }
}

export function toAdminPost(row: PostRow): AdminPostDTO {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    body: row.body,
    format: row.format,
    status: row.status,
    pinned: row.pinned,
    commentsEnabled: row.commentsEnabled,
    language: normalizeLanguage(row.language) ?? row.language ?? null,
    tags: row.tags ?? [],
    heroImage: row.heroImage ?? null,
    publishDate: row.publishDate.toISOString(),
    updatedDate: row.updatedDate?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString()
  }
}

export async function listAdminPosts() {
  await ensureSchema()
  // Admins see the markdown in the editor only; the list never needs `body`.
  const rows = await getDb()
    .select({
      id: posts.id,
      slug: posts.slug,
      title: posts.title,
      description: posts.description,
      format: posts.format,
      status: posts.status,
      pinned: posts.pinned,
      commentsEnabled: posts.commentsEnabled,
      language: posts.language,
      tags: posts.tags,
      heroImage: posts.heroImage,
      publishDate: posts.publishDate,
      updatedDate: posts.updatedDate,
      createdAt: posts.createdAt,
      updatedAt: posts.updatedAt
    })
    .from(posts)
    .orderBy(desc(posts.updatedAt), desc(posts.publishDate))
  return rows.map((row) => ({
    ...row,
    language: normalizeLanguage(row.language) ?? row.language ?? null,
    tags: row.tags ?? [],
    heroImage: row.heroImage ?? null,
    publishDate: row.publishDate.toISOString(),
    updatedDate: row.updatedDate?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString()
  }))
}

export async function getAdminPost(id: string): Promise<AdminPostDTO | null> {
  await ensureSchema()
  const [row] = await getDb().select().from(posts).where(eq(posts.id, id)).limit(1)
  return row ? toAdminPost(row) : null
}

async function findSlugConflict(slug: string, excludeId?: string) {
  await ensureSchema()
  const condition = excludeId ? and(eq(posts.slug, slug), ne(posts.id, excludeId)) : eq(posts.slug, slug)
  const [row] = await getDb().select({ id: posts.id }).from(posts).where(condition).limit(1)
  return row
}

export async function uniqueSlug(base: string, excludeId?: string) {
  let candidate = base
  let suffix = 2
  while (await findSlugConflict(candidate, excludeId)) {
    candidate = `${base}-${suffix}`
    suffix += 1
  }
  return candidate
}

export async function createAdminPost(input: PostInput): Promise<AdminPostDTO> {
  await ensureSchema()
  const now = new Date()
  const slug = await uniqueSlug(input.slug)
  const derived = derivePostContent(input.body)
  const [row] = await getDb()
    .insert(posts)
    .values({
      id: randomUUID(),
      slug,
      title: input.title,
      description: input.description ?? '',
      body: input.body,
      format: input.format,
      status: input.status,
      pinned: input.pinned,
      commentsEnabled: input.commentsEnabled,
      language: normalizeLanguage(input.language) ?? null,
      tags: normalizeTags(input.tags),
      heroImage: normalizeHeroImage(input.heroImage),
      publishDate: input.publishDate,
      updatedDate: input.updatedDate ?? null,
      createdAt: now,
      updatedAt: now,
      words: derived.words,
      minutesRead: derived.minutesRead
    })
    .returning()
  return toAdminPost(row)
}

export async function updateAdminPost(
  id: string,
  input: PostUpdateInput
): Promise<AdminPostDTO | null> {
  await ensureSchema()
  const [existing] = await getDb().select().from(posts).where(eq(posts.id, id)).limit(1)
  if (!existing) return null

  const values: Partial<typeof posts.$inferInsert> = { updatedAt: new Date() }
  if (input.title !== undefined) values.title = input.title
  if (input.description !== undefined) values.description = input.description
  if (input.body !== undefined) {
    values.body = input.body
    // Keep the list-only reading stats in sync with the markdown.
    const derived = derivePostContent(input.body)
    values.words = derived.words
    values.minutesRead = derived.minutesRead
  }
  if (input.format !== undefined) values.format = input.format
  if (input.status !== undefined) values.status = input.status
  if (input.pinned !== undefined) values.pinned = input.pinned
  if (input.commentsEnabled !== undefined) values.commentsEnabled = input.commentsEnabled
  if (input.language !== undefined) values.language = normalizeLanguage(input.language) ?? null
  if (input.tags !== undefined) values.tags = normalizeTags(input.tags)
  if (input.heroImage !== undefined) values.heroImage = normalizeHeroImage(input.heroImage)
  if (input.publishDate !== undefined) values.publishDate = input.publishDate
  if (input.updatedDate !== undefined) values.updatedDate = input.updatedDate ?? null
  if (input.slug !== undefined && input.slug !== existing.slug) {
    values.slug = await uniqueSlug(input.slug, id)
  }

  const [row] = await getDb().update(posts).set(values).where(eq(posts.id, id)).returning()
  return row ? toAdminPost(row) : null
}

export async function deleteAdminPost(id: string) {
  await ensureSchema()
  const result = await getDb().delete(posts).where(eq(posts.id, id)).returning({ id: posts.id })
  return result.length > 0
}
