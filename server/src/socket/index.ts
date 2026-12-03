/**
 * Socket.IO: pushes live updates to open browsers.
 *
 * Rooms:
 *   user:<userId>   personal notifications (bell + toast)
 *   role:<role>     e.g. all lab technicians
 *   everyone        (no room) small "something changed" events such as queue:updated,
 *                   which also reach the public waiting-room TV screen.
 *
 * The browser connects with   io(SOCKET_URL, { auth: { token } })   (client/src/services/realtime.ts).
 */
import type { Server as HttpServer } from 'node:http'
import { Server } from 'socket.io'
import { verifyToken } from '../middleware/auth.js'

let io: Server | null = null

export function initSocket(httpServer: HttpServer, allowedOrigins: string[]): Server {
  io = new Server(httpServer, {
    cors: { origin: allowedOrigins, credentials: true },
  })

  io.on('connection', (socket) => {
    const token = socket.handshake.auth?.token as string | undefined
    const payload = token ? verifyToken(token) : null
    if (payload) {
      void socket.join(`user:${payload.sub}`)
      void socket.join(`role:${payload.role}`)
      socket.data.userId = payload.sub
    }
  })

  return io
}

/** Sends an event to every connected browser */
export function emitAll(event: string, payload: unknown = {}): void {
  io?.emit(event, payload)
}

/** Sends an event to one user's open tabs */
export function emitToUser(userId: string, event: string, payload: unknown): void {
  io?.to(`user:${userId}`).emit(event, payload)
}

export function connectedClients(): number {
  return io?.engine.clientsCount ?? 0
}
