/**
 * Mock real-time event bus.
 * Plays the role of Socket.IO while there is no backend: events reach every
 * open tab of the app through the browser's BroadcastChannel API.
 * Open the patient in one window and the doctor in another to see it live.
 */
export type BusListener = (event: string, payload: unknown) => void

const listeners = new Set<BusListener>()
let channel: BroadcastChannel | null = null

try {
  channel = new BroadcastChannel('mediconnect-realtime')
  channel.onmessage = (e: MessageEvent<{ event: string; payload: unknown }>) => {
    listeners.forEach((l) => l(e.data.event, e.data.payload))
  }
} catch {
  channel = null // very old browsers: real-time works only inside one tab
}

export function publish(event: string, payload?: unknown): void {
  listeners.forEach((l) => l(event, payload)) // this tab
  channel?.postMessage({ event, payload }) // other tabs
}

export function subscribe(listener: BusListener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
