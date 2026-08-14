import { useEffect, useRef, useState } from 'react'

/** Poll a fetcher on an interval; pauses while the tab is hidden. */
export function usePolling<T>(fetcher: () => Promise<T>, intervalMs = 15_000): {
  data: T | null
  error: string | null
  refresh: () => void
} {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const fetcherRef = useRef(fetcher)
  fetcherRef.current = fetcher

  const [tick, setTick] = useState(0)

  useEffect(() => {
    let cancelled = false
    async function run() {
      try {
        const result = await fetcherRef.current()
        if (!cancelled) {
          setData(result)
          setError(null)
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load')
      }
    }
    run()
    const t = setInterval(() => {
      if (document.visibilityState === 'visible') run()
    }, intervalMs)
    return () => {
      cancelled = true
      clearInterval(t)
    }
  }, [intervalMs, tick])

  return { data, error, refresh: () => setTick((v) => v + 1) }
}
