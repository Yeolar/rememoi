import { notFound } from 'next/navigation'

import { LanguagePostList } from '@/components/memory/LanguagePostList'
import siteConfig from '@/config/site'
import { canViewPrivatePosts } from '@/lib/auth-guards'
import { getLanguageLabel, normalizeLanguage } from '@/lib/languages'
import { buildMetadata } from '@/lib/metadata'
import { safeDecode } from '@/lib/pagination'
import { getVisiblePostFacets, getVisiblePostPage } from '@/lib/posts'

type LanguagePageProps = {
  params: Promise<{ language: string; page: string }>
}

export async function generateStaticParams() {
  const { languages } = await getVisiblePostFacets()
  const pageSize = siteConfig.content.memoryPageSize
  return languages.flatMap(([language, count]) => {
    const totalPages = Math.max(1, Math.ceil(count / pageSize))
    return Array.from({ length: Math.max(0, totalPages - 1) }, (_, index) => ({
      language,
      page: String(index + 2)
    }))
  })
}

export async function generateMetadata({ params }: LanguagePageProps) {
  const { language, page } = await params
  const code = normalizeLanguage(safeDecode(language))
  if (!code) return buildMetadata({ title: 'Language', path: '/memory' })
  const label = getLanguageLabel(code)
  return buildMetadata({
    title: `Language: ${label} · Page ${page}`,
    description: `All Rememoi posts written in ${label}.`,
    path: `/memory/language/${encodeURIComponent(code)}/page/${page}`,
    contentLanguage: code
  })
}

export default async function LanguagePageN({ params }: LanguagePageProps) {
  const { language, page } = await params
  const code = normalizeLanguage(safeDecode(language))
  if (!code) notFound()

  const pageNumber = Number(page)
  if (!Number.isInteger(pageNumber) || pageNumber < 2) notFound()

  const includePrivate = await canViewPrivatePosts()
  const result = await getVisiblePostPage(pageNumber, siteConfig.content.memoryPageSize, {
    includePrivate,
    language: code
  })
  if (result.totalItems === 0) notFound()
  if (result.currentPage !== pageNumber) notFound()

  return (
    <LanguagePostList
      language={code}
      posts={result.items}
      currentPage={result.currentPage}
      totalPages={result.totalPages}
      totalItems={result.totalItems}
    />
  )
}
