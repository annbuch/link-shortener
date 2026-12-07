import api from './client'

export const register = (payload) =>
  api.post('/auth/register', payload).then((response) => response.data)

export const login = (payload) =>
  api.post('/auth/login', payload).then((response) => response.data)

export const logout = (refreshToken) =>
  api.post('/auth/logout', { refreshToken }).then((response) => response.data)

export const forgotPassword = (email) =>
  api.post('/auth/forgot-password', { email }).then((response) => response.data)

export const resetPassword = (token, newPassword) =>
  api.post('/auth/reset-password', { token, newPassword }).then((response) => response.data)
