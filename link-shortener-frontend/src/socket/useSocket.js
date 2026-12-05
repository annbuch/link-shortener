import { useCallback, useEffect, useRef, useState } from 'react'
import { connectSocket } from './client'

const EVENTS = [
  'message:new',
  'system',
  'typing:update',
  'private:message',
  'presence:update',
  'analytics:click',
]

export function useSocket({ token, name, enabled = true, handlers = {} }) {
  const handlersRef = useRef(handlers)
  const socketRef = useRef(null)
  const [connected, setConnected] = useState(false)
  const [socketId, setSocketId] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    handlersRef.current = handlers
  }, [handlers])

  useEffect(() => {
    if (!enabled) return undefined

    const instance = connectSocket({ token, name })
    socketRef.current = instance
    EVENTS.forEach((event) => {
      instance.on(event, (payload) => handlersRef.current[event]?.(payload, instance))
    })
    instance.on('connect', () => {
      setConnected(true)
      setSocketId(instance.id)
      setError('')
      handlersRef.current.connected?.(instance)
    })
    instance.on('disconnect', (reason) => {
      setConnected(false)
      setSocketId('')
      handlersRef.current.disconnected?.(reason)
    })
    instance.on('connect_error', (failure) => {
      setError(
        failure.message === 'invalid_token'
          ? 'Токен недействителен, подключение как гость'
          : failure.message,
      )
    })

    return () => {
      instance.removeAllListeners()
      instance.disconnect()
      socketRef.current = null
      setConnected(false)
      setSocketId('')
    }
  }, [enabled, token, name])

  const emit = useCallback((event, payload, ack) => {
    const socket = socketRef.current
    if (!socket) {
      if (ack) ack({ ok: false, error: 'Нет подключения' })
      return
    }
    if (typeof ack !== 'function') {
      socket.emit(event, payload)
      return
    }
    let finished = false
    const timer = setTimeout(() => {
      if (finished) return
      finished = true
      ack({ ok: false, error: 'Сервер не ответил' })
    }, 4000)
    socket.emit(event, payload, (response) => {
      if (finished) return
      finished = true
      clearTimeout(timer)
      ack(response)
    })
  }, [])

  return { emit, connected, socketId, error }
}
