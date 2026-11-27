import { notFound } from 'next/navigation'

import { MemoryListView } from '@/components/memory/MemoryListView'
import siteConfig from '@/config/site'
import { canViewPrivatePosts } from '@/lib/auth-guards'
import { buildMetadata } from '@/lib/metadata'
import {
  countVisiblePosts,
  getVisiblePostFacets,
  getVisiblePostPage
} from '@/lib/posts'

type PageProps = {
  params: Promise<{ page: string }>
}

export async function generateStaticParams() {
  const totalItems = await countVisiblePosts()
  const totalPages = Math.max(
    1,
    Math.ceil(totalItems / siteConfig.content.memoryPageSize)
  )
  return Array.from({ length: Math.max(0, totalPages - 1) }, (_, index) => ({
    page: String(index + 2)
  }))
}

export async function generateMetadata({ params }: PageProps) {
  const { page } = await params
  return buildMetadata({
    title: `Memory · Page ${page}`,
    description: 'Notes, essays and experiments worth remembering.',
    path: `/memory/page/${page}`
  })
}

export default async function MemoryPageN({ params }: PageProps) {
  const { page } = await params
  const pageNumber = Number(page)
  if (!Number.isInteger(pageNumber) || pageNumber < 2) notFound()

  const includePrivate = await canViewPrivatePosts()
  const pageSize = siteConfig.content.memoryPageSize
  const [result, facets] = await Promise.all([
    getVisiblePostPage(pageNumber, pageSize, { includePrivate }),
    getVisiblePostFacets({ includePrivate })
  ])
  if (result.currentPage !== pageNumber) notFound()

  return (
    <MemoryListView
      posts={result.items}
      tags={facets.tags}
      languages={facets.languages}
      currentPage={result.currentPage}
      totalPages={result.totalPages}
      totalItems={result.totalItems}
    />
  )
}
