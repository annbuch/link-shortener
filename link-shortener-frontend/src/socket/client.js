import { io } from 'socket.io-client'

const explicitUrl = import.meta.env.VITE_SOCKET_URL
const apiBase = import.meta.env.VITE_API_BASE

export const resolveSocketUrl = () => {
  if (explicitUrl) return explicitUrl
  if (apiBase) return apiBase.replace(/\/$/, '')
  const apiUrl = import.meta.env.VITE_API_URL
  if (apiUrl && apiUrl.startsWith('http')) {
    return apiUrl.replace(/\/api\/?$/, '')
  }
  return window.location.origin
}

export const createSocket = (token) =>
  io(resolveSocketUrl(), {
    auth: { token },
    autoConnect: true,
    reconnection: true,
    reconnectionAttempts: 10,
    timeout: 8000,
  })
