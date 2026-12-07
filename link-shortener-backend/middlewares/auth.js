'use strict';

const jwt = require('jsonwebtoken');
const { User } = require('../models');
const { verifyAccessToken, extractBearerToken } = require('../utils/tokenService');
const { ApiError } = require('../utils/errors');
const { asyncHandler } = require('../utils/asyncHandler');

const attachUser = async (req, decoded) => {
  const user = await User.findByPk(decoded.id);
  if (!user) {
    throw ApiError.unauthorized('Пользователь не найден', 'USER_NOT_FOUND');
  }
  if (user.status === 'blocked') {
    throw ApiError.forbidden('Аккаунт заблокирован. Обратитесь в поддержку.', 'ACCOUNT_BLOCKED');
  }
  req.user = user;
  req.auth = decoded;
  return user;
};

const authenticate = asyncHandler(async (req, res, next) => {
  const { token, error } = extractBearerToken(req);
  if (!token) {
    throw ApiError.unauthorized(error || 'Требуется авторизация');
  }
  let decoded;
  try {
    decoded = verifyAccessToken(token);
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) {
      throw ApiError.unauthorized('Срок действия токена истёк, обновите токен', 'TOKEN_EXPIRED');
    }
    throw ApiError.unauthorized('Недействительный токен', 'INVALID_TOKEN');
  }
  if (decoded.type !== 'access') {
    throw ApiError.unauthorized('Ожидается access-токен', 'INVALID_TOKEN_TYPE');
  }
  await attachUser(req, decoded);
  next();
});

const optionalAuth = asyncHandler(async (req, res, next) => {
  const { token } = extractBearerToken(req);
  if (!token) return next();
  try {
    const decoded = verifyAccessToken(token);
    if (decoded.type === 'access') {
      await attachUser(req, decoded);
    }
  } catch (error) {
    if (error instanceof ApiError && error.code === 'ACCOUNT_BLOCKED') {
      return next(error);
    }
  }
  next();
});

const requireAdmin = (req, res, next) => {
  if (!req.user) return next(ApiError.unauthorized());
  if (req.user.role !== 'admin') {
    return next(ApiError.forbidden('Доступ разрешён только администраторам', 'ADMIN_ONLY'));
  }
  next();
};

module.exports = { authenticate, optionalAuth, requireAdmin };
