import { MemoryListView } from '@/components/memory/MemoryListView'
import siteConfig from '@/config/site'
import { buildMetadata } from '@/lib/metadata'
import { getVisiblePostFacets, getVisiblePostPage } from '@/lib/posts'

export const metadata = buildMetadata({
  title: 'Memory',
  description: 'Notes, essays and experiments worth remembering.',
  path: '/memory'
})

export default async function MemoryPage() {
  const pageSize = siteConfig.content.memoryPageSize
  const [page, facets] = await Promise.all([
    getVisiblePostPage(1, pageSize),
    getVisiblePostFacets()
  ])

  return (
    <MemoryListView
      posts={page.items}
      tags={facets.tags}
      languages={facets.languages}
      currentPage={page.currentPage}
      totalPages={page.totalPages}
      totalItems={page.totalItems}
    />
  )
}
