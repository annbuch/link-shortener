'use strict';

const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const config = require('../config/env');

const JWT_SECRET = config.jwt.accessSecret;
const JWT_REFRESH_SECRET = config.jwt.refreshSecret;
const ACCESS_EXPIRES_IN = config.jwt.accessExpiresIn;
const REFRESH_EXPIRES_IN = config.jwt.refreshExpiresIn;
const BCRYPT_ROUNDS = config.jwt.bcryptRounds;
const RESET_EXPIRES_IN = `${config.passwordReset.expiresMinutes}m`;

const secretFromEnv = Boolean(process.env.JWT_SECRET);

const signAccessToken = (user) => jwt.sign(
  { id: user.id, email: user.email, role: user.role, type: 'access', jti: crypto.randomUUID() },
  JWT_SECRET,
  { expiresIn: ACCESS_EXPIRES_IN }
);

const signRefreshToken = (user) => jwt.sign(
  { id: user.id, type: 'refresh', jti: crypto.randomUUID() },
  JWT_REFRESH_SECRET,
  { expiresIn: REFRESH_EXPIRES_IN }
);

const issueTokenPair = (user) => {
  const token = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  return { token, refreshToken, expiresIn: ACCESS_EXPIRES_IN };
};

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

const passwordFingerprint = (passwordHash) => hashToken(passwordHash || '').slice(0, 24);

const signResetToken = (user) => jwt.sign(
  {
    id: user.id,
    purpose: 'password-reset',
    pwd: passwordFingerprint(user.passwordHash),
    jti: crypto.randomUUID()
  },
  JWT_SECRET,
  { expiresIn: RESET_EXPIRES_IN }
);

const verifyResetToken = (token) => {
  const decoded = jwt.verify(token, JWT_SECRET);
  if (decoded.purpose !== 'password-reset') {
    throw new Error('Недействительный токен сброса пароля');
  }
  return decoded;
};

const verifyAccessToken = (token) => jwt.verify(token, JWT_SECRET);
const verifyRefreshToken = (token) => jwt.verify(token, JWT_REFRESH_SECRET);

const extractBearerToken = (req) => {
  const header = req.headers.authorization || req.headers.Authorization;
  if (!header) return { token: null, error: 'Требуется авторизация' };
  const [scheme, value] = String(header).split(' ');
  if (!/^Bearer$/i.test(scheme) || !value) {
    return {
      token: null,
      error: 'Неверный формат токена. Ожидается заголовок Authorization: Bearer <token>'
    };
  }
  return { token: value, error: null };
};

module.exports = {
  JWT_SECRET,
  JWT_REFRESH_SECRET,
  ACCESS_EXPIRES_IN,
  REFRESH_EXPIRES_IN,
  BCRYPT_ROUNDS,
  RESET_EXPIRES_IN,
  secretFromEnv,
  signAccessToken,
  signRefreshToken,
  issueTokenPair,
  hashToken,
  passwordFingerprint,
  signResetToken,
  verifyResetToken,
  verifyAccessToken,
  verifyRefreshToken,
  extractBearerToken
};
