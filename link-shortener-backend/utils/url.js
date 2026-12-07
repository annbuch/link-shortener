'use strict';

const config = require('../config/env');
const { ApiError } = require('./errors');

const normalizeUrl = (value) => {
  if (!value) {
    throw ApiError.badRequest('Укажите ссылку', 'URL_REQUIRED');
  }
  let raw = String(value).trim();
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(raw)) {
    raw = `https://${raw}`;
  }
  let url;
  try {
    url = new URL(raw);
  } catch (error) {
    throw ApiError.badRequest('Некорректный формат ссылки', 'INVALID_URL');
  }
  if (!['http:', 'https:'].includes(url.protocol)) {
    throw ApiError.badRequest('Поддерживаются только http и https ссылки', 'INVALID_URL_PROTOCOL');
  }
  if (!url.hostname || !url.hostname.includes('.')) {
    throw ApiError.badRequest('Ссылка должна содержать доменное имя', 'INVALID_URL_HOST');
  }
  return url.toString();
};

const getRequestBaseUrl = (req) => {
  if (config.publicBaseUrl) return config.publicBaseUrl;
  const forwardedProto = req.headers['x-forwarded-proto'];
  const protocol = forwardedProto ? String(forwardedProto).split(',')[0].trim() : req.protocol;
  const host = req.headers['x-forwarded-host'] || req.get('host');
  return `${protocol}://${host}`;
};

const buildShortUrl = (req, shortCode) => `${getRequestBaseUrl(req)}/${shortCode}`;

module.exports = { normalizeUrl, getRequestBaseUrl, buildShortUrl };
