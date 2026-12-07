import { useCallback, useEffect, useState } from 'react'
import * as supportApi from '../../api/support'
import { useSocketEvent } from '../../socket/SocketContext'

export function useSupportUnread() {
  const [unread, setUnread] = useState(0)

  const refresh = useCallback(() => {
    supportApi
      .unread()
      .then((data) => setUnread(Number(data?.unread) || 0))
      .catch(() => {})
  }, [])

  useEffect(() => {
    refresh()
    window.addEventListener('clickme:unread-refresh', refresh)
    return () => window.removeEventListener('clickme:unread-refresh', refresh)
  }, [refresh])

  useSocketEvent('support:unread', refresh)

  return unread
}
