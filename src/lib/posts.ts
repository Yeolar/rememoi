import { and, count, desc, eq, inArray, ne, sql } from 'drizzle-orm'

import siteConfig from '@/config/site'
import { ensureSchema, getDb } from '@/lib/db'
import {
  posts,
  postSummaryColumns,
  type PostRow,
  type PostSummaryRow
} from '@/lib/db/schema'
import { derivePostContent } from '@/lib/markdown-utils'
import { getLanguageLabel, normalizeLanguage } from '@/lib/languages'
import { formatMinutes } from '@/lib/utils'
import type { Post, PostLink, PostStatus, PostSummary } from '@/types'

const isDevelopment = process.env.NODE_ENV !== 'production'

export type PostVisibilityOptions = {
  /** Include private posts for a signed-in admin. */
  includePrivate?: boolean
  /**
   * Explicit status set for a dedicated view (the private-memory pages use
   * `['private']`). Takes precedence over `includePrivate`.
   */
  statuses?: PostStatus[]
}

export type PostFilterOptions = PostVisibilityOptions & {
  /** Only posts carrying this tag. Tags are stored lower-cased. */
  tag?: string
  /** Only posts in this canonical language code. */
  language?: string
}

export type PostListOptions = PostFilterOptions & {
  limit?: number
  offset?: number
}

type TagSource = { tags: readonly string[] }
type LanguageSource = { language?: string | null }

function rowToPost(row: PostRow): Post {
  const derived = derivePostContent(row.body)
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    publishDate: row.publishDate,
    updatedDate: row.updatedDate ?? undefined,
    publishDateISO: row.publishDate.toISOString(),
    updatedDateISO: row.updatedDate?.toISOString(),
    heroImage: row.heroImage ?? undefined,
    tags: row.tags ?? [],
    language: normalizeLanguage(row.language) ?? row.language ?? undefined,
    draft: row.status === 'draft',
    private: row.status === 'private',
    status: row.status,
    pin: row.pinned,
    comment: row.commentsEnabled,
    minutesRead: derived.minutesRead,
    words: derived.words,
    headings: derived.headings,
    body: row.body,
    plainText: derived.plainText,
    format: row.format,
    sourcePath: ''
  }
}

/** Maps a body-free row. No markdown is parsed here. */
function rowToSummary(row: PostSummaryRow): PostSummary {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    publishDate: row.publishDate,
    updatedDate: row.updatedDate ?? undefined,
    publishDateISO: row.publishDate.toISOString(),
    updatedDateISO: row.updatedDate?.toISOString(),
    heroImage: row.heroImage ?? undefined,
    tags: row.tags ?? [],
    language: normalizeLanguage(row.language) ?? row.language ?? undefined,
    draft: row.status === 'draft',
    private: row.status === 'private',
    status: row.status,
    pin: row.pinned,
    comment: row.commentsEnabled,
    // Stored at write time; the fallback only covers rows written before the
    // reading stats existed and never backfilled.
    minutesRead: row.minutesRead || formatMinutes(row.words / 200),
    words: row.words
  }
}

/**
 * Posts visible to the current viewer. Drafts are visible while developing,
 * and private posts are added for a signed-in admin.
 */
function visibleStatuses(options: PostVisibilityOptions): PostStatus[] {
  if (options.statuses && options.statuses.length > 0) return options.statuses
  return options.includePrivate
    ? isDevelopment
      ? ['draft', 'published', 'private']
      : ['published', 'private']
    : isDevelopment
      ? ['draft', 'published']
      : ['published']
}

/**
 * SQL predicate for the visibility rules plus the optional tag / language
 * filters. Tag filtering runs against the JSON column with `json_each`, so the
 * work happens in SQLite instead of filtering a fully fetched list in Node.
 */
