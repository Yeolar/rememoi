import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { PostArticle } from '@/components/memory/PostArticle'
import siteConfig from '@/config/site'
import { canViewPrivatePosts } from '@/lib/auth-guards'
import { getOpenGraphLocale } from '@/lib/languages'
import { buildMetadata } from '@/lib/metadata'
import { getAdjacentPosts, getPostBySlug, getVisiblePostSummaries } from '@/lib/posts'

type PostPageProps = {
  params: Promise<{ slug: string[] }>
}

function toSlug(parts: string[]) {
  return parts.map((part) => decodeURIComponent(part)).join('/')
}

export async function generateStaticParams() {
  const posts = await getVisiblePostSummaries()
  return posts.map((post) => ({ slug: post.slug.split('/') }))
}

export async function generateMetadata({ params }: PostPageProps): Promise<Metadata> {
  const { slug } = await params
  const includePrivate = await canViewPrivatePosts()
  const post = await getPostBySlug(toSlug(slug), { includePrivate })
  if (!post) return buildMetadata({ title: 'Post not found', path: '/memory' })

  return buildMetadata({
    title: post.title,
    description: post.description,
    path: `/memory/${post.slug}`,
    ogImage: post.heroImage?.src ?? siteConfig.socialCard,
    ogLocale: getOpenGraphLocale(post.language),
    contentLanguage: post.language,
    article: {
      publishedTime: post.publishDateISO,
      modifiedTime: post.updatedDateISO,
      authors: [siteConfig.author],
      tags: post.tags
    }
  })
}

export default async function PostPage({ params }: PostPageProps) {
  const { slug } = await params
  const includePrivate = await canViewPrivatePosts()
  const post = await getPostBySlug(toSlug(slug), { includePrivate })
  if (!post) notFound()
  if (process.env.NODE_ENV === 'production' && post.draft) notFound()

  const { prev, next } = await getAdjacentPosts(post.slug, { includePrivate })

  return <PostArticle post={post} prev={prev} next={next} canEdit={includePrivate} />
}
