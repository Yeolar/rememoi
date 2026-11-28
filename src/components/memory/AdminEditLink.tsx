'use client'

import { usePathname } from 'next/navigation'

import { EditPostButton } from '@/components/memory/EditPostButton'
import { useSessionUser } from '@/lib/use-session-user'

/**
 * Shows the edit shortcut only after the browser confirms an admin session.
 * The surrounding page stays statically renderable and cacheable for everyone.
 */
export function AdminEditLink({ postId }: { postId: string }) {
  const pathname = usePathname()
  const user = useSessionUser(pathname)

  if (!user) return null

  return <EditPostButton postId={postId} />
}
