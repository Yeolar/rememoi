import Link from 'next/link'

import { PostPreview } from '@/components/content/PostPreview'
import { Trans } from '@/components/i18n/Trans'
import { Icon } from '@/components/icons/Icon'
import { LockMark } from '@/components/icons/LockMark'
import { Button } from '@/components/ui/Button'
import { Paginator } from '@/components/ui/Paginator'
import { getLanguageLabel } from '@/lib/languages'
import { privateMemoryHref } from '@/lib/private-memory'
import type { PostSummary } from '@/types'

type PrivateMemoryListViewProps = {
  posts: PostSummary[]
  tags: Array<[string, number]>
  languages: Array<[string, number]>
  currentPage: number
  totalPages: number
  totalItems: number
  activeTag?: string
  activeLanguage?: string
}

export function PrivateMemoryListView({
  posts,
  tags,
  languages,
  currentPage,
  totalPages,
  totalItems,
  activeTag,
  activeLanguage
}: PrivateMemoryListViewProps) {
  const tagFilter = (tag: string) => privateMemoryHref({ tag, language: activeLanguage })
  const languageFilter = (language: string) => privateMemoryHref({ tag: activeTag, language })

  const pagination = {
    prevUrl:
      currentPage > 1
        ? {
            text: <Trans en='← Previous entries' zh='← 上一页' />,
            url: privateMemoryHref({
              page: currentPage - 1,
              tag: activeTag,
              language: activeLanguage
            })
          }
        : undefined,
    nextUrl:
      currentPage < totalPages
        ? {
            text: <Trans en='Next entries →' zh='下一页' />,
            url: privateMemoryHref({
              page: currentPage + 1,
              tag: activeTag,
              language: activeLanguage
            })
          }
        : undefined
  }

  return (
    <>
      <Button title={<Trans en='Back' zh='返回' />} href='/memory' variant='back' />
      <main className='mt-6 lg:mt-10'>
        <div id='content-header' className='animate'>
          <h1 className='mb-3 mt-6 flex items-center gap-2 text-3xl font-medium sm:mt-10'>
            <LockMark className='size-6 text-muted-foreground' />
            <Trans en='Private memory' zh='私有记忆' />
          </h1>
          <p className='text-sm text-muted-foreground'>
            <Trans
              en={`${totalItems} private entr${totalItems === 1 ? 'y' : 'ies'}, visible only after signing in.`}
              zh={`共 ${totalItems} 条私有记录，仅登录后可见。`}
            />
          </p>
          {(activeTag || activeLanguage) && (
            <p className='mt-2 text-sm text-muted-foreground'>
              <Trans en='Filter:' zh='筛选：' /> {activeTag && <span>#{activeTag}</span>}
              {activeTag && activeLanguage && ' · '}
              {activeLanguage && <span>{getLanguageLabel(activeLanguage)}</span>}
              {' · '}
              <Link href='/private-memory'>
                <Trans en='Clear' zh='清除' />
              </Link>
            </p>
          )}
        </div>

        {posts.length === 0 ? (
          <p className='mt-8'>
            <Trans en='No private entries match this view.' zh='当前视图下没有私有记录。' />
          </p>
        ) : (
          <div className='mt-8 grid gap-y-16 sm:grid-cols-[3fr_1fr] sm:gap-x-8'>
            <section aria-label='Private memory entries list' className='animate' id='content'>
              <div className='mb-3 flex flex-col justify-between text-sm sm:mb-5 sm:flex-row'>
                <span className='text-muted-foreground'>
                  <Trans
                    en={`Page ${currentPage} - Showing ${posts.length} of ${totalItems} entr${totalItems === 1 ? 'y' : 'ies'}`}
                    zh={`第 ${currentPage} 页 · 显示 ${posts.length} / ${totalItems} 条记录`}
                  />
                </span>
                <Link aria-label='Manage private and public posts in the admin' href='/admin'>
                  <Trans en='Manage in admin →' zh='在后台管理 →' />
                </Link>
              </div>

              <ul className='flex flex-col gap-y-4 text-start'>
                {posts.map((post) => (
                  <PostPreview
                    key={post.id}
                    post={post}
                    detailed
                    href={`/private-memory/${post.slug}`}
                    tagHref={tagFilter}
                  />
                ))}
              </ul>

              <Paginator {...pagination} />
            </section>

            {(tags.length > 0 || languages.length > 0) && (
              <aside className='animate' id='sidebar'>
                {tags.length > 0 && (
                  <>
                    <h2 className='mb-4 flex items-center text-lg font-medium'>
                      <Icon name='tag-2' className='me-2' />
                      <Trans en='Tags' zh='标签' />
                    </h2>
                    <ul className='flex flex-wrap gap-2'>
                      {tags.slice(0, 50).map(([tag]) => (
                        <li key={tag}>
                          <Button title={tag} href={tagFilter(tag)} variant='pill' />
                        </li>
                      ))}
                    </ul>
                    <span className='mt-4 block sm:text-end'>
                      <Link aria-label='View all private memory' href='/private-memory'>
                        <Trans en='View all →' zh='查看全部 →' />
                      </Link>
                    </span>
                  </>
                )}

                {languages.length > 0 && (
                  <div className={tags.length > 0 ? 'mt-8' : ''}>
                    <h2 className='mb-4 flex items-center text-lg font-medium'>
                      <Icon name='earth' className='me-2' />
                      <Trans en='Languages' zh='语言' />
                    </h2>
                    <ul className='flex flex-wrap gap-2'>
                      {languages.map(([language, count]) => (
                        <li key={language}>
                          <Button
                            title={`${getLanguageLabel(language)} (${count})`}
                            href={languageFilter(language)}
                            variant='pill'
                          />
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </aside>
            )}
          </div>
        )}
      </main>
    </>
  )
}
