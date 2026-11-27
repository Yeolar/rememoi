import { blob, index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'

import type { PostImage } from '@/types'

export const posts = sqliteTable(
  'posts',
  {
    id: text('id').primaryKey(),
    slug: text('slug').notNull(),
    title: text('title').notNull(),
    description: text('description').notNull(),
    body: text('body').notNull(),
    format: text('format', { enum: ['md', 'mdx'] }).notNull(),
    status: text('status', { enum: ['draft', 'published', 'private'] }).notNull(),
    pinned: integer('pinned', { mode: 'boolean' }).notNull(),
    commentsEnabled: integer('comments_enabled', { mode: 'boolean' }).notNull(),
    language: text('language'),
    tags: text('tags', { mode: 'json' }).$type<string[]>().notNull(),
    heroImage: text('hero_image', { mode: 'json' }).$type<PostImage | null>(),
    publishDate: integer('publish_date', { mode: 'timestamp_ms' }).notNull(),
    updatedDate: integer('updated_date', { mode: 'timestamp_ms' }),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
    /**
     * Reading stats derived from `body` when the post is written. They live in
     * their own columns so list queries can render reading time without
     * selecting (or parsing) the markdown body.
     */
    words: integer('words').notNull().default(0),
    minutesRead: text('minutes_read').notNull().default('')
  },
  (table) => [
    uniqueIndex('posts_slug_unique').on(table.slug),
    index('posts_status_idx').on(table.status),
    index('posts_publish_date_idx').on(table.publishDate)
  ]
)

export const images = sqliteTable('images', {
  id: text('id').primaryKey(),
  filename: text('filename').notNull(),
  mimeType: text('mime_type').notNull(),
  size: integer('size').notNull(),
  width: integer('width'),
  height: integer('height'),
  data: blob('data').notNull(),
  storage: text('storage', { enum: ['db', 'cos'] }).notNull().default('db'),
  storageKey: text('storage_key'),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull()
})

export type PostRow = typeof posts.$inferSelect
export type NewPostRow = typeof posts.$inferInsert
export type ImageRow = typeof images.$inferSelect

/**
 * Columns needed to render a post in a list. `body` is deliberately absent:
 * listings must never pull the markdown body over the wire.
 */
export const postSummaryColumns = {
  id: posts.id,
  slug: posts.slug,
  title: posts.title,
  description: posts.description,
  status: posts.status,
  pinned: posts.pinned,
  commentsEnabled: posts.commentsEnabled,
  language: posts.language,
  tags: posts.tags,
  heroImage: posts.heroImage,
  publishDate: posts.publishDate,
  updatedDate: posts.updatedDate,
  words: posts.words,
  minutesRead: posts.minutesRead
} as const

export type PostSummaryRow = {
  [K in keyof typeof postSummaryColumns]: (typeof posts.$inferSelect)[K]
}
