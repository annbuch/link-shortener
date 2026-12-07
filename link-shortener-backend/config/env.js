'use strict';

const toNumber = (value, fallback) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const toBoolean = (value, fallback = false) => {
  if (value === undefined) return fallback;
  return String(value).toLowerCase() === 'true';
};

const nodeEnv = process.env.NODE_ENV || 'development';
const corsOrigin = process.env.CORS_ORIGIN || 'http://localhost:5173';
const firstCorsOrigin = corsOrigin.split(',')[0].trim();

module.exports = {
  nodeEnv,
  isProduction: nodeEnv === 'production',
  port: toNumber(process.env.PORT, 3000),
  corsOrigin,
  publicBaseUrl: (process.env.PUBLIC_BASE_URL || '').replace(/\/+$/, ''),
  appUrl: (process.env.FRONTEND_URL || firstCorsOrigin || '').replace(/\/+$/, ''),
  jwt: {
    accessSecret: process.env.JWT_SECRET || 'dev-secret-change-me',
    refreshSecret: process.env.JWT_REFRESH_SECRET || `${process.env.JWT_SECRET || 'dev-secret-change-me'}-refresh`,
    accessExpiresIn: process.env.JWT_EXPIRES_IN || '1h',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
    bcryptRounds: toNumber(process.env.BCRYPT_ROUNDS, 10)
  },
  passwordReset: {
    expiresMinutes: toNumber(process.env.PASSWORD_RESET_EXPIRES_MINUTES, 30)
  },
  mail: {
    host: process.env.SMTP_HOST || '',
    port: toNumber(process.env.SMTP_PORT, 587),
    secure: toBoolean(process.env.SMTP_SECURE, false),
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || 'Click.me <no-reply@click.me>'
  },
  links: {
    defaultCodeLength: toNumber(process.env.SHORT_CODE_LENGTH, 7),
    trashRetentionDays: toNumber(process.env.TRASH_RETENTION_DAYS, 7),
    maxTags: toNumber(process.env.MAX_LINK_TAGS, 10)
  },
  guest: {
    maxLinksPerHour: toNumber(process.env.GUEST_LINKS_PER_HOUR, 10)
  },
  upload: {
    previewTimeoutMs: toNumber(process.env.PREVIEW_TIMEOUT_MS, 3000),
    previewMaxBytes: toNumber(process.env.PREVIEW_MAX_BYTES, 200000)
  },
  dbSync: toBoolean(process.env.DB_SYNC, false),
  mongo: {
    uri: process.env.MONGO_URI || '',
    dnsServers: process.env.DNS_SERVERS || ''
  }
};
