import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { PostArticle } from '@/components/memory/PostArticle'
import { JsonLd } from '@/components/seo/JsonLd'
import siteConfig from '@/config/site'
import { getOpenGraphLocale } from '@/lib/languages'
import { buildMetadata } from '@/lib/metadata'
import { getAdjacentPosts, getPostBySlug, getVisiblePostSummaries } from '@/lib/posts'
import { postJsonLd } from '@/lib/structured-data'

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
  const post = await getPostBySlug(toSlug(slug))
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
  const post = await getPostBySlug(toSlug(slug))
  if (!post) notFound()
  if (process.env.NODE_ENV === 'production' && post.draft) notFound()

  const { prev, next } = await getAdjacentPosts(post.slug)

  return (
    <>
      <JsonLd data={postJsonLd(post)} />
      <PostArticle post={post} prev={prev} next={next} />
    </>
  )
}
