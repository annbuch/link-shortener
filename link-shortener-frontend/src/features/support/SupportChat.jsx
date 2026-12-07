import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Paperclip, Send, X } from 'lucide-react'
import * as supportApi from '../../api/support'
import * as adminApi from '../../api/admin'
import { getApiError } from '../../api/client'
import { useAuth } from '../../context/AuthContext'
import { useLanguage } from '../../context/LanguageContext'
import { useToast } from '../../context/ToastContext'
import { useSocket, useSocketEvent } from '../../socket/SocketContext'
import { Badge, Button, EmptyState } from '../../shared/ui/primitives'
import { formatDateTime, initials } from '../../utils/format'
import { ticketPriorityMeta, ticketStatusMeta } from '../../utils/linkMeta'

const mergeMessages = (current, incoming) => {
  if (current.some((message) => message.id === incoming.id)) {
    return current.map((message) => (message.id === incoming.id ? incoming : message))
  }
  return [...current, incoming]
}

const MAX_ATTACHMENT_SIZE = 2 * 1024 * 1024
const MAX_ATTACHMENTS = 3

const readFile = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader()
  reader.onload = () => resolve({
    name: file.name,
    type: file.type || 'application/octet-stream',
    size: file.size,
    data: reader.result,
  })
  reader.onerror = () => reject(reader.error)
  reader.readAsDataURL(file)
})

