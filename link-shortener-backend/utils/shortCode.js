'use strict';

const crypto = require('crypto');
const { ApiError } = require('./errors');

const ALPHABET = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ALIAS_PATTERN = /^[a-zA-Z0-9_-]{2,50}$/;

const RESERVED_ALIASES = new Set([
  'api',
  'api-docs',
  'auth',
  'admin',
  'app',
  'assets',
  'analytics',
  'dashboard',
  'favicon.ico',
  'groups',
  'health',
  'links',
  'login',
  'logout',
  'notifications',
  'profile',
  'public',
  'register',
  'reset-password',
  'settings',
  'static',
  'support',
  'trash',
  'users',
  'socket.io',
  'swagger',
  'qr'
]);

const generateShortCode = (length = 7) => {
  const bytes = crypto.randomBytes(length);
  let result = '';
  for (let index = 0; index < length; index += 1) {
    result += ALPHABET[bytes[index] % ALPHABET.length];
  }
  return result;
};

const normalizeAlias = (alias) => {
  if (alias === undefined || alias === null) return null;
  const value = String(alias).trim();
  return value ? value : null;
};

const validateAlias = (alias) => {
  const value = normalizeAlias(alias);
  if (!value) return null;
  if (!ALIAS_PATTERN.test(value)) {
    throw ApiError.badRequest(
      'Алиас должен содержать от 2 до 50 символов: латинские буквы, цифры, дефис или подчёркивание',
      'INVALID_ALIAS'
    );
  }
  if (RESERVED_ALIASES.has(value.toLowerCase())) {
    throw ApiError.conflict('Этот алиас зарезервирован системой', 'ALIAS_RESERVED');
  }
  return value;
};

const generateUniqueShortCode = async (isTaken, length = 7, attempts = 10) => {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const code = generateShortCode(length);
    if (!(await isTaken(code))) return code;
  }
  throw ApiError.internal('Не удалось сгенерировать уникальный короткий код', 'CODE_GENERATION_FAILED');
};

const generateToken = (bytes = 24) => crypto.randomBytes(bytes).toString('base64url');

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

module.exports = {
  ALIAS_PATTERN,
  RESERVED_ALIASES,
  generateShortCode,
  generateUniqueShortCode,
  normalizeAlias,
  validateAlias,
  generateToken,
  hashToken
};
