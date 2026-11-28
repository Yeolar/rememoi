import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'

import { PrivateMemoryListView } from '@/components/memory/PrivateMemoryListView'
import siteConfig from '@/config/site'
import { getAdminSession } from '@/lib/auth-guards'
import { normalizeLanguage } from '@/lib/languages'
import { buildMetadata } from '@/lib/metadata'
import { getPrivatePostFacets, getPrivatePostPage } from '@/lib/posts'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  ...buildMetadata({
    title: 'Private memory',
    description: 'Private entries, visible only to the signed-in admin.',
    path: '/private-memory'
  }),
  robots: { index: false, follow: false }
}

type PrivateMemoryPageProps = {
  searchParams: Promise<{
    page?: string
    tag?: string
    language?: string
  }>
}

export default async function PrivateMemoryPage({ searchParams }: PrivateMemoryPageProps) {
  const session = await getAdminSession()
  if (!session) redirect('/admin/login?callbackUrl=/private-memory')

  const query = await searchParams
  const rawPage = Number(query.page)
  const pageNumber = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1
  const tag = query.tag?.trim().toLowerCase() || undefined
  const language = query.language ? (normalizeLanguage(query.language) ?? undefined) : undefined
  const pageSize = siteConfig.content.memoryPageSize

  const [page, facets] = await Promise.all([
    getPrivatePostPage(pageNumber, pageSize, { tag, language }),
    getPrivatePostFacets()
  ])
  if (page.currentPage !== pageNumber) notFound()

  return (
    <PrivateMemoryListView
      posts={page.items}
      tags={facets.tags}
      languages={facets.languages}
      currentPage={page.currentPage}
      totalPages={page.totalPages}
      totalItems={page.totalItems}
      activeTag={tag}
      activeLanguage={language}
    />
  )
}
