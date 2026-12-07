import api from './client'

export const list = (params) =>
  api.get('/support/tickets', { params }).then((response) => response.data)

export const get = (id) =>
  api.get(`/support/tickets/${id}`).then((response) => response.data)

export const messages = (id, params) =>
  api.get(`/support/tickets/${id}/messages`, { params }).then((response) => response.data)

export const create = (payload) =>
  api.post('/support/tickets', payload).then((response) => response.data)

export const addMessage = (id, message) =>
  api.post(`/support/tickets/${id}/messages`, { message }).then((response) => response.data)

export const markRead = (id) =>
  api.post(`/support/tickets/${id}/read`).then((response) => response.data)

export const unread = () =>
  api.get('/support/tickets/unread').then((response) => response.data)

export const update = (id, payload) =>
  api.put(`/support/tickets/${id}`, payload).then((response) => response.data)

export const remove = (id) =>
  api.delete(`/support/tickets/${id}`).then((response) => response.data)