const formatFileSize = (size) => {
  const english = typeof localStorage !== 'undefined'
    && localStorage.getItem('clickme-language') === 'en'
  if (size < 1024) return `${size} ${english ? 'B' : 'Б'}`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} ${english ? 'KB' : 'КБ'}`
  return `${(size / (1024 * 1024)).toFixed(1)} ${english ? 'MB' : 'МБ'}`
}

export function SupportChat({ ticket, mode = 'user', actions, onTicketUpdate }) {
  const { user } = useAuth()
  const { tr } = useLanguage()
  const toast = useToast()
  const { emit, connected } = useSocket()
  const [messages, setMessages] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [text, setText] = useState('')
  const [attachments, setAttachments] = useState([])
  const [sending, setSending] = useState(false)
  const [typingName, setTypingName] = useState('')
  const listRef = useRef(null)
  const fileRef = useRef(null)
  const typingTimerRef = useRef(null)
  const typingStopRef = useRef(null)
  const onTicketUpdateRef = useRef(onTicketUpdate)

  const ownRole = mode === 'admin' ? 'admin' : 'user'

  useEffect(() => {
    onTicketUpdateRef.current = onTicketUpdate
  }, [onTicketUpdate])

  const markRead = useCallback(() => {
    if (!ticket?.id) return
    const reader = mode === 'admin' ? adminApi.markTicketRead : supportApi.markRead
    reader(ticket.id)
      .then(() => {
        window.dispatchEvent(new Event('clickme:unread-refresh'))
        onTicketUpdateRef.current?.({ ticketId: ticket.id })
      })
      .catch(() => {})
  }, [mode, ticket?.id])

  useEffect(() => {
    markRead()
  }, [markRead])

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    setMessages([])

    const loader = mode === 'admin' ? adminApi.ticketMessages : supportApi.messages
    loader(ticket.id, { limit: 200 })
      .then((data) => {
        if (active) setMessages(data.items || [])
      })
      .catch((requestError) => {
        if (active) setError(getApiError(requestError, tr('Не удалось загрузить сообщения')))
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [ticket.id, mode])

  useEffect(() => {
    if (!ticket?.id || !connected) return undefined
    emit('support:join', { ticketId: ticket.id })
    emit('support:read', { ticketId: ticket.id })
    return () => {
      emit('support:leave', { ticketId: ticket.id })
    }
  }, [emit, connected, ticket?.id])

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight
    }
  }, [messages, typingName])

  useSocketEvent('support:message', (payload) => {
    if (payload?.ticketId !== ticket.id || !payload.message) return
    setMessages((previous) => mergeMessages(previous, payload.message))
    if (payload.message.senderRole !== ownRole) markRead()
  })

  useSocketEvent('support:typing', (payload) => {
    if (payload?.ticketId !== ticket.id) return
    if (payload.userId === user?.id) return
    if (payload.isTyping) {
      setTypingName(payload.name || tr('Собеседник'))
      window.clearTimeout(typingTimerRef.current)
      typingTimerRef.current = window.setTimeout(() => setTypingName(''), 2800)
    } else {
      setTypingName('')
    }
  })

  useSocketEvent('support:ticket:update', (payload) => {
    if (payload?.ticketId === ticket.id) onTicketUpdate?.(payload)
  })

  const handleTextChange = (value) => {
    setText(value)
    emit('support:typing', { ticketId: ticket.id, isTyping: Boolean(value.trim()) })
    window.clearTimeout(typingStopRef.current)
    typingStopRef.current = window.setTimeout(() => {
      emit('support:typing', { ticketId: ticket.id, isTyping: false })
    }, 1500)
  }

  const handleFiles = async (event) => {
    const files = Array.from(event.target.files || [])
    event.target.value = ''
    if (!files.length) return
    if (attachments.length + files.length > MAX_ATTACHMENTS) {
      toast.error(tr('Можно прикрепить не больше {count} файлов', { count: MAX_ATTACHMENTS }))
      return
    }
    const accepted = files.filter((file) => {
      if (file.size > MAX_ATTACHMENT_SIZE) {
        toast.error(tr('Файл «{name}» больше 2 МБ', { name: file.name }))
        return false
      }
      return true
    })
    try {
      const loaded = await Promise.all(accepted.map(readFile))
      setAttachments((previous) => [...previous, ...loaded].slice(0, MAX_ATTACHMENTS))
    } catch {
      toast.error(tr('Не удалось прочитать файл'))
    }
  }

  const removeAttachment = (index) => {
    setAttachments((previous) => previous.filter((_, itemIndex) => itemIndex !== index))
  }

  const handleSend = async (event) => {
    event.preventDefault()
    const message = text.trim()
    if ((!message && !attachments.length) || sending) return
    setSending(true)
    const response = await emit('support:send', {
      ticketId: ticket.id,
      message,
      attachments,
    })
    setSending(false)
    if (!response?.ok) {
      toast.error(response?.error || tr('Не удалось отправить сообщение'))
      return
    }
    setText('')
    setAttachments([])
    emit('support:typing', { ticketId: ticket.id, isTyping: false })
    if (response.message) {
      setMessages((previous) => mergeMessages(previous, response.message))
    }
  }

  const status = ticketStatusMeta(ticket.status)
  const priority = ticketPriorityMeta(ticket.priority)
  const isClosed = ticket.status === 'closed'

  const headerMeta = useMemo(() => {
    const parts = [
      tr(status.label),
      `${tr('приоритет')}: ${tr(priority.label)}`,
    ]
    if (mode === 'admin' && ticket.user) parts.push(`${ticket.user.name} · ${ticket.user.email}`)
    return parts.join(' · ')
  }, [mode, priority.label, status.label, ticket.user, tr])

  return (
    <section className="card chat">
      <div className="chat-head">
        <div>
          <div className="row wrap" style={{ gap: 8 }}>
            <h2 className="section-title">{ticket.subject}</h2>
            <Badge tone={status.tone}>{tr(status.label)}</Badge>
            <Badge tone={priority.tone}>{tr(priority.label)}</Badge>
          </div>
          <p className="section-subtitle">
            {tr('Обращение #{id}', { id: ticket.id })} · {headerMeta}
          </p>
        </div>
        {actions ? <div className="row wrap">{actions}</div> : null}
      </div>

      <div className="chat-messages" ref={listRef}>
        {loading ? (
          <div className="page-loader" style={{ minHeight: 220 }}>
            <span className="spinner" />
            <span>{tr('Загружаем сообщения…')}</span>
          </div>
        ) : error ? (
          <div className="form-error">{error}</div>
        ) : messages.length ? (
          messages.map((message) => {
            if (message.senderRole === 'system') {
              return (
                <div key={message.id} className="bubble-system">
                  {message.body}
                </div>
              )
            }
            const mine = message.senderRole === ownRole
            return (
              <div key={message.id} className={mine ? 'bubble-row mine' : 'bubble-row'}>
                <span className="avatar" style={{ width: 30, height: 30, fontSize: 11 }}>
                  {initials(
                    message.sender?.name
                      || (message.senderRole === 'admin' ? tr('Поддержка') : tr('Вы')),
                  )}
                </span>
                <div className="bubble">
                  {!mine && message.sender?.name ? (
                    <div className="small muted" style={{ marginBottom: 4 }}>
                      {message.sender.name}
                    </div>
                  ) : null}
                  {message.body ? <div className="bubble-text">{message.body}</div> : null}
                  {message.attachments?.length ? (
                    <div className="bubble-attachments">
                      {message.attachments.map((file, index) => (
                        <a
                          key={`${file.name}-${index}`}
                          className="attachment"
                          href={file.data}
                          download={file.name}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <Paperclip size={13} />
                          <span className="attachment-name">{file.name}</span>
                          <span className="muted small">{formatFileSize(file.size)}</span>
                        </a>
                      ))}
                    </div>
                  ) : null}
                  <div className="bubble-meta">{formatDateTime(message.createdAt)}</div>
                </div>
              </div>
            )
          })
        ) : (
          <EmptyState
            title={tr('Сообщений пока нет')}
            text={tr('Напишите первое сообщение, и поддержка ответит.')}
          />
        )}
      </div>

      <div className="typing">
        {typingName ? tr('{name} печатает…', { name: typingName }) : ''}
      </div>

      <form className="chat-composer" onSubmit={handleSend}>
        {attachments.length ? (
          <div className="attachment-chips">
            {attachments.map((file, index) => (
              <span key={`${file.name}-${index}`} className="attachment-chip">
                <Paperclip size={13} />
                <span className="attachment-name">{file.name}</span>
                <span className="muted small">{formatFileSize(file.size)}</span>
                <button
                  type="button"
                  className="attachment-remove"
                  onClick={() => removeAttachment(index)}
                  aria-label={tr('Убрать {name}', { name: file.name })}
                >
                  <X size={13} />
                </button>
              </span>
            ))}
          </div>
        ) : null}
        <textarea
          className="textarea"
          value={text}
          onChange={(event) => handleTextChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault()
              handleSend(event)
            }
          }}
          placeholder={isClosed ? tr('Обращение закрыто') : tr('Введите сообщение…')}
          disabled={isClosed}
          maxLength={5000}
        />
        <input
          ref={fileRef}
          type="file"
          hidden
          multiple
          accept="image/*,.pdf,.txt,.csv,.doc,.docx,.xls,.xlsx,.zip"
          onChange={handleFiles}
        />
        <Button
          type="button"
          variant="secondary"
          onClick={() => fileRef.current?.click()}
          disabled={isClosed || attachments.length >= MAX_ATTACHMENTS}
          title={tr('Прикрепить файл (до 2 МБ)')}
        >
          <Paperclip size={16} />
          {tr('Файл')}
        </Button>
        <Button
          type="submit"
          variant="primary"
          disabled={(!text.trim() && !attachments.length) || isClosed}
          loading={sending}
        >
          <Send size={16} />
          {tr('Отправить')}
        </Button>
      </form>
    </section>
  )
}
