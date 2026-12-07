'use strict';

const { Notification, User } = require('../models');
const { emitNotification } = require('../utils/realtime');
const { serializeNotification } = require('../utils/serializers');

const notificationsEnabled = async (userId) => {
  if (!userId) return false;
  const user = await User.unscoped().findOne({
    where: { id: userId },
    attributes: ['id', 'status', 'settings']
  });
  if (!user || user.status !== 'active') return false;
  return user.settings?.notifications !== false;
};

const notify = async ({ userId, type = 'info', title, body = null, link = null }) => {
  if (!userId) return null;
  if (!(await notificationsEnabled(userId))) return null;
  const notification = await Notification.create({ userId, type, title, body, link });
  emitNotification({ userId, notification: serializeNotification(notification) });
  return notification;
};

const notifyAdmins = async ({ excludeUserId = null, ...payload }) => {
  const admins = await User.unscoped().findAll({
    where: { role: 'admin', status: 'active' },
    attributes: ['id', 'settings']
  });
  const targets = admins
    .filter((admin) => admin.id !== excludeUserId && admin.settings?.notifications !== false)
    .map((admin) => admin.id);
  await Promise.all(targets.map((adminId) => notify({ ...payload, userId: adminId })));
  return targets;
};

module.exports = { notify, notifyAdmins, notificationsEnabled };
