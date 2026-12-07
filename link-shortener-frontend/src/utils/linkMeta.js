export const LINK_STATUS = {
  active: { label: 'Активна', tone: 'success' },
  inactive: { label: 'Выключена', tone: 'warning' },
  expired: { label: 'Истекла', tone: 'danger' },
  exhausted: { label: 'Лимит кликов', tone: 'warning' },
  deleted: { label: 'В корзине', tone: 'neutral' },
}

export const TICKET_STATUS = {
  open: { label: 'Открыто', tone: 'info' },
  pending: { label: 'В ожидании', tone: 'warning' },
  resolved: { label: 'Решено', tone: 'success' },
  closed: { label: 'Закрыто', tone: 'neutral' },
}

export const TICKET_PRIORITY = {
  low: { label: 'Низкий', tone: 'neutral' },
  normal: { label: 'Обычный', tone: 'info' },
  high: { label: 'Высокий', tone: 'danger' },
}

export const linkStatusMeta = (status) =>
  LINK_STATUS[status] || { label: status || 'Неизвестно', tone: 'neutral' }

export const ticketStatusMeta = (status) =>
  TICKET_STATUS[status] || { label: status || 'Неизвестно', tone: 'neutral' }

export const ticketPriorityMeta = (priority) =>
  TICKET_PRIORITY[priority] || { label: priority || 'Обычный', tone: 'neutral' }

export const PERIODS = [
  { value: 'today', label: 'Сегодня' },
  { value: '7d', label: '7 дней' },
  { value: '30d', label: '30 дней' },
  { value: '90d', label: '90 дней' },
  { value: 'all', label: 'Всё время' },
]

export const GROUP_COLORS = [
  '#8b5cf6',
  '#ec4899',
  '#38bdf8',
  '#34d399',
  '#fbbf24',
  '#fb7185',
  '#a78bfa',
  '#22d3ee',
]

export const CHART_COLORS = ['#8b5cf6', '#ec4899', '#38bdf8', '#34d399', '#fbbf24', '#fb7185']
