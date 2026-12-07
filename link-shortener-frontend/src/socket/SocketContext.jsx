import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useAuth } from '../context/AuthContext'
import { createSocket } from './client'

const SocketContext = createContext(null)

export function SocketProvider({ children }) {
  const { isAuthenticated, token } = useAuth()
  const [socket, setSocket] = useState(null)
  const [connected, setConnected] = useState(false)

  useEffect(() => {
    if (!isAuthenticated || !token) {
      setSocket(null)
      setConnected(false)
      return undefined
    }

    const instance = createSocket(token)
    const handleConnect = () => setConnected(true)
    const handleDisconnect = () => setConnected(false)

    instance.on('connect', handleConnect)
    instance.on('disconnect', handleDisconnect)
    setSocket(instance)

    return () => {
      instance.off('connect', handleConnect)
      instance.off('disconnect', handleDisconnect)
      instance.disconnect()
      setSocket(null)
      setConnected(false)
    }
  }, [isAuthenticated, token])

  const emit = useCallback(
    (event, payload) =>
      new Promise((resolve) => {
        if (!socket) {
          resolve({ ok: false, error: 'Нет подключения к серверу' })
          return
        }
        let finished = false
        const timer = window.setTimeout(() => {
          if (finished) return
          finished = true
          resolve({ ok: false, error: 'Сервер не ответил' })
        }, 6000)
        socket.emit(event, payload, (response) => {
          if (finished) return
          finished = true
          window.clearTimeout(timer)
          resolve(response)
        })
      }),
    [socket],
  )

  const value = useMemo(() => ({ socket, connected, emit }), [socket, connected, emit])

  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>
}

export function useSocket() {
  const context = useContext(SocketContext)
  if (!context) throw new Error('useSocket must be used within SocketProvider')
  return context
}

export function useSocketEvent(event, handler) {
  const { socket } = useSocket()
  const handlerRef = useRef(handler)

  useEffect(() => {
    handlerRef.current = handler
  }, [handler])

  useEffect(() => {
    if (!socket) return undefined
    const listener = (...args) => handlerRef.current?.(...args)
    socket.on(event, listener)
    return () => socket.off(event, listener)
  }, [socket, event])
}
