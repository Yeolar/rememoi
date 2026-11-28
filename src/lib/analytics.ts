/**
 * Analytics bridge for Google Analytics 4 and self-hosted Umami.
 *
 * `NEXT_PUBLIC_GA_ID`, `NEXT_PUBLIC_UMAMI_SCRIPT_URL` and
 * `NEXT_PUBLIC_UMAMI_WEBSITE_ID` are inlined at build time. Every provider
 * stays silent while its variables are empty, so a build without them makes no
 * analytics request at all. Both providers may be enabled at the same time.
 *
 * GA4 page views are queued through the same `dataLayer` shim as Google's own
 * snippet, so the first view is not lost to a race with gtag.js. Umami records
 * page views by itself, including App Router navigations, so `trackPageView`
 * only feeds GA4. Its `before-send` hook below is what keeps `/admin`,
 * `/preview` and `/api` out of the dataset.
 */
export const GA_MEASUREMENT_ID = (process.env.NEXT_PUBLIC_GA_ID ?? '').trim()

/**
 * Accepts either the Umami host (`https://umami.example.com`) or a full tracker
 * URL (`https://umami.example.com/js/script.js`, for example when the tracker
 * is renamed with TRACKER_SCRIPT_NAME).
 */
function normalizeUmamiScriptUrl(value: string) {
  if (!value) return ''
  if (/\.js(\?|$)/.test(value)) return value
  return `${value.replace(/\/+$/, '')}/script.js`
}

export const UMAMI_SCRIPT_URL = normalizeUmamiScriptUrl(
  (process.env.NEXT_PUBLIC_UMAMI_SCRIPT_URL ?? '').trim()
)
export const UMAMI_WEBSITE_ID = (process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID ?? '').trim()

/** Umami stays off unless both the tracker URL and the website ID are set. */
export const isUmamiEnabled = UMAMI_SCRIPT_URL.length > 0 && UMAMI_WEBSITE_ID.length > 0

export type AnalyticsEventParams = Record<string, string | number | boolean | undefined>

type UmamiEventData = Record<string, string | number | boolean>

type UmamiTracker = {
  track: (name: string, data?: UmamiEventData) => void | Promise<void>
}

type UmamiBeforeSend = (
  type: string | Record<string, unknown>,
  payload?: Record<string, unknown> | null
) => Record<string, unknown> | null

/** Admin tools, API routes and private previews must never reach analytics. */
const EXCLUDED_PATHS = ['/admin', '/preview', '/api']

export const UMAMI_BEFORE_SEND = '__rememoiUmamiBeforeSend'

const UMAMI_QUEUE_LIMIT = 20

declare global {
  interface Window {
    dataLayer?: unknown[]
    gtag?: (...args: unknown[]) => void
    umami?: UmamiTracker
    __rememoiGa?: boolean
    __rememoiUmamiBeforeSend?: UmamiBeforeSend
  }
}

export function isAnalyticsPath(pathname: string) {
  return !EXCLUDED_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`))
}

function isTrackingAllowed() {
  return typeof window !== 'undefined' && isAnalyticsPath(window.location.pathname)
}

/**
 * Umami's `before-send` hook. v2 and v3 call it with `(type, payload)`; the
 * one-argument form is accepted as well in case an older tracker passes only
 * the payload. Returning `null` drops the hit before it leaves the browser.
 */
function umamiBeforeSend(
  type: string | Record<string, unknown>,
  payload?: Record<string, unknown> | null
): Record<string, unknown> | null {
  const data = payload ?? (typeof type === 'object' ? type : null)
  if (!data) return null

  const url = typeof data.url === 'string' ? data.url : ''
  if (!url) return data

  let pathname = url
  try {
    pathname = new URL(url, window.location.origin).pathname
  } catch {
    // Keep the raw value; it is still usable for the path check.
  }

  return isAnalyticsPath(pathname) ? data : null
}

// Registered while this module is evaluated, which happens before `next/script`
// injects the Umami tracker: the tracker sends its first page view as soon as it
// runs, so the hook cannot be installed any later.
if (typeof window !== 'undefined' && isUmamiEnabled) {
  window.__rememoiUmamiBeforeSend = umamiBeforeSend
}

type UmamiQueuedEvent = {
  name: string
  data?: UmamiEventData
}

const umamiQueue: UmamiQueuedEvent[] = []

function sendUmamiEvent(name: string, data: UmamiEventData) {
  const tracker = window.umami
  if (!tracker) {
    if (umamiQueue.length < UMAMI_QUEUE_LIMIT) umamiQueue.push({ name, data })
    return
  }

  void tracker.track(name, data)
}

/** Replays events that fired before `script.js` finished loading. */
export function flushUmamiEvents() {
  if (typeof window === 'undefined') return
  const tracker = window.umami
  if (!tracker) return

  for (const event of umamiQueue.splice(0)) {
    void tracker.track(event.name, event.data)
  }
}

function toUmamiEventData(params: AnalyticsEventParams): UmamiEventData {
  const data: UmamiEventData = {}
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) data[key] = value
  }
  return data
}

/**
 * Google's snippet queues the `arguments` object, not a plain array; gtag.js
 * ignores arrays, which would queue commands that are never sent.
 */
function queueCommand() {
  window.dataLayer?.push(arguments)
}

function getGtag() {
  if (typeof window === 'undefined' || !GA_MEASUREMENT_ID) return null

  window.dataLayer = window.dataLayer ?? []
  if (!window.__rememoiGa) {
    window.__rememoiGa = true
    window.gtag = window.gtag ?? (queueCommand as (...args: unknown[]) => void)
    window.gtag('js', new Date())
    // Page views are sent explicitly below, once per route, including the first.
    window.gtag('config', GA_MEASUREMENT_ID, { send_page_view: false })
  }

  return window.gtag ?? null
}

export function trackPageView(pagePath: string, pageTitle?: string) {
  if (!isTrackingAllowed()) return
  const gtag = getGtag()
  if (!gtag) return

  gtag('event', 'page_view', {
    page_path: pagePath,
    page_location: window.location.href,
    page_title: pageTitle ?? document.title
  })
}

export function trackEvent(name: string, params: AnalyticsEventParams = {}) {
  if (!isTrackingAllowed()) return

  const gtag = getGtag()
  if (gtag) gtag('event', name, params)

  if (isUmamiEnabled) sendUmamiEvent(name, toUmamiEventData(params))
}
