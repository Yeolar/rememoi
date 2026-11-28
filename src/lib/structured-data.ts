import siteConfig from '@/config/site'
import { absoluteUrl } from '@/lib/utils'
import type { Post } from '@/types'

const AUTHOR_URL = absoluteUrl('/about')
const GITHUB_URL = 'https://github.com/Yeolar'

/** Leaves absolute image URLs alone and resolves site-relative ones. */
function assetUrl(path: string) {
  return /^https?:\/\//i.test(path) ? path : absoluteUrl(path)
}

function personNode() {
  return {
    '@type': 'Person',
    '@id': absoluteUrl('/about#person'),
    name: siteConfig.author,
    url: AUTHOR_URL,
    image: absoluteUrl('/images/avatar.png'),
    description:
      'Maintainer of Rememoi, writing about AI agents, cloud infrastructure and independent development.',
    jobTitle: 'Independent developer',
    knowsAbout: [
      'AI agents',
      'Agent memory',
      'Cloud infrastructure',
      'PostgreSQL',
      'Next.js',
      'Independent development'
    ],
    sameAs: [GITHUB_URL]
  }
}

/** Site-level entity, emitted on the homepage. */
export function websiteJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': absoluteUrl('/#website'),
        url: absoluteUrl('/'),
        name: siteConfig.title,
        alternateName: 'Rememoi 记忆库',
        description: siteConfig.description,
        inLanguage: siteConfig.locale.lang,
        publisher: {
          '@type': 'Person',
          '@id': absoluteUrl('/about#person'),
          name: siteConfig.author,
          url: AUTHOR_URL,
          sameAs: [GITHUB_URL]
        }
      }
    ]
  }
}

/** Author entity, emitted on the About page. */
export function personJsonLd() {
  return {
    '@context': 'https://schema.org',
    ...personNode()
  }
}

/** Article + breadcrumb graph for one public post. */
export function postJsonLd(post: Post) {
  const url = absoluteUrl(`/memory/${post.slug}`)
  const image = post.heroImage?.src
    ? assetUrl(post.heroImage.src)
    : absoluteUrl(siteConfig.socialCard)
  const language = post.language ?? siteConfig.locale.lang

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BlogPosting',
        '@id': `${url}#article`,
        headline: post.title,
        description: post.description,
        image: [image],
        datePublished: post.publishDateISO,
        dateModified: post.updatedDateISO ?? post.publishDateISO,
        inLanguage: language,
        url,
        mainEntityOfPage: { '@type': 'WebPage', '@id': url },
        author: {
          '@type': 'Person',
          '@id': absoluteUrl('/about#person'),
          name: siteConfig.author,
          url: AUTHOR_URL,
          sameAs: [GITHUB_URL]
        },
        publisher: {
          '@type': 'Organization',
          name: siteConfig.title,
          url: absoluteUrl('/'),
          logo: {
            '@type': 'ImageObject',
            url: absoluteUrl('/favicon/android-chrome-512x512.png'),
            width: 512,
            height: 512
          }
        },
        ...(post.tags.length > 0 ? { keywords: post.tags.join(', ') } : {}),
        wordCount: post.words
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${url}#breadcrumb`,
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'Home',
            item: absoluteUrl('/')
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: 'Memory',
            item: absoluteUrl('/memory')
          },
          {
            '@type': 'ListItem',
            position: 3,
            name: post.title,
            item: url
          }
        ]
      }
    ]
  }
}
