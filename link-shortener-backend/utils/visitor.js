'use strict';

const crypto = require('crypto');
const { normalizeIp } = require('./geo');

const buildVisitorHash = (ip, userAgent) => {
  const day = new Date().toISOString().slice(0, 10);
  const raw = `${normalizeIp(ip) || 'unknown'}|${userAgent || 'unknown'}|${day}`;
  return crypto.createHash('sha256').update(raw).digest('hex');
};

module.exports = { buildVisitorHash };
