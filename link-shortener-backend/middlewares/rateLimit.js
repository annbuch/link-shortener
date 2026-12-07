'use strict';

const rateLimit = require('express-rate-limit');
const config = require('../config/env');

const createLimiter = ({ windowMs, limit, message }) => rateLimit({
  windowMs,
  limit,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({
      error: message || 'Слишком много запросов. Попробуйте позже.',
      code: 'RATE_LIMITED'
    });
  }
});

const authLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  message: 'Слишком много попыток входа. Попробуйте через 15 минут.'
});

const guestLinkLimiter = createLimiter({
  windowMs: 60 * 60 * 1000,
  limit: config.guest.maxLinksPerHour,
  message: 'Лимит создания ссылок без регистрации исчерпан. Войдите в аккаунт.'
});

const linkWriteLimiter = createLimiter({
  windowMs: 60 * 1000,
  limit: 120
});

const apiLimiter = createLimiter({
  windowMs: 60 * 1000,
  limit: 600
});

module.exports = { authLimiter, guestLinkLimiter, linkWriteLimiter, apiLimiter };
