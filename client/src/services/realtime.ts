/**
 * Real-time events (live notifications, queue updates).
 * - Mock mode: events travel between browser tabs (BroadcastChannel).
 * - Real mode: Socket.IO connection to the Express server.
 * Components subscribe with realtime.on('queue:updated', handler).
 */
import { io, type Socket } from 'socket.io-client'
import { env } from '@/config/env'
import { subscribe as subscribeBus } from '@/mock/bus'

type Handler = (payload: unknown) => void

const handlers = new Map<string, Set<Handler>>()
let socket: Socket | null = null
let stopBus: (() => void) | null = null

function deliver(event: string, payload: unknown) {
  handlers.get(event)?.forEach((h) => h(payload))
}

export const realtime = {
  connect(token: string): void {
    this.disconnect()
    if (env.useMock) {
      stopBus = subscribeBus(deliver)
    } else {
      socket = io(env.socketUrl, { auth: { token }, transports: ['websocket', 'polling'] })
      socket.onAny((event: string, payload: unknown) => deliver(event, payload))
    }
  },

  disconnect(): void {
    stopBus?.()
    stopBus = null
    socket?.disconnect()
    socket = null
  },

  /** Subscribe to an event. Returns a function that unsubscribes. */
  on(event: string, handler: Handler): () => void {
    if (!handlers.has(event)) handlers.set(event, new Set())
    handlers.get(event)!.add(handler)
    return () => handlers.get(event)?.delete(handler)
  },
}
