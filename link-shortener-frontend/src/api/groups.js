import api from './client'

export const list = () => api.get('/groups').then((response) => response.data)

export const get = (id) => api.get(`/groups/${id}`).then((response) => response.data)

export const create = (payload) =>
  api.post('/groups', payload).then((response) => response.data)

export const update = (id, payload) =>
  api.put(`/groups/${id}`, payload).then((response) => response.data)

export const remove = (id) =>
  api.delete(`/groups/${id}`).then((response) => response.data)
