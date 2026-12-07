import api from './client'

export const list = (params) =>
  api.get('/notifications', { params }).then((response) => response.data)

export const unreadCount = () =>
  api.get('/notifications/unread-count').then((response) => response.data)

export const markRead = (id) =>
  api.post(`/notifications/${id}/read`).then((response) => response.data)

export const markAllRead = () =>
  api.post('/notifications/read-all').then((response) => response.data)

export const remove = (id) =>
  api.delete(`/notifications/${id}`).then((response) => response.data)
