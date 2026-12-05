import { io } from 'socket.io-client'

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:3000'

export function connectSocket({ token, name }) {
  const socket = io(SOCKET_URL, {
    auth: { token: token || undefined, name: name || undefined },
    autoConnect: false,
    reconnection: true,
    reconnectionAttempts: 5,
    timeout: 5000,
  })

  if (token) {
    socket.once('connect_error', (error) => {
      if (error.message === 'invalid_token') {
        socket.auth = { name }
        socket.connect()
      }
    })
  }

  socket.connect()
  return socket
}

export function emailFromToken(token) {
  if (!token) return ''
  try {
    const raw = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const payload = raw + '='.repeat((4 - (raw.length % 4)) % 4)
    const json = typeof atob === 'function' ? atob(payload) : Buffer.from(payload, 'base64').toString('utf8')
    return JSON.parse(json).email || ''
  } catch {
    return ''
  }
}

export { SOCKET_URL }
