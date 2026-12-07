'use strict';

const dns = require('dns').promises;
const net = require('net');
const { ApiError } = require('./errors');
const config = require('../config/env');
const { normalizeUrl } = require('./url');

const isPrivateAddress = (address) => {
  if (!address) return true;
  if (net.isIPv4(address)) {
    const parts = address.split('.').map(Number);
    if (parts[0] === 10) return true;
    if (parts[0] === 127) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    if (parts[0] === 0) return true;
    return false;
  }
  if (net.isIPv6(address)) {
    const value = address.toLowerCase();
    if (value === '::1' || value === '::') return true;
    if (value.startsWith('fc') || value.startsWith('fd') || value.startsWith('fe80')) return true;
    return false;
  }
  return true;
};

const assertSafeUrl = async (rawUrl) => {
  const normalized = normalizeUrl(rawUrl);
  const parsed = new URL(normalized);
  if (['localhost', 'localhost.localdomain'].includes(parsed.hostname.toLowerCase())) {
    throw ApiError.badRequest('Недопустимый адрес для предпросмотра', 'PREVIEW_FORBIDDEN_HOST');
  }
  if (net.isIP(parsed.hostname) && isPrivateAddress(parsed.hostname)) {
    throw ApiError.badRequest('Недопустимый адрес для предпросмотра', 'PREVIEW_FORBIDDEN_HOST');
  }
  const addresses = await dns.lookup(parsed.hostname, { all: true }).catch(() => []);
  if (!addresses.length || addresses.some((item) => isPrivateAddress(item.address))) {
    throw ApiError.badRequest('Недопустимый адрес для предпросмотра', 'PREVIEW_FORBIDDEN_HOST');
  }
  return normalized;
};

const decodeHtml = (value) => String(value)
  .replace(/&amp;/g, '&')
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"')
  .replace(/&#39;/g, "'")
  .replace(/&nbsp;/g, ' ');

const extractMeta = (html, baseUrl) => {
  const pick = (pattern) => {
    const match = html.match(pattern);
    return match ? decodeHtml(match[1].trim()) : null;
  };
  const title = pick(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i)
    || pick(/<meta[^>]+name=["']twitter:title["'][^>]+content=["']([^"']+)["']/i)
    || pick(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const description = pick(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i)
    || pick(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i);
  const image = pick(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i);
  const siteName = pick(/<meta[^>]+property=["']og:site_name["'][^>]+content=["']([^"']+)["']/i);
  let favicon = pick(/<link[^>]+rel=["'][^"']*icon[^"']*["'][^>]+href=["']([^"']+)["']/i);
  if (!favicon) favicon = '/favicon.ico';

  const absolute = (value) => {
    if (!value) return null;
    try {
      return new URL(value, baseUrl).toString();
    } catch (error) {
      return null;
    }
  };

  return {
    title,
    description,
    image: absolute(image),
    siteName,
    favicon: absolute(favicon),
    url: baseUrl
  };
};

const fetchPreview = async (rawUrl) => {
  const url = await assertSafeUrl(rawUrl);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.upload.previewTimeoutMs);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'User-Agent': 'Click.me/1.0 (+https://click.me) link preview',
        Accept: 'text/html,application/xhtml+xml'
      }
    });
    if (!response.ok) {
      throw ApiError.badRequest('Не удалось загрузить страницу для предпросмотра', 'PREVIEW_UNAVAILABLE');
    }
    const reader = response.body.getReader();
    const chunks = [];
    let total = 0;
    while (total < config.upload.previewMaxBytes) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(Buffer.from(value));
      total += value.length;
    }
    reader.cancel().catch(() => {});
    const html = Buffer.concat(chunks).toString('utf8');
    return extractMeta(html, response.url || url);
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw ApiError.badRequest('Сайт не отвечает или недоступен для предпросмотра', 'PREVIEW_FAILED');
  } finally {
    clearTimeout(timer);
  }
};

module.exports = { fetchPreview, assertSafeUrl, isPrivateAddress };
