import api from './client'

export const createLink = (payload) =>
  api.post('/public/links', payload).then((response) => response.data)

export const getLink = (token) =>
  api.get(`/public/links/${token}`).then((response) => response.data)

export const deleteLink = (token) =>
  api.delete(`/public/links/${token}`).then((response) => response.data)

export const qr = (token) =>
  api.get(`/public/links/${token}/qr`).then((response) => response.data)

export const resolve = (shortCode) =>
  api.get(`/public/resolve/${shortCode}`).then((response) => response.data)

export const checkAlias = (alias) =>
  api.get('/public/check-alias', { params: { alias } }).then((response) => response.data)

export const stats = () => api.get('/public/stats').then((response) => response.data)