function postConditions(options: PostFilterOptions) {
  const conditions = [inArray(posts.status, visibleStatuses(options))]
  if (options.tag) {
    conditions.push(
      sql`exists (select 1 from json_each(${posts.tags}) where json_each.value = ${options.tag.toLowerCase()})`
    )
  }
  if (options.language) {
    conditions.push(eq(posts.language, options.language))
  }
  return and(...conditions)
}

/**
 * List-shaped posts: everything a card needs, without `body`, `format` or the
 * derived markdown (headings / plain text). Prefer this over `getPublishedPosts`
 * for anything that only renders a listing.
 */
export async function getVisiblePostSummaries(
  options: PostListOptions = {}
): Promise<PostSummary[]> {
  await ensureSchema()
  const query = getDb()
    .select(postSummaryColumns)
    .from(posts)
    .where(postConditions(options))
    .orderBy(desc(posts.pinned), desc(posts.publishDate))
  const rows =
    options.limit === undefined
      ? await query
      : await query.limit(options.limit).offset(options.offset ?? 0)
  return rows.map(rowToSummary)
}

/** Only published posts, list shape — used by the public API and sitemap. */
export async function getPublishedPostSummaries(): Promise<PostSummary[]> {
  await ensureSchema()
  const rows = await getDb()
    .select(postSummaryColumns)
    .from(posts)
    .where(eq(posts.status, 'published'))
    .orderBy(desc(posts.pinned), desc(posts.publishDate))
  return rows.map(rowToSummary)
}

/** Only published posts, with body — used by RSS and the search index. */
export async function getPublishedPosts(): Promise<Post[]> {
  await ensureSchema()
  const rows = await getDb()
    .select()
    .from(posts)
    .where(eq(posts.status, 'published'))
    .orderBy(desc(posts.pinned), desc(posts.publishDate))
  return rows.map(rowToPost)
}

export async function countVisiblePosts(
  options: PostFilterOptions = {}
): Promise<number> {
  await ensureSchema()
  const [row] = await getDb()
    .select({ value: count() })
    .from(posts)
    .where(postConditions(options))
  return Number(row?.value ?? 0)
}

export type PostPage = {
  items: PostSummary[]
  currentPage: number
  totalPages: number
  totalItems: number
  pageSize: number
}

/**
 * One page of list-shaped posts, paginated in SQL: `LIMIT`/`OFFSET` plus a
 * `COUNT(*)` for the paginator, instead of loading every post and slicing.
 * `tag` / `language` narrow the set inside the query as well.
 */
export async function getVisiblePostPage(
  page: number,
  pageSize = siteConfig.content.memoryPageSize,
  options: PostFilterOptions = {}
): Promise<PostPage> {
  const totalItems = await countVisiblePosts(options)
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize))
  const currentPage = Math.min(Math.max(1, page), totalPages)
  const items = await getVisiblePostSummaries({
    ...options,
    limit: pageSize,
    offset: (currentPage - 1) * pageSize
  })
  return { items, currentPage, totalPages, totalItems, pageSize }
}

/**
 * Sidebar facets (tag / language counts) across all visible posts. Selects only
 * the two small columns involved — never the body.
 */
export async function getVisiblePostFacets(options: PostVisibilityOptions = {}) {
  await ensureSchema()
  const rows = await getDb()
    .select({ tags: posts.tags, language: posts.language })
    .from(posts)
    .where(inArray(posts.status, visibleStatuses(options)))
  return {
    tags: getAllTags(rows),
    languages: getAllLanguages(rows)
  }
}

/**
 * Private-only listing for `/private-memory`. `tag` / `language` filter inside
 * the same SQL query; facets come from `getPrivatePostFacets()`.
 */
export async function getPrivatePostPage(
  page: number,
  pageSize = siteConfig.content.memoryPageSize,
  options: { tag?: string; language?: string } = {}
): Promise<PostPage> {
  return getVisiblePostPage(page, pageSize, { ...options, statuses: ['private'] })
}

