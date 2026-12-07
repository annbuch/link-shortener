import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { LifeBuoy, Plus } from 'lucide-react'
import * as supportApi from '../api/support'
import { getApiError } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { useLanguage } from '../context/LanguageContext'
import { useToast } from '../context/ToastContext'
import { useSocketEvent } from '../socket/SocketContext'
import { SupportChat } from '../features/support/SupportChat'
import { TicketFormModal } from '../features/support/TicketFormModal'
import {
  Badge,
  Button,
  EmptyState,
  PageLoader,
  Tabs,
} from '../shared/ui/primitives'
import { formatRelative } from '../utils/format'
import { ticketPriorityMeta, ticketStatusMeta } from '../utils/linkMeta'

const STATUS_TABS = [
  { value: 'all', label: 'Все' },
  { value: 'open', label: 'Открытые' },
  { value: 'pending', label: 'В ожидании' },
  { value: 'resolved', label: 'Решённые' },
  { value: 'closed', label: 'Закрытые' },
]

export function SupportPage() {
  const { user } = useAuth()
  const { tr } = useLanguage()
  const navigate = useNavigate()
  const { ticketId } = useParams()
  const toast = useToast()
  const requestedId = Number(ticketId) || null
  const [status, setStatus] = useState('all')
  const [tickets, setTickets] = useState([])
  const [loading, setLoading] = useState(true)
  const [selectedId, setSelectedId] = useState(null)
  const [createOpen, setCreateOpen] = useState(false)

  useEffect(() => {
    if (user?.role === 'admin') navigate('/admin/tickets', { replace: true })
  }, [navigate, user?.role])

  const load = useCallback(async ({ silent = false, preferredId = requestedId } = {}) => {
    if (!silent) setLoading(true)
    try {
      const data = await supportApi.list({
        limit: 50,
        ...(status !== 'all' ? { status } : {}),
      })
      let items = data.items || []
      if (preferredId && !items.some((item) => item.id === preferredId)) {
        const ticket = await supportApi.get(preferredId).catch(() => null)
        if (ticket) items = [ticket, ...items]
      }
      setTickets(items)
      setSelectedId((previous) => {
        if (preferredId && items.some((item) => item.id === preferredId)) return preferredId
        if (previous && items.some((item) => item.id === previous)) return previous
        return items.length ? items[0].id : null
      })
    } catch (error) {
      toast.error(getApiError(error, tr('Не удалось загрузить обращения')))
    } finally {
      if (!silent) setLoading(false)
    }
  }, [requestedId, status, toast, tr])

  useEffect(() => {
    load()
  }, [load])

  useSocketEvent('support:ticket:update', (payload) => {
    if (!payload?.ticketId) return
    if (payload.deleted) {
      load()
      return
    }
    setTickets((previous) =>
      previous.map((ticket) =>
        ticket.id === payload.ticketId ? { ...ticket, status: payload.status || ticket.status } : ticket,
      ),
    )
  })

  const selected = tickets.find((ticket) => ticket.id === selectedId) || null

  const selectTicket = (ticket) => {
    setSelectedId(ticket.id)
    setTickets((previous) =>
      previous.map((item) => (item.id === ticket.id ? { ...item, unreadCount: 0 } : item)),
    )
    supportApi
      .markRead(ticket.id)
      .then(() => window.dispatchEvent(new Event('clickme:unread-refresh')))
      .catch(() => {})
  }

  const handleCreated = (ticket) => {
    setStatus('all')
    setTickets((previous) => [ticket, ...previous.filter((item) => item.id !== ticket.id)])
    setSelectedId(ticket.id)
  }

  const changeStatus = async (nextStatus) => {
    if (!selected) return
    try {
      const updated = await supportApi.update(selected.id, { status: nextStatus })
      setTickets((previous) =>
        previous.map((ticket) =>
          ticket.id === updated.id
            ? { ...ticket, status: updated.status, priority: updated.priority }
            : ticket,
        ),
      )
      toast.success(tr(nextStatus === 'closed' ? 'Обращение закрыто' : 'Обращение открыто снова'))
    } catch (error) {
      toast.error(getApiError(error, tr('Не удалось изменить статус')))
    }
  }

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          {/* <div className="page-eyebrow">{tr('Поддержка')}</div> */}
          <h1 className="page-title">{tr('Обращения в поддержку')}</h1>
          <p className="page-description">
            {tr('Задайте вопрос и общайтесь с поддержкой в реальном времени.')}
          </p>
        </div>
        <Button variant="primary" onClick={() => setCreateOpen(true)}>
          <Plus size={16} />
          {tr('Новое обращение')}
        </Button>
      </div>

      <Tabs
        items={STATUS_TABS.map((item) => ({ ...item, label: tr(item.label) }))}
        value={status}
        onChange={(value) => {
          setStatus(value)
          setSelectedId(null)
        }}
      />

      {loading ? (
        <PageLoader text={tr('Загружаем обращения…')} />
      ) : tickets.length ? (
        <div className="support-layout">
          <section className="card section-card ticket-list">
            {tickets.map((ticket) => {
              const ticketStatus = ticketStatusMeta(ticket.status)
              const priority = ticketPriorityMeta(ticket.priority)
              return (
                <button
                  key={ticket.id}
                  type="button"
                  className={ticket.id === selectedId ? 'ticket-item active' : 'ticket-item'}
                  onClick={() => selectTicket(ticket)}
                >
                  <span className="ticket-item-head">
                    <span className="table-primary">{ticket.subject}</span>
                    {ticket.unreadCount > 0 ? (
                      <span className="tab-badge">{ticket.unreadCount}</span>
                    ) : null}
                  </span>
                  <span className="row wrap" style={{ gap: 6 }}>
                    <Badge tone={ticketStatus.tone}>{tr(ticketStatus.label)}</Badge>
                    <Badge tone={priority.tone}>{tr(priority.label)}</Badge>
                  </span>
                  <span className="ticket-preview">
                    {ticket.lastMessage?.body || tr('Сообщений пока нет')}
                  </span>
                  <span className="ticket-meta">
                    #{ticket.id} · {formatRelative(ticket.lastMessageAt || ticket.createdAt)}
                  </span>
                </button>
              )
            })}
          </section>

          {selected ? (
            <SupportChat
              ticket={selected}
              mode="user"
              onTicketUpdate={() => load({ silent: true, preferredId: null })}
              actions={
                selected.status === 'closed' ? (
                  <Button size="sm" variant="secondary" onClick={() => changeStatus('open')}>
                    {tr('Переоткрыть')}
                  </Button>
                ) : (
                  <Button size="sm" variant="outline" onClick={() => changeStatus('closed')}>
                    {tr('Закрыть обращение')}
                  </Button>
                )
              }
            />
          ) : (
            <section className="card chat">
              <div className="chat-empty">
                <LifeBuoy size={26} />
                <span>{tr('Выберите обращение из списка')}</span>
              </div>
            </section>
          )}
        </div>
      ) : (
        <EmptyState
          icon={<LifeBuoy size={22} />}
          title={tr('Обращений нет')}
          text={tr('Если что-то не работает или нужна помощь, создайте обращение.')}
          action={
            <Button variant="primary" onClick={() => setCreateOpen(true)}>
              <Plus size={16} />
              {tr('Новое обращение')}
            </Button>
          }
        />
      )}

      {createOpen ? (
        <TicketFormModal onClose={() => setCreateOpen(false)} onCreated={handleCreated} />
      ) : null}
    </div>
  )
}
