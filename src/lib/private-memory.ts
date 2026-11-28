export type PrivateMemoryQuery = {
  page?: number
  tag?: string
  language?: string
}

/** Builds a `/private-memory` URL while preserving the active filters. */
export function privateMemoryHref({ page = 1, tag, language }: PrivateMemoryQuery = {}) {
  const params = new URLSearchParams()
  if (tag) params.set('tag', tag)
  if (language) params.set('language', language)
  if (page > 1) params.set('page', String(page))
  const query = params.toString()
  return query ? `/private-memory?${query}` : '/private-memory'
}
