import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'

import '@waline/client/style'
import 'katex/dist/katex.min.css'
import './globals.css'

import { LocaleScript } from '@/components/site/LocaleScript'
import { SiteEnhancer } from '@/components/site/SiteEnhancer'
import { ThemeScript } from '@/components/site/ThemeScript'
import { Toast } from '@/components/site/Toast'
import siteConfig from '@/config/site'

/**
 * Satoshi is self-hosted instead of loaded from the Fontshare CDN: the external
 * stylesheet was render-blocking and unreliable from mainland China. The WOFF2
 * files are the unmodified official files; see ./fonts/LICENSE.txt.
 */
const satoshi = localFont({
  src: [
    { path: './fonts/Satoshi-Regular.woff2', weight: '400', style: 'normal' },
    { path: './fonts/Satoshi-Medium.woff2', weight: '500', style: 'normal' }
  ],
  variable: '--font-satoshi',
  display: 'swap',
  preload: true
})

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: {
    default: `${siteConfig.title} ${siteConfig.titleDelimiter} ${siteConfig.description}`,
    template: `%s ${siteConfig.titleDelimiter} ${siteConfig.title}`
  },
  description: siteConfig.description,
  applicationName: siteConfig.title,
  authors: [{ name: siteConfig.author }],
  creator: siteConfig.author,
  publisher: siteConfig.author,
  keywords: ['Rememoi', 'agent memory', 'AI memory', 'conversation archive', 'agent sessions', 'long-term memory', '长期记忆', '会话记录'],
  alternates: {
    canonical: '/',
    types: {
      'application/rss+xml': `${siteConfig.url}/rss.xml`
    }
  },
  icons: {
    icon: [
      { url: '/icon.svg?v=2', type: 'image/svg+xml' },
      { url: '/favicon.ico?v=2', sizes: 'any' },
      { url: '/favicon/favicon-32x32.png?v=2', type: 'image/png', sizes: '32x32' },
      { url: '/favicon/favicon-16x16.png?v=2', type: 'image/png', sizes: '16x16' }
    ],
    shortcut: '/favicon.ico?v=2',
    apple: '/favicon/apple-touch-icon.png?v=2'
  },
  manifest: '/favicon/site.webmanifest',
  openGraph: {
    type: 'website',
    siteName: siteConfig.title,
    locale: siteConfig.locale.attrs,
    url: siteConfig.url,
    title: siteConfig.title,
    description: siteConfig.description,
    images: [{ url: siteConfig.socialCard, width: 1200, height: 630, alt: siteConfig.title }]
  },
  twitter: {
    card: 'summary_large_image',
    title: siteConfig.title,
    description: siteConfig.description,
    images: [siteConfig.socialCard]
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true }
  }
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  colorScheme: 'light dark',
  themeColor: '#FCFCFD'
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang={siteConfig.locale.lang} className={satoshi.variable} suppressHydrationWarning>
      <head>
        <ThemeScript />
        <LocaleScript />
      </head>
      <body className='flex justify-center bg-background text-foreground'>
        {children}
        <Toast />
        <SiteEnhancer />
      </body>
    </html>
  )
}