export async function getPrivatePostFacets() {
  return getVisiblePostFacets({ statuses: ['private'] })
}

/** One private post by slug; returns undefined for drafts or public posts. */
export async function getPrivatePostBySlug(slug: string): Promise<Post | undefined> {
  await ensureSchema()
  const [row] = await getDb()
    .select()
    .from(posts)
    .where(and(eq(posts.slug, slug), eq(posts.status, 'private')))
    .limit(1)
  return row ? rowToPost(row) : undefined
}

export async function getPostBySlug(
  slug: string,
  options: { includePrivate?: boolean } = {}
): Promise<Post | undefined> {
  await ensureSchema()
  const condition = options.includePrivate
    ? eq(posts.slug, slug)
    : and(eq(posts.slug, slug), ne(posts.status, 'private'))
  const [row] = await getDb().select().from(posts).where(condition).limit(1)
  return row ? rowToPost(row) : undefined
}

export async function getPublishedPostBySlug(slug: string): Promise<Post | undefined> {
  await ensureSchema()
  const [row] = await getDb()
    .select()
    .from(posts)
    .where(and(eq(posts.slug, slug), eq(posts.status, 'published')))
    .limit(1)
  return row ? rowToPost(row) : undefined
}

export async function getPostById(id: string) {
  await ensureSchema()
  const [row] = await getDb().select().from(posts).where(eq(posts.id, id)).limit(1)
  return row
}

export function sortPosts(postsToSort: Post[]) {
  return [...postsToSort].sort((a, b) => {
    if (a.pin !== b.pin) return Number(b.pin) - Number(a.pin)
    return b.publishDate.valueOf() - a.publishDate.valueOf()
  })
}

export function getAllLanguages(postList: readonly LanguageSource[]) {
  const counts = new Map<string, number>()
  for (const post of postList) {
    const code = normalizeLanguage(post.language)
    if (!code) continue
    counts.set(code, (counts.get(code) ?? 0) + 1)
  }
  return [...counts.entries()].sort((a, b) =>
    getLanguageLabel(a[0]).localeCompare(getLanguageLabel(b[0]))
  )
}

export function getAllTags(postList: readonly TagSource[]) {
  const counts = new Map<string, number>()
  for (const post of postList) {
    for (const tag of post.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1)
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
}

export function groupPostsByYear(postList: readonly PostSummary[]) {
  const groups = new Map<number, PostSummary[]>()
  for (const post of postList) {
    const year = (post.updatedDate ?? post.publishDate).getFullYear()
    if (!groups.has(year)) groups.set(year, [])
    groups.get(year)!.push(post)
  }
  return [...groups.entries()].sort((a, b) => b[0] - a[0])
}

/**
 * Previous / next links in the canonical listing order. Only `slug` and `title`
 * are selected: the article page must not load every post body to place itself.
 */
export async function getAdjacentPosts(
  slug: string,
  options: PostVisibilityOptions = {}
): Promise<{ prev?: PostLink; next?: PostLink }> {
  await ensureSchema()
  const rows = await getDb()
    .select({ slug: posts.slug, title: posts.title })
    .from(posts)
    .where(inArray(posts.status, visibleStatuses(options)))
    .orderBy(desc(posts.pinned), desc(posts.publishDate))
  const index = rows.findIndex((row) => row.slug === slug)
  return {
    prev: index > 0 ? rows[index - 1] : undefined,
    next: index >= 0 && index < rows.length - 1 ? rows[index + 1] : undefined
  }
}

export function paginate<T>(
  items: T[],
  page: number,
  pageSize = siteConfig.content.memoryPageSize
) {
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize))
  const currentPage = Math.min(Math.max(1, page), totalPages)
  const start = (currentPage - 1) * pageSize
  return {
    items: items.slice(start, start + pageSize),
    currentPage,
    totalPages,
    totalItems: items.length,
    pageSize
  }
}

export function isDraftVisible() {
  return isDevelopment
}
