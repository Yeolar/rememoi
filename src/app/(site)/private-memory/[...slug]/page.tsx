import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'

import { Trans } from '@/components/i18n/Trans'
import { PostArticle } from '@/components/memory/PostArticle'
import { getAdminSession } from '@/lib/auth-guards'
import { buildMetadata } from '@/lib/metadata'
import { getAdjacentPosts, getPrivatePostBySlug } from '@/lib/posts'
import { absoluteUrl } from '@/lib/utils'

export const dynamic = 'force-dynamic'

type PrivatePostPageProps = {
  params: Promise<{ slug: string[] }>
}

function toSlug(parts: string[]) {
  return parts.map((part) => decodeURIComponent(part)).join('/')
}

function privateRobots(): Metadata['robots'] {
  return { index: false, follow: false }
}

export async function generateMetadata({ params }: PrivatePostPageProps): Promise<Metadata> {
  const { slug } = await params
  const session = await getAdminSession()
  if (!session) return { title: 'Private memory', robots: privateRobots() }

  const post = await getPrivatePostBySlug(toSlug(slug))
  if (!post) return { title: 'Private memory', robots: privateRobots() }

  return {
    ...buildMetadata({
      title: post.title,
      description: post.description,
      path: `/private-memory/${post.slug}`
    }),
    robots: privateRobots()
  }
}

export default async function PrivatePostPage({ params }: PrivatePostPageProps) {
  const { slug } = await params
  const session = await getAdminSession()
  if (!session) {
    redirect(`/admin/login?callbackUrl=${encodeURIComponent(`/private-memory/${toSlug(slug)}`)}`)
  }

  const post = await getPrivatePostBySlug(toSlug(slug))
  if (!post) notFound()

  const { prev, next } = await getAdjacentPosts(post.slug, { statuses: ['private'] })

  return (
    <PostArticle
      post={post}
      prev={prev}
      next={next}
      canEdit
      backHref='/private-memory'
      backTitle={<Trans en='Private memory' zh='私有记忆' />}
      postBasePath='/private-memory'
      articleUrl={absoluteUrl(`/private-memory/${post.slug}`)}
    />
  )
}
