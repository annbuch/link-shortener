import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import styles from './RealtimePanel.module.css'
import { useSocket } from '../../socket/useSocket'
import { emailFromToken } from '../../socket/client'
import { getAccessToken } from '../../utils/authStorage'
import { getLinkCode } from '../../utils/shortCode'
import { Button } from '../Button/Button'

const GENERAL = 'general'
const ROOM_CODE_RE = /^[A-Za-z0-9_-]{1,64}$/

const formatTime = (value) =>
  new Date(value).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })

export function RealtimePanel({ links = [], user, guestName, onBack }) {
  const token = user ? getAccessToken() : null
  const name = token ? emailFromToken(token) || user?.email || 'Пользователь' : guestName || 'Гость'
  const [room, setRoom] = useState(GENERAL)
  const [joinedRoom, setJoinedRoom] = useState('')
  const [messages, setMessages] = useState([])
  const [privateMessages, setPrivateMessages] = useState([])
  const [online, setOnline] = useState([])
  const [clicks, setClicks] = useState([])
  const [typingUsers, setTypingUsers] = useState(() => new Map())
  const [draft, setDraft] = useState('')
  const [privateDraft, setPrivateDraft] = useState('')
  const [recipient, setRecipient] = useState('')
  const [notice, setNotice] = useState('')
  const endRef = useRef(null)
  const typingTimers = useRef(new Map())

  const rooms = useMemo(() => {
    const codes = links
      .map(getLinkCode)
      .filter((code) => typeof code === 'string' && ROOM_CODE_RE.test(code))
    return [GENERAL, ...codes.map((code) => `link:${code}`)]
  }, [links])

  const registerTyping = useCallback((event, instance) => {
    if (!event.socketId || event.socketId === instance.id) return
    setTypingUsers((previous) => {
      const next = new Map(previous)
      if (event.isTyping) next.set(event.socketId, event.name)
      else next.delete(event.socketId)
      return next
    })
    const existing = typingTimers.current.get(event.socketId)
    if (existing) clearTimeout(existing)
    if (event.isTyping) {
      typingTimers.current.set(
        event.socketId,
        setTimeout(() => {
          setTypingUsers((previous) => {
            const next = new Map(previous)
            next.delete(event.socketId)
            return next
          })
          typingTimers.current.delete(event.socketId)
        }, 2500),
      )
    }
  }, [])

  const handlers = useMemo(
    () => ({
      'message:new': (message) =>
        setMessages((previous) =>
          previous.some((item) => item.id === message.id) ? previous : [...previous, message],
        ),
      system: (event) =>
        setMessages((previous) => [
          ...previous,
          {
            id: `system-${event.at}-${Math.random()}`,
            system: true,
            name: 'Система',
            text: event.text,
            at: event.at,
          },
        ]),
      'typing:update': registerTyping,
      'private:message': (message, instance) =>
        setPrivateMessages((previous) => [
          ...previous,
          { ...message, mine: message.from === instance.id },
        ]),
      'presence:update': (payload) => setOnline(payload.users || []),
      'analytics:click': (event) => setClicks((previous) => [event, ...previous].slice(0, 20)),
      connected: () => setJoinedRoom(''),
      disconnected: () => setJoinedRoom(''),
    }),
    [registerTyping],
  )

  const { emit, connected, socketId, error } = useSocket({ token, name, handlers })

  useEffect(() => () => typingTimers.current.forEach(clearTimeout), [])

  const joined = joinedRoom === room

  useEffect(() => {
    if (!connected) return
    emit('room:join', { room }, (ack) => {
      if (ack?.ok) {
        setMessages(Array.isArray(ack.history) ? ack.history : [])
        setJoinedRoom(room)
        setNotice('')
      } else {
        setNotice(ack?.error || 'Не удалось войти в комнату')
      }
    })
  }, [connected, room, emit])

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' })
  }, [messages.length])

  const recipients = online.filter((item) => item.socketId !== socketId)
  const selectedRecipient =
    recipient && recipients.some((item) => item.socketId === recipient)
      ? recipient
      : recipients[0]?.socketId || ''

  const sendMessage = (event) => {
    event.preventDefault()
    const text = draft.trim()
    if (!text || !connected || !joined) return
    emit('message:send', { room, text }, (ack) => {
      if (ack?.ok) {
        setDraft('')
        setNotice('')
      } else {
        setNotice(ack?.error || 'Сообщение не отправлено')
      }
    })
  }

  const handleDraft = (event) => {
    setDraft(event.target.value)
    if (connected) emit('typing', { room, isTyping: Boolean(event.target.value) })
  }

  const sendPrivate = (event) => {
    event.preventDefault()
    const text = privateDraft.trim()
    if (!text || !selectedRecipient || !connected) return
    emit('private:send', { to: selectedRecipient, text }, (ack) => {
      if (ack?.ok) {
        setPrivateDraft('')
        setNotice('')
      } else {
        setNotice(ack?.error || 'Приватное сообщение не отправлено')
      }
    })
  }

  return (
    <div className={styles.wrap}>
      <div className={styles.head}>
        <div>
          <h2 className={styles.title}>Real-time: чат и уведомления</h2>
          <p className={styles.subtitle}>
            <span className={connected ? styles.statusOn : styles.statusOff}>
              {connected ? '● подключено' : '○ нет соединения'}
            </span>
            {' · '}
            {name}
          </p>
        </div>
        <Button variant="ghost" onClick={onBack}>
          {user ? 'К ссылкам' : 'Выйти'}
        </Button>
      </div>

      {(notice || error) && <div className={styles.notice}>{notice || error}</div>}

      <div className={styles.grid}>
        <section className={styles.chat}>
          <label className={styles.roomField}>
            <span>Комната</span>
            <select className={styles.select} value={room} onChange={(event) => setRoom(event.target.value)}>
              {rooms.map((item) => (
                <option key={item} value={item}>
                  {item === GENERAL ? 'Общая (general)' : `Ссылка: ${item.slice(5)}`}
                </option>
              ))}
            </select>
          </label>

          <div className={styles.messages}>
            {messages.length === 0 && (
              <p className={styles.empty}>Сообщений пока нет. Напишите первым.</p>
            )}
            {messages.map((message) => (
              <div
                key={message.id}
                className={[
                  styles.message,
                  message.system ? styles.system : '',
                  message.socketId && message.socketId === socketId ? styles.mine : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                <div className={styles.meta}>
                  <b>{message.name}</b>
                  <span>{formatTime(message.at)}</span>
                </div>
                <div className={styles.text}>{message.text}</div>
              </div>
            ))}
            <div ref={endRef} />
          </div>

          {typingUsers.size > 0 && (
            <div className={styles.typing}>печатают: {Array.from(typingUsers.values()).join(', ')}</div>
          )}

          <form className={styles.composer} onSubmit={sendMessage}>
            <input
              className={styles.input}
              value={draft}
              onChange={handleDraft}
              placeholder="Сообщение в комнату"
              maxLength={1000}
            />
            <Button variant="primary" type="submit" disabled={!connected || !joined}>
              Отправить
            </Button>
          </form>
        </section>

        <aside className={styles.side}>
          <div className={styles.panel}>
            <h3>Онлайн ({online.length})</h3>
            <ul className={styles.online}>
              {online.map((item) => (
                <li key={item.socketId} className={item.socketId === socketId ? styles.self : ''}>
                  {item.name}
                  {item.guest ? ' (гость)' : ''}
                  {item.socketId === socketId ? ' — вы' : ''}
                </li>
              ))}
            </ul>
          </div>

          <div className={styles.panel}>
            <h3>Приватное сообщение</h3>
            <select className={styles.select} value={selectedRecipient} onChange={(event) => setRecipient(event.target.value)}>
              <option value="">Выберите получателя</option>
              {recipients.map((item) => (
                <option key={item.socketId} value={item.socketId}>
                  {item.name}
                </option>
              ))}
            </select>
            <input
              className={styles.input}
              value={privateDraft}
              onChange={(event) => setPrivateDraft(event.target.value)}
              placeholder="Только для выбранного"
              maxLength={1000}
            />
            <Button onClick={sendPrivate} disabled={!connected || !selectedRecipient}>
              Отправить лично
            </Button>
            <div className={styles.privateList}>
              {privateMessages.slice(-5).map((message) => (
                <div
                  key={message.id}
                  className={message.mine ? styles.privateMine : styles.privateIncoming}
                >
                  <b>{message.mine ? 'Вы → ' : `${message.name}: `}</b>
                  {message.text}
                </div>
              ))}
            </div>
          </div>

          <div className={styles.panel}>
            <h3>Живые клики</h3>
            {clicks.length === 0 ? (
              <p className={styles.empty}>Перейдите по короткой ссылке — событие появится здесь.</p>
            ) : (
              <ul className={styles.clicks}>
                {clicks.map((click, index) => (
                  <li key={`${click.at}-${index}`}>
                    <code>{click.shortCode}</code> · {formatTime(click.at)} · всего {click.totalClicks}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>
    </div>
  )
}
