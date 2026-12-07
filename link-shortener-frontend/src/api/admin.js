import api from './client'

export const stats = () => api.get('/admin/stats').then((response) => response.data)

export const analytics = (params) =>
  api.get('/admin/analytics', { params }).then((response) => response.data)

export const users = (params) =>
  api.get('/admin/users', { params }).then((response) => response.data)

export const userOptions = () =>
  api.get('/admin/users/options').then((response) => response.data)

export const user = (id) =>
  api.get(`/admin/users/${id}`).then((response) => response.data)

export const createUser = (payload) =>
  api.post('/admin/users', payload).then((response) => response.data)

export const updateUser = (id, payload) =>
  api.put(`/admin/users/${id}`, payload).then((response) => response.data)

export const deleteUser = (id) =>
  api.delete(`/admin/users/${id}`).then((response) => response.data)

export const blockUser = (id) =>
  api.post(`/admin/users/${id}/block`).then((response) => response.data)

export const unblockUser = (id) =>
  api.post(`/admin/users/${id}/unblock`).then((response) => response.data)

export const admins = () => api.get('/admin/admins').then((response) => response.data)

export const ticketStats = () =>
  api.get('/admin/tickets/stats').then((response) => response.data)

export const tickets = (params) =>
  api.get('/admin/tickets', { params }).then((response) => response.data)

export const ticket = (id) =>
  api.get(`/admin/tickets/${id}`).then((response) => response.data)

export const ticketMessages = (id, params) =>
  api.get(`/admin/tickets/${id}/messages`, { params }).then((response) => response.data)

export const addTicketMessage = (id, message) =>
  api
    .post(`/admin/tickets/${id}/messages`, { message })
    .then((response) => response.data)

export const markTicketRead = (id) =>
  api.post(`/admin/tickets/${id}/read`).then((response) => response.data)

export const updateTicket = (id, payload) =>
  api.put(`/admin/tickets/${id}`, payload).then((response) => response.data)

export const deleteTicket = (id) =>
  api.delete(`/admin/tickets/${id}`).then((response) => response.data)
