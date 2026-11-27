import { notFound } from 'next/navigation'

import { TagPostList } from '@/components/memory/TagPostList'
import siteConfig from '@/config/site'
import { canViewPrivatePosts } from '@/lib/auth-guards'
import { buildMetadata } from '@/lib/metadata'
import { safeDecode } from '@/lib/pagination'
import { getVisiblePostFacets, getVisiblePostPage } from '@/lib/posts'

type TagPageProps = {
  params: Promise<{ tag: string }>
}

export async function generateStaticParams() {
  const { tags } = await getVisiblePostFacets()
  return tags.map(([tag]) => ({ tag }))
}

export async function generateMetadata({ params }: TagPageProps) {
  const { tag } = await params
  const decoded = safeDecode(tag)
  return buildMetadata({
    title: `Tag: ${decoded}`,
    description: `View all posts with the tag - ${decoded}`,
    path: `/tags/${encodeURIComponent(decoded)}`
  })
}

export default async function TagPage({ params }: TagPageProps) {
  const { tag } = await params
  const decoded = safeDecode(tag)
  const includePrivate = await canViewPrivatePosts()
  const result = await getVisiblePostPage(1, siteConfig.content.memoryPageSize, {
    includePrivate,
    tag: decoded
  })
  if (result.totalItems === 0) notFound()

  return (
    <TagPostList
      tag={decoded}
      posts={result.items}
      currentPage={result.currentPage}
      totalPages={result.totalPages}
    />
  )
}
