'use strict';

const bcrypt = require('bcryptjs');
const { User, Link, Group, SupportTicket } = require('../../models');
const { ApiError } = require('../../utils/errors');
const { serializeUser } = require('../../utils/serializers');
const { hashPassword } = require('../auth/auth.service');
const supportMessages = require('../support/support.messages');

const buildStats = async (userId) => {
  const [linksTotal, activeLinks, favorites, groups, tickets, clicksRow] = await Promise.all([
    Link.count({ where: { userId, deletedAt: null } }),
    Link.count({ where: { userId, deletedAt: null, isActive: true } }),
    Link.count({ where: { userId, deletedAt: null, isFavorite: true } }),
    Group.count({ where: { userId } }),
    SupportTicket.count({ where: { userId } }),
    Link.sum('clicks', { where: { userId, deletedAt: null } })
  ]);
  return {
    links: linksTotal,
    activeLinks,
    favorites,
    groups,
    tickets,
    totalClicks: Number(clicksRow) || 0
  };
};

const getProfile = async (user) => {
  const stats = await buildStats(user.id);
  return serializeUser(user, { includeStats: stats });
};

const updateProfile = async (user, payload) => {
  const updates = {};
  if (payload.name !== undefined) updates.name = payload.name;
  if (payload.avatarUrl !== undefined) updates.avatarUrl = payload.avatarUrl || null;
  if (payload.email !== undefined && payload.email !== user.email) {
    const existing = await User.unscoped().findOne({ where: { email: payload.email } });
    if (existing) {
      throw ApiError.conflict('Пользователь с таким email уже существует', 'EMAIL_TAKEN');
    }
    updates.email = payload.email;
  }
  await user.update(updates);
  return getProfile(user);
};

const updateSettings = async (user, payload) => {
  const settings = { ...(user.settings || {}), ...payload };
  await user.update({ settings });
  return getProfile(user);
};

const changePassword = async (user, { currentPassword, newPassword }) => {
  const fullUser = await User.scope('withSecrets').findByPk(user.id);
  const valid = await bcrypt.compare(currentPassword, fullUser.passwordHash);
  if (!valid) {
    throw ApiError.unauthorized('Неверный текущий пароль', 'INVALID_CURRENT_PASSWORD');
  }
  const same = await bcrypt.compare(newPassword, fullUser.passwordHash);
  if (same) {
    throw ApiError.badRequest('Новый пароль должен отличаться от текущего', 'SAME_PASSWORD');
  }
  await fullUser.update({
    passwordHash: await hashPassword(newPassword),
    refreshToken: null,
    passwordResetTokenHash: null,
    passwordResetExpiresAt: null
  });
  return { message: 'Пароль успешно изменён. Все сессии завершены, войдите заново.' };
};

const deleteAccount = async (user, { password }) => {
  const fullUser = await User.scope('withSecrets').findByPk(user.id);
  const valid = await bcrypt.compare(password, fullUser.passwordHash);
  if (!valid) {
    throw ApiError.unauthorized('Неверный пароль', 'INVALID_PASSWORD');
  }
  if (fullUser.role === 'admin') {
    const admins = await User.count({ where: { role: 'admin', status: 'active' } });
    if (admins <= 1) {
      throw ApiError.badRequest('Нельзя удалить единственного администратора', 'LAST_ADMIN');
    }
  }
  const tickets = await SupportTicket.findAll({
    where: { userId: fullUser.id },
    attributes: ['id']
  });
  await supportMessages.deleteByTicketIds(tickets.map((ticket) => ticket.id));
  await fullUser.destroy();
  return { message: 'Аккаунт удалён' };
};

module.exports = {
  buildStats,
  getProfile,
  updateProfile,
  updateSettings,
  changePassword,
  deleteAccount
};
