import api from './client'

export const list = (params) =>
  api.get('/links', { params }).then((response) => response.data)

export const get = (id) => api.get(`/links/${id}`).then((response) => response.data)

export const create = (payload) =>
  api.post('/links', payload).then((response) => response.data)

export const bulkCreate = (items) =>
  api.post('/links/bulk', { items }).then((response) => response.data)

export const bulkUpdate = (ids, updates) =>
  api.put('/links/bulk', { ids, updates }).then((response) => response.data)

export const bulkRemove = (ids) =>
  api.delete('/links/bulk', { data: { ids } }).then((response) => response.data)

export const duplicate = (id) =>
  api.post(`/links/${id}/duplicate`).then((response) => response.data)

export const history = (id) =>
  api.get(`/links/${id}/history`).then((response) => response.data)

export const update = (id, payload) =>
  api.put(`/links/${id}`, payload).then((response) => response.data)

export const remove = (id) =>
  api.delete(`/links/${id}`).then((response) => response.data)

export const restore = (id) =>
  api.post(`/links/${id}/restore`).then((response) => response.data)

export const activate = (id) =>
  api.post(`/links/${id}/activate`).then((response) => response.data)

export const deactivate = (id) =>
  api.post(`/links/${id}/deactivate`).then((response) => response.data)

export const favorite = (id) =>
  api.post(`/links/${id}/favorite`).then((response) => response.data)

export const trash = () => api.get('/links/trash').then((response) => response.data)

export const emptyTrash = () =>
  api.delete('/links/trash').then((response) => response.data)

export const qr = (id) => api.get(`/links/${id}/qr`).then((response) => response.data)

export const preview = (id) =>
  api.get(`/links/${id}/preview`).then((response) => response.data)

export const checkAlias = (alias) =>
  api.get('/links/check-alias', { params: { alias } }).then((response) => response.data)
