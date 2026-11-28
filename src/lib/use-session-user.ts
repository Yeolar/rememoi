'use client'

import { useEffect, useState } from 'react'

import type { UserMenuUser } from '@/components/site/UserMenu'

type SessionResponse = {
  user?: {
    name?: string | null
    login?: string | null
    image?: string | null
  }
}

/**
 * One in-flight request shared by every consumer on the page. The header menu
 * and the post edit link both need the same session; without this they would
 * hit `/api/auth/session` twice on every post page.
 */
let inFlight: Promise<UserMenuUser | null> | null = null

function fetchSessionUser(): Promise<UserMenuUser | null> {
  if (!inFlight) {
    inFlight = fetch('/api/auth/session', {
      credentials: 'same-origin',
      cache: 'no-store'
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((session: SessionResponse | null) => {
        if (!session?.user) return null
        return {
          name: session.user.name ?? null,
          login: session.user.login ?? null,
          image: session.user.image ?? null
        }
      })
      .catch(() => null)
      .finally(() => {
        inFlight = null
      })
  }
  return inFlight
}

/**
 * Reads the Auth.js session in the browser. `refreshKey` (usually the current
 * pathname) re-reads it after a client-side navigation, which is what clears
 * the avatar/edit button after sign-out or expiry.
 */
export function useSessionUser(refreshKey?: string) {
  const [user, setUser] = useState<UserMenuUser | null>(null)

  useEffect(() => {
    let cancelled = false
    fetchSessionUser().then((next) => {
      if (!cancelled) setUser(next)
    })
    return () => {
      cancelled = true
    }
  }, [refreshKey])

  return user
}
