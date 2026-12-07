import api from './client'

export const overview = (params) =>
  api.get('/analytics/overview', { params }).then((response) => response.data)

export const link = (id, params) =>
  api.get(`/analytics/links/${id}`, { params }).then((response) => response.data)

export const clicks = (id, params) =>
  api.get(`/analytics/links/${id}/clicks`, { params }).then((response) => response.data)

export const exportLink = (id, params) =>
  api
    .get(`/analytics/links/${id}/export`, { params, responseType: 'blob' })
    .then((response) => response.data)

export const exportLinks = () =>
  api
    .get('/analytics/export/links', { responseType: 'blob' })
    .then((response) => response.data)
