import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { apiClient } from '@/src/lib/api-client-unified'
import { resolvePerformerVers, togglePerformerVer } from '@/src/lib/dashboard/performer-versions'

export interface PerformerVersions {
  status: 'pending' | 'error' | 'success'
  available: number[]
  refetch: () => Promise<unknown>
}

/** The performer versions a database language has runs for. */
export function usePerformerVersions(language: string): PerformerVersions {
  const query = useQuery({
    queryKey: ['performerVersions', language],
    queryFn: async ({ signal }) => (await apiClient.getPerformerVersions(language, signal)).data,
    // The default selection depends on this list, so every page visit checks for a new version.
    staleTime: 0,
  })

  return {
    // A failed refresh keeps the versions that loaded before.
    status: query.data ? 'success' : query.status,
    available: query.data ?? [],
    refetch: query.refetch,
  }
}

/**
 * The performer versions one chart shows. The highest is selected until the user picks others.
 * The pick is never stored. A language change drops it, and so does coming back to the page.
 */
export function usePerformerVerSelection(available: readonly number[], language: string) {
  const [pick, setPick] = useState<number[] | null>(null)
  const [pickLanguage, setPickLanguage] = useState(language)
  // Set during render, so React restarts this render before anything shows the old pick.
  if (pickLanguage !== language) {
    setPickLanguage(language)
    setPick(null)
  }

  // Browsers can bring a page back with its state intact on back, forward or reopening a tab.
  useEffect(() => {
    const dropPickOnRestore = (event: PageTransitionEvent) => {
      if (event.persisted) setPick(null)
    }
    window.addEventListener('pageshow', dropPickOnRestore)
    return () => window.removeEventListener('pageshow', dropPickOnRestore)
  }, [])

  const selected = useMemo(() => resolvePerformerVers(available, pick), [available, pick])
  return { selected, toggle: (version: number) => setPick(togglePerformerVer(selected, version)) }
}
