import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Search, Ticket, Trash2 } from 'lucide-react'
import * as adminApi from '../../api/admin'
import { getApiError } from '../../api/client'
import { useLanguage } from '../../context/LanguageContext'
import { useToast } from '../../context/ToastContext'
import { useDebounce } from '../../hooks/useDebounce'
import { useSocketEvent } from '../../socket/SocketContext'
import { SupportChat } from '../../features/support/SupportChat'
import { Modal } from '../../shared/ui/Modal'
import {
  Badge,
  Button,
  EmptyState,
  PageLoader,
} from '../../shared/ui/primitives'
import { formatRelative } from '../../utils/format'
import { ticketPriorityMeta, ticketStatusMeta } from '../../utils/linkMeta'

const mergeTicket = (ticket, updated) => ({
  ...ticket,
  subject: updated.subject ?? ticket.subject,
  status: updated.status ?? ticket.status,
  priority: updated.priority ?? ticket.priority,
  assignedAdmin: updated.assignedAdmin ?? ticket.assignedAdmin,
  unreadCount: updated.unreadCount ?? ticket.unreadCount,
})

export function AdminTicketsPage() {
  const { ticketId } = useParams()
  const { tr } = useLanguage()
  const toast = useToast()
  const requestedId = Number(ticketId) || null
  const [status, setStatus] = useState('all')
  const [priority, setPriority] = useState('all')
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebounce(search, 400)
  const [tickets, setTickets] = useState([])
  const [admins, setAdmins] = useState([])
  const [stats, setStats] = useState(null)
  const [selectedId, setSelectedId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [pendingDelete, setPendingDelete] = useState(null)

  const loadStats = useCallback(() => {
    Promise.all([adminApi.ticketStats(), adminApi.admins()])
      .then(([statsData, adminsData]) => {
        setStats(statsData)
        setAdmins(adminsData)
      })
      .catch(() => {})
  }, [])

  const load = useCallback(async ({ silent = false, preferredId = requestedId } = {}) => {
    if (!silent) setLoading(true)
    try {
      const params = { limit: 50 }
      if (status !== 'all') params.status = status
      if (priority !== 'all') params.priority = priority
      if (debouncedSearch) params.search = debouncedSearch
      const data = await adminApi.tickets(params)
      let items = data.items || []
      if (preferredId && !items.some((item) => item.id === preferredId)) {
        const ticket = await adminApi.ticket(preferredId).catch(() => null)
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
  }, [status, priority, debouncedSearch, requestedId, toast, tr])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    loadStats()
  }, [loadStats])

  useSocketEvent('support:ticket:update', (payload) => {
    if (!payload?.ticketId) return
    if (payload.deleted) {
      load()
      loadStats()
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
    adminApi
      .markTicketRead(ticket.id)
      .then(() => window.dispatchEvent(new Event('clickme:unread-refresh')))
      .catch(() => {})
  }

  const applyUpdate = async (patch) => {
    if (!selected) return
    try {
      const updated = await adminApi.updateTicket(selected.id, patch)
      setTickets((previous) =>
        previous.map((ticket) => (ticket.id === updated.id ? mergeTicket(ticket, updated) : ticket)),
      )
      toast.success(tr('Обращение обновлено'))
      loadStats()
    } catch (error) {
      toast.error(getApiError(error, tr('Не удалось обновить обращение')))
    }
  }

  const handleDelete = async () => {
    if (!pendingDelete) return
    try {
      await adminApi.deleteTicket(pendingDelete.id)
      toast.success(tr('Обращение удалено'))
      setPendingDelete(null)
      setSelectedId(null)
      load()
      loadStats()
    } catch (error) {
      toast.error(getApiError(error, tr('Не удалось удалить обращение')))
    }
  }

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          {/* <div className="page-eyebrow">Администрирование</div> */}
          <h1 className="page-title">{tr('Обращения')}</h1>
          <p className="page-description">{tr('Отвечайте пользователям и управляйте статусами.')}</p>
        </div>
        <div className="row wrap">
          <Badge tone="info">{tr('Открыто: {count}', { count: stats?.open ?? 0 })}</Badge>
          <Badge tone="warning">
            {tr('В ожидании: {count}', { count: stats?.pending ?? 0 })}
          </Badge>
          <Badge tone="danger">
            {tr('Непрочитано: {count}', { count: stats?.unread ?? 0 })}
          </Badge>
        </div>
      </div>

      <div className="card section-card">
        <div className="row wrap">
          <div className="row grow" style={{ minWidth: 220 }}>
            <Search size={16} className="muted" />
            <input
              className="input"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={tr('Поиск по теме, имени или email')}
            />
          </div>
          <select
            className="select"
            style={{ maxWidth: 170 }}
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          >
            <option value="all">{tr('Все статусы')}</option>
            <option value="open">{tr('Открытые')}</option>
            <option value="pending">{tr('В ожидании')}</option>
            <option value="resolved">{tr('Решённые')}</option>
            <option value="closed">{tr('Закрытые')}</option>
          </select>
          <select
            className="select"
            style={{ maxWidth: 170 }}
            value={priority}
            onChange={(event) => setPriority(event.target.value)}
          >
            <option value="all">{tr('Все приоритеты')}</option>
            <option value="low">{tr('Низкий')}</option>
            <option value="normal">{tr('Обычный')}</option>
            <option value="high">{tr('Высокий')}</option>
          </select>
        </div>
      </div>

      {loading ? (
        <PageLoader text={tr('Загружаем обращения…')} />
      ) : tickets.length ? (
        <div className="support-layout">
          <section className="card section-card ticket-list">
            {tickets.map((ticket) => {
              const ticketStatus = ticketStatusMeta(ticket.status)
              const ticketPriority = ticketPriorityMeta(ticket.priority)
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
                    <Badge tone={ticketPriority.tone}>{tr(ticketPriority.label)}</Badge>
                  </span>
                  <span className="ticket-preview">
                    {ticket.user?.name ? `${ticket.user.name}: ` : ''}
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
              mode="admin"
              onTicketUpdate={() => {
                load({ silent: true, preferredId: null })
                loadStats()
              }}
              actions={
                <>
                  <select
                    className="select"
                    style={{ maxWidth: 150 }}
                    value={selected.status}
                    onChange={(event) => applyUpdate({ status: event.target.value })}
                  >
                    <option value="open">{tr('Открыто')}</option>
                    <option value="pending">{tr('В ожидании')}</option>
                    <option value="resolved">{tr('Решено')}</option>
                    <option value="closed">{tr('Закрыто')}</option>
                  </select>
                  <select
                    className="select"
                    style={{ maxWidth: 150 }}
                    value={selected.priority}
                    onChange={(event) => applyUpdate({ priority: event.target.value })}
                  >
                    <option value="low">{tr('Низкий')}</option>
                    <option value="normal">{tr('Обычный')}</option>
                    <option value="high">{tr('Высокий')}</option>
                  </select>
                  <select
                    className="select"
                    style={{ maxWidth: 190 }}
                    value={selected.assignedAdmin?.id || ''}
                    onChange={(event) =>
                      applyUpdate({ assignedAdminId: event.target.value ? Number(event.target.value) : null })
                    }
                  >
                    <option value="">{tr('Не назначен')}</option>
                    {admins.map((admin) => (
                      <option key={admin.id} value={admin.id}>
                        {admin.name}
                      </option>
                    ))}
                  </select>
                  <Button size="sm" variant="danger" onClick={() => setPendingDelete(selected)}>
                    <Trash2 size={14} />
                    {tr('Удалить')}
                  </Button>
                </>
              }
            />
          ) : (
            <section className="card chat">
              <div className="chat-empty">
                <Ticket size={26} />
                <span>{tr('Выберите обращение из списка')}</span>
              </div>
            </section>
          )}
        </div>
      ) : (
        <EmptyState
          icon={<Ticket size={22} />}
          title={tr('Обращений не найдено')}
          text={tr('Измените фильтры или дождитесь новых сообщений от пользователей.')}
        />
      )}

      {pendingDelete ? (
        <Modal
          title={tr('Удаление обращения')}
          size="modal-sm"
          onClose={() => setPendingDelete(null)}
          footer={
            <>
              <Button variant="ghost" onClick={() => setPendingDelete(null)}>
                {tr('Отмена')}
              </Button>
              <Button variant="danger" onClick={handleDelete}>
                {tr('Удалить')}
              </Button>
            </>
          }
        >
          <p className="muted">
            {tr('Обращение «{subject}» и все сообщения будут удалены безвозвратно.', {
              subject: pendingDelete.subject,
            })}
          </p>
        </Modal>
      ) : null}
    </div>
  )
}
