'use client'

import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'

import { UserMenu, type UserMenuUser } from '@/components/site/UserMenu'

type SessionResponse = {
  user?: {
    name?: string | null
    login?: string | null
    image?: string | null
  }
}

/**
 * The public header is part of a statically rendered page, so it cannot read the
 * Auth.js session on the server. Fetch it after hydration instead: anonymous
 * visitors keep the sign-in entry, signed-in admins get the account menu.
 */
export function HeaderUser() {
  const pathname = usePathname()
  const [user, setUser] = useState<UserMenuUser | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    let cancelled = false

    fetch('/api/auth/session', {
      credentials: 'same-origin',
      cache: 'no-store',
      signal: controller.signal
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((session: SessionResponse | null) => {
        if (cancelled) return
        if (!session?.user) {
          setUser(null)
          return
        }
        setUser({
          name: session.user.name ?? null,
          login: session.user.login ?? null,
          image: session.user.image ?? null
        })
      })
      .catch(() => {
        // Auth may not be configured. The signed-out entry is the fallback.
      })

    return () => {
      cancelled = true
      controller.abort()
    }
  }, [pathname])

  return <UserMenu user={user} />
}
