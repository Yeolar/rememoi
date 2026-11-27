import { notFound } from 'next/navigation'

import { TagPostList } from '@/components/memory/TagPostList'
import siteConfig from '@/config/site'
import { canViewPrivatePosts } from '@/lib/auth-guards'
import { buildMetadata } from '@/lib/metadata'
import { safeDecode } from '@/lib/pagination'
import { getVisiblePostFacets, getVisiblePostPage } from '@/lib/posts'

// Kept in sync with the (site) layout: this page still gets prerendered by
// `generateStaticParams` otherwise, which would freeze tag pagination to the
// build-time database.
export const dynamic = 'force-dynamic'

type TagPageProps = {
  params: Promise<{ tag: string; page: string }>
}

export async function generateStaticParams() {
  const { tags } = await getVisiblePostFacets()
  const pageSize = siteConfig.content.memoryPageSize
  return tags.flatMap(([tag, count]) => {
    const totalPages = Math.max(1, Math.ceil(count / pageSize))
    return Array.from({ length: Math.max(0, totalPages - 1) }, (_, index) => ({
      tag,
      page: String(index + 2)
    }))
  })
}

export async function generateMetadata({ params }: TagPageProps) {
  const { tag, page } = await params
  const decoded = safeDecode(tag)
  return buildMetadata({
    title: `Tag: ${decoded} · Page ${page}`,
    description: `View all posts with the tag - ${decoded}`,
    path: `/tags/${encodeURIComponent(decoded)}/page/${page}`
  })
}

export default async function TagPageN({ params }: TagPageProps) {
  const { tag, page } = await params
  const decoded = safeDecode(tag)
  const pageNumber = Number(page)
  if (!Number.isInteger(pageNumber) || pageNumber < 2) notFound()

  const includePrivate = await canViewPrivatePosts()
  const result = await getVisiblePostPage(pageNumber, siteConfig.content.memoryPageSize, {
    includePrivate,
    tag: decoded
  })
  if (result.totalItems === 0) notFound()
  if (result.currentPage !== pageNumber) notFound()

  return (
    <TagPostList
      tag={decoded}
      posts={result.items}
      currentPage={result.currentPage}
      totalPages={result.totalPages}
    />
  )
}
