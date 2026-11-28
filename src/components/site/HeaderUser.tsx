'use client'

import { usePathname } from 'next/navigation'

import { UserMenu } from '@/components/site/UserMenu'
import { useSessionUser } from '@/lib/use-session-user'

/**
 * The public header is part of a statically rendered page, so it cannot read the
 * Auth.js session on the server. Fetch it after hydration instead: anonymous
 * visitors keep the sign-in entry, signed-in admins get the account menu.
 */
export function HeaderUser() {
  const pathname = usePathname()
  const user = useSessionUser(pathname)

  return <UserMenu user={user} />
}
