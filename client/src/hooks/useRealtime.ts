import { useEffect, useRef } from 'react'
import { realtime } from '@/services/realtime'

/**
 * Runs `handler` whenever one of the real-time events arrives.
 *   useRealtime(['queue:updated'], () => reload(true))
 */
export function useRealtime(events: string[], handler: (payload: unknown) => void): void {
  const ref = useRef(handler)
  ref.current = handler
  const key = events.join('|')
  useEffect(() => {
    const offs = key.split('|').map((event) => realtime.on(event, (payload) => ref.current(payload)))
    return () => offs.forEach((off) => off())
  }, [key])
}
