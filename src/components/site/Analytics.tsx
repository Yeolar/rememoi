'use client'

import { usePathname, useSearchParams } from 'next/navigation'
import Script from 'next/script'
import { Suspense, useEffect, useRef } from 'react'

import {
  GA_MEASUREMENT_ID,
  UMAMI_BEFORE_SEND,
  UMAMI_SCRIPT_URL,
  UMAMI_WEBSITE_ID,
  flushUmamiEvents,
  isAnalyticsPath,
  isUmamiEnabled,
  trackPageView
} from '@/lib/analytics'

/**
 * Reports an explicit GA4 page_view for every route change.
 *
 * `gtag('config', …, { send_page_view: false })` stops gtag from sending its
 * own view, so this is the only source of GA page views: one on first load and
 * one per App Router navigation. `previousPath` drops the duplicate the effect
 * would otherwise send on mount (and in React strict mode).
 */
function PageViewReporter() {
  const pathname = usePathname()
  const search = useSearchParams().toString()
  const previousPath = useRef<string | null>(null)

  useEffect(() => {
    const pagePath = search ? `${pathname}?${search}` : pathname
    const previous = previousPath.current
    previousPath.current = pagePath
    if (previous === pagePath || !isAnalyticsPath(pagePath)) return
    trackPageView(pagePath)
  }, [pathname, search])

  return null
}

/**
 * Loads the configured analytics trackers.
 *
 * GA4 needs the explicit reporter above. Umami's tracker follows
 * `history.pushState` by itself, and the `before-send` hook registered in
 * `@/lib/analytics` keeps `/admin`, `/preview` and `/api` out of its dataset.
 * With no variables set nothing is rendered and no third party is contacted.
 */
export function Analytics() {
  if (!GA_MEASUREMENT_ID && !isUmamiEnabled) return null

  return (
    <>
      {GA_MEASUREMENT_ID && (
        <Script
          id='google-analytics'
          src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`}
          strategy='afterInteractive'
        />
      )}
      {isUmamiEnabled && (
        <Script
          id='umami-analytics'
          src={UMAMI_SCRIPT_URL}
          data-website-id={UMAMI_WEBSITE_ID}
          data-before-send={UMAMI_BEFORE_SEND}
          strategy='afterInteractive'
          onReady={flushUmamiEvents}
        />
      )}
      {GA_MEASUREMENT_ID && (
        <Suspense fallback={null}>
          <PageViewReporter />
        </Suspense>
      )}
    </>
  )
}
