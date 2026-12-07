import api from './client'

export const getProfile = () => api.get('/users/me').then((response) => response.data)

export const updateProfile = (payload) =>
  api.put('/users/me', payload).then((response) => response.data)

export const getStats = () => api.get('/users/me/stats').then((response) => response.data)

export const changePassword = (payload) =>
  api.put('/users/me/password', payload).then((response) => response.data)

export const getSettings = () =>
  api.get('/users/me/settings').then((response) => response.data)

export const updateSettings = (payload) =>
  api.put('/users/me/settings', payload).then((response) => response.data)

export const deleteAccount = (password) =>
  api.delete('/users/me', { data: { password } }).then((response) => response.data)
