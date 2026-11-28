import { requireAdmin } from '@/lib/auth-guards'
import { revalidatePublicSite } from '@/lib/revalidate'

export const dynamic = 'force-dynamic'

/**
 * Invalidate every cached public page.
 *
 * Post writes already call `revalidatePublicSite()`; this endpoint exists for
 * cases that bypass them — most importantly a fresh container, whose ISR cache
 * was built from the image's seed database rather than the live SQLite volume.
 * Call it once after `docker compose up`.
 */
export async function POST(request: Request) {
  const auth = await requireAdmin(request)
  if ('error' in auth) return auth.error

  revalidatePublicSite()
  return Response.json({ revalidated: true, at: new Date().toISOString() })
}
