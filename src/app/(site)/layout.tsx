import { Analytics } from '@/components/site/Analytics'
import { Footer } from '@/components/site/Footer'
import { Header } from '@/components/site/Header'

/**
 * Public pages are static and refreshed through ISR. `force-dynamic` used to
 * disable the route cache entirely: every request hit SQLite and the response
 * carried `Cache-Control: no-store`, so neither Next.js nor a CDN could cache
 * the HTML. Posts change through the API, which calls `revalidatePublicSite()`;
 * the `revalidate` window is the fallback that repairs a lost invalidation
 * (for example after the container restarts) without freezing the build-time
 * database snapshot forever.
 *
 * Do not add request-bound APIs (cookies/headers/auth) to this layout. The
 * header account entry loads the session in the browser precisely so public
 * HTML stays identical for every visitor.
 */
export const revalidate = 300

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div
      id='main-container'
      className='flex min-h-[100dvh] w-full max-w-[70rem] flex-col justify-between'
    >
      <Analytics />
      <Header />
      <div className='w-full flex-1'>{children}</div>
      <Footer />
    </div>
  )
}
