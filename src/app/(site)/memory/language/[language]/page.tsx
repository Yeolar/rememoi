import { notFound } from 'next/navigation'

import { LanguagePostList } from '@/components/memory/LanguagePostList'
import siteConfig from '@/config/site'
import { canViewPrivatePosts } from '@/lib/auth-guards'
import { getLanguageLabel, normalizeLanguage } from '@/lib/languages'
import { buildMetadata } from '@/lib/metadata'
import { safeDecode } from '@/lib/pagination'
import { getVisiblePostFacets, getVisiblePostPage } from '@/lib/posts'

type LanguagePageProps = {
  params: Promise<{ language: string }>
}

export async function generateStaticParams() {
  const { languages } = await getVisiblePostFacets()
  return languages.map(([language]) => ({ language }))
}

export async function generateMetadata({ params }: LanguagePageProps) {
  const { language } = await params
  const code = normalizeLanguage(safeDecode(language))
  if (!code) return buildMetadata({ title: 'Language', path: '/memory' })
  const label = getLanguageLabel(code)
  return buildMetadata({
    title: `Language: ${label}`,
    description: `All Rememoi posts written in ${label}.`,
    path: `/memory/language/${encodeURIComponent(code)}`,
    contentLanguage: code
  })
}

export default async function LanguagePage({ params }: LanguagePageProps) {
  const { language } = await params
  const code = normalizeLanguage(safeDecode(language))
  if (!code) notFound()

  const includePrivate = await canViewPrivatePosts()
  const result = await getVisiblePostPage(1, siteConfig.content.memoryPageSize, {
    includePrivate,
    language: code
  })
  if (result.totalItems === 0) notFound()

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
