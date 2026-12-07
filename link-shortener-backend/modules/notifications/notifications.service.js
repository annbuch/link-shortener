'use strict';

const { Notification } = require('../../models');
const { ApiError } = require('../../utils/errors');
const { serializeNotification } = require('../../utils/serializers');
const { parsePagination } = require('../../utils/pagination');

const list = async (user, query) => {
  const { page, limit, offset } = parsePagination(query, 20);
  const where = { userId: user.id };
  if (query.unread === 'true') where.isRead = false;
  const { rows, count } = await Notification.findAndCountAll({
    where,
    order: [['createdAt', 'DESC']],
    limit,
    offset
  });
  return {
    items: rows.map(serializeNotification),
    total: count,
    page,
    limit,
    totalPages: Math.ceil(count / limit)
  };
};

const unreadCount = async (user) => {
  const count = await Notification.count({ where: { userId: user.id, isRead: false } });
  return { unread: count };
};

const markRead = async (user, id) => {
  const notification = await Notification.findOne({ where: { id: Number(id), userId: user.id } });
  if (!notification) throw ApiError.notFound('Уведомление не найдено', 'NOTIFICATION_NOT_FOUND');
  await notification.update({ isRead: true });
  return serializeNotification(notification);
};

const markAllRead = async (user) => {
  const [updated] = await Notification.update(
    { isRead: true },
    { where: { userId: user.id, isRead: false } }
  );
  return { updated };
};

const remove = async (user, id) => {
  const deleted = await Notification.destroy({ where: { id: Number(id), userId: user.id } });
  if (!deleted) throw ApiError.notFound('Уведомление не найдено', 'NOTIFICATION_NOT_FOUND');
  return { message: 'Уведомление удалено' };
};

module.exports = { list, unreadCount, markRead, markAllRead, remove };
