'use strict';

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { User } = require('../../models');
const { ApiError } = require('../../utils/errors');
const { serializeUser } = require('../../utils/serializers');
const config = require('../../config/env');
const mail = require('../../services/mail.service');
const {
  BCRYPT_ROUNDS,
  issueTokenPair,
  hashToken,
  signResetToken,
  verifyResetToken,
  verifyRefreshToken,
  passwordFingerprint
} = require('../../utils/tokenService');

const hashPassword = (password) => bcrypt.hash(password, BCRYPT_ROUNDS);

const authResponse = (user, pair) => ({
  token: pair.token,
  refreshToken: pair.refreshToken,
  expiresIn: pair.expiresIn,
  user: serializeUser(user)
});

const register = async ({ email, password, name }) => {
  const existing = await User.unscoped().findOne({ where: { email } });
  if (existing) {
    throw ApiError.conflict('Пользователь с таким email уже существует', 'EMAIL_TAKEN');
  }
  const user = await User.create({
    email,
    passwordHash: await hashPassword(password),
    name: name && name.trim() ? name.trim() : email.split('@')[0],
    role: 'user',
    status: 'active',
    isVerified: true,
    settings: { language: 'ru', timezone: 'Europe/Minsk', notifications: true }
  });
  const pair = issueTokenPair(user);
  await user.update({ refreshToken: hashToken(pair.refreshToken), lastLoginAt: Date.now() });
  return authResponse(user, pair);
};

const login = async ({ email, password }) => {
  const user = await User.scope('withSecrets').findOne({ where: { email } });
  if (!user) {
    throw ApiError.unauthorized('Неверный email или пароль', 'INVALID_CREDENTIALS');
  }
  if (user.status === 'blocked') {
    throw ApiError.forbidden('Аккаунт заблокирован. Обратитесь в поддержку.', 'ACCOUNT_BLOCKED');
  }
  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    throw ApiError.unauthorized('Неверный email или пароль', 'INVALID_CREDENTIALS');
  }
  const pair = issueTokenPair(user);
  await user.update({ refreshToken: hashToken(pair.refreshToken), lastLoginAt: Date.now() });
  return authResponse(user, pair);
};

const refresh = async (refreshToken) => {
  let decoded;
  try {
    decoded = verifyRefreshToken(refreshToken);
  } catch (error) {
    const message = error instanceof jwt.TokenExpiredError
      ? 'Срок действия refresh-токена истёк'
      : 'Недействительный refresh-токен';
    throw ApiError.unauthorized(message, 'INVALID_REFRESH_TOKEN');
  }
  if (decoded.type !== 'refresh') {
    throw ApiError.unauthorized('Ожидается refresh-токен', 'INVALID_TOKEN_TYPE');
  }
  const user = await User.scope('withSecrets').findByPk(decoded.id);
  if (!user) {
    throw ApiError.unauthorized('Пользователь не найден', 'USER_NOT_FOUND');
  }
  if (user.status === 'blocked') {
    throw ApiError.forbidden('Аккаунт заблокирован. Обратитесь в поддержку.', 'ACCOUNT_BLOCKED');
  }
  if (!user.refreshToken || user.refreshToken !== hashToken(refreshToken)) {
    throw ApiError.unauthorized(
      'Refresh-токен отозван или уже использован. Войдите заново.',
      'REFRESH_TOKEN_REVOKED'
    );
  }
  const pair = issueTokenPair(user);
  await user.update({ refreshToken: hashToken(pair.refreshToken) });
  return authResponse(user, pair);
};

const logout = async (refreshToken) => {
  if (!refreshToken) return { message: 'Выход выполнен успешно' };
  try {
    const decoded = verifyRefreshToken(refreshToken);
    const user = await User.scope('withSecrets').findByPk(decoded.id);
    if (user && user.refreshToken === hashToken(refreshToken)) {
      await user.update({ refreshToken: null });
    }
  } catch (error) {
    return { message: 'Выход выполнен успешно' };
  }
  return { message: 'Выход выполнен успешно' };
};

const forgotPassword = async (email) => {
  const user = await User.scope('withSecrets').findOne({ where: { email } });
  const response = {
    message: 'Если аккаунт с таким email существует, инструкции по восстановлению отправлены.'
  };
  if (!user || user.status === 'blocked') return response;

  const resetToken = signResetToken(user);
  const expiresAt = Date.now() + config.passwordReset.expiresMinutes * 60 * 1000;
  const resetLink = `${config.appUrl || 'http://localhost:5173'}/reset-password?token=${resetToken}`;

  await user.update({
    passwordResetTokenHash: hashToken(resetToken),
    passwordResetExpiresAt: expiresAt
  });

  try {
    await mail.sendPasswordResetEmail({
      to: user.email,
      name: user.name,
      resetLink,
      expiresMinutes: config.passwordReset.expiresMinutes
    });
  } catch (error) {
    console.warn(`[mail] Не удалось отправить письмо для восстановления пароля: ${error.message}`);
  }

  if (!config.isProduction) {
    response.resetToken = resetToken;
    response.resetLink = resetLink;
  }
  return response;
};

const resetPassword = async ({ token, newPassword }) => {
  let decoded;
  try {
    decoded = verifyResetToken(token);
  } catch (error) {
    throw ApiError.badRequest('Токен сброса недействителен или истёк', 'INVALID_RESET_TOKEN');
  }
  const user = await User.scope('withSecrets').findByPk(decoded.id);
  if (!user) {
    throw ApiError.notFound('Пользователь не найден', 'USER_NOT_FOUND');
  }
  const tokenHash = hashToken(token);
  if (
    !user.passwordResetTokenHash ||
    user.passwordResetTokenHash !== tokenHash ||
    !user.passwordResetExpiresAt ||
    Number(user.passwordResetExpiresAt) < Date.now()
  ) {
    throw ApiError.badRequest('Токен сброса уже использован или истёк', 'RESET_TOKEN_USED');
  }
  if (decoded.pwd !== passwordFingerprint(user.passwordHash)) {
    throw ApiError.badRequest('Токен сброса уже использован', 'RESET_TOKEN_USED');
  }
  const samePassword = await bcrypt.compare(newPassword, user.passwordHash);
  if (samePassword) {
    throw ApiError.badRequest('Новый пароль должен отличаться от текущего', 'SAME_PASSWORD');
  }

  const [affected] = await User.unscoped().update({
    passwordHash: await hashPassword(newPassword),
    refreshToken: null,
    passwordResetTokenHash: null,
    passwordResetExpiresAt: null
  }, {
    where: { id: user.id, passwordResetTokenHash: tokenHash }
  });

  if (!affected) {
    throw ApiError.badRequest('Токен сброса уже использован', 'RESET_TOKEN_USED');
  }
  return { message: 'Пароль успешно изменён. Войдите с новым паролем.' };
};

module.exports = {
  register,
  login,
  refresh,
  logout,
  forgotPassword,
  resetPassword,
  hashPassword
};
