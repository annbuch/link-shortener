const getLocale = () =>
  (typeof localStorage !== 'undefined' && localStorage.getItem('clickme-language') === 'en'
    ? 'en-US'
    : 'ru-RU')

export const formatNumber = (value) =>
  new Intl.NumberFormat(getLocale()).format(Number(value) || 0)

const toDate = (value) => {
  if (value === null || value === undefined || value === '') return null
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value
  const text = String(value)
  const timestamp = /^\d+$/.test(text) ? Number(text) : Date.parse(text)
  if (!Number.isFinite(timestamp)) return null
  const date = new Date(timestamp)
  return Number.isNaN(date.getTime()) ? null : date
}

export const formatDateTime = (value) => {
  const date = toDate(value)
  if (!date) return '—'
  return date.toLocaleString(getLocale(), {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export const formatDate = (value) => {
  const date = toDate(value)
  if (!date) return '—'
  return date.toLocaleDateString(getLocale(), {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

export const formatRelative = (value) => {
  const date = toDate(value)
  if (!date) return '—'
  const english = getLocale() === 'en-US'
  const diff = Date.now() - date.getTime()
  const minutes = Math.round(diff / 60000)
  if (minutes < 1) return english ? 'just now' : 'только что'
  if (minutes < 60) return english ? `${minutes} min ago` : `${minutes} мин назад`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return english ? `${hours} h ago` : `${hours} ч назад`
  const days = Math.round(hours / 24)
  if (days < 30) return english ? `${days} d ago` : `${days} дн назад`
  return formatDate(date)
}

export const formatDateTimeInput = (value) => {
  const date = toDate(value)
  if (!date) return ''
  const pad = (part) => String(part).padStart(2, '0')
  const year = date.getFullYear()
  const month = pad(date.getMonth() + 1)
  const day = pad(date.getDate())
  const hours = pad(date.getHours())
  const minutes = pad(date.getMinutes())
  return `${year}-${month}-${day}T${hours}:${minutes}`
}

export const pluralize = (count, forms) => {
  const value = Math.abs(Number(count)) || 0
  const mod10 = value % 10
  const mod100 = value % 100
  if (mod10 === 1 && mod100 !== 11) return forms[0]
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return forms[1]
  return forms[2]
}

export const displayName = (user) =>
  user?.name || user?.email || (getLocale() === 'en-US' ? 'User' : 'Пользователь')

export const initials = (name) => {
  const source = String(name || '').trim()
  if (!source) return 'C'
  const parts = source.split(/\s+/).filter(Boolean)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
}

export const truncate = (value, length = 70) => {
  const text = String(value || '')
  if (text.length <= length) return text
  return `${text.slice(0, length - 1)}…`
}

export const take = (items, count) => (Array.isArray(items) ? items.slice(0, count) : [])

export const parseTags = (value) =>
  String(value || '')
    .split(',')
    .map((tag) => tag.trim())
    .filter(Boolean)
