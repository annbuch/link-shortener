import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell } from 'lucide-react'
import * as notificationsApi from '../../api/notifications'
import { useLanguage } from '../../context/LanguageContext'
import { useSocketEvent } from '../../socket/SocketContext'
import { formatRelative } from '../../utils/format'
import { IconButton } from '../../shared/ui/primitives'

export function NotificationMenu() {
  const navigate = useNavigate()
  const { tr } = useLanguage()
  const containerRef = useRef(null)
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState([])
  const [unread, setUnread] = useState(0)

  const refresh = useCallback(() => {
    Promise.all([notificationsApi.list({ limit: 8 }), notificationsApi.unreadCount()])
      .then(([list, count]) => {
        setItems(list.items || [])
        setUnread(Number(count.unread) || 0)
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    refresh()
    window.addEventListener('clickme:unread-refresh', refresh)
    return () => window.removeEventListener('clickme:unread-refresh', refresh)
  }, [refresh])

  useEffect(() => {
    const handleOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [])

  useSocketEvent('notification:new', (notification) => {
    setItems((previous) => [notification, ...previous].slice(0, 8))
    setUnread((previous) => previous + 1)
  })

  const handleOpen = (notification) => {
    setItems((previous) =>
      previous.map((item) => (item.id === notification.id ? { ...item, isRead: true } : item)),
    )
    if (!notification.isRead) {
      setUnread((previous) => Math.max(0, previous - 1))
      notificationsApi.markRead(notification.id).catch(() => {})
    }
    setOpen(false)
    if (notification.link) navigate(notification.link)
  }

  const markAll = async () => {
    try {
      await notificationsApi.markAllRead()
      setItems((previous) => previous.map((item) => ({ ...item, isRead: true })))
      setUnread(0)
    } catch {
      return
    }
  }

  return (
    <div className="dropdown relative" ref={containerRef}>
      <IconButton label={tr('Уведомления')} onClick={() => setOpen((previous) => !previous)}>
        <Bell size={18} />
        {unread > 0 ? <span className="notification-dot" /> : null}
      </IconButton>
      {open ? (
        <div className="dropdown-menu">
          <div className="dropdown-head">
            <span>{tr('Уведомления')}</span>
            {unread > 0 ? (
              <button type="button" className="btn btn-ghost btn-sm" onClick={markAll}>
                {tr('Прочитать все')}
              </button>
            ) : null}
          </div>
          {items.length ? (
            items.map((notification) => (
              <button
                key={notification.id}
                type="button"
                className={notification.isRead ? 'notification-item' : 'notification-item unread'}
                onClick={() => handleOpen(notification)}
              >
                <span className="notification-title">{notification.title}</span>
                {notification.body ? (
                  <span className="notification-body">{notification.body}</span>
                ) : null}
                <span className="notification-time">{formatRelative(notification.createdAt)}</span>
              </button>
            ))
          ) : (
            <div className="empty" style={{ padding: '24px 16px' }}>
              <span className="empty-text">{tr('Пока нет уведомлений')}</span>
            </div>
          )}
        </div>
      ) : null}
    </div>
  )
}
