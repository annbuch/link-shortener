'use strict';

const { Op } = require('sequelize');
const { SupportTicket, User, Notification, sequelize } = require('../../models');
const { ApiError } = require('../../utils/errors');
const { serializeTicket, serializeMessage } = require('../../utils/serializers');
const { parsePagination } = require('../../utils/pagination');
const { notify, notifyAdmins } = require('../../services/notification.service');
const messages = require('./support.messages');
const {
  emitSupportMessage,
  emitSupportTicketUpdate,
  emitSupportUnread
} = require('../../utils/realtime');

const STATUS_LABELS = {
  open: 'Открыто',
  pending: 'В ожидании',
  resolved: 'Решено',
  closed: 'Закрыто'
};

const PRIORITY_LABELS = {
  low: 'Низкий',
  normal: 'Обычный',
  high: 'Высокий'
};

const ticketInclude = [
  { model: User, as: 'user', attributes: ['id', 'name', 'email'] },
  { model: User, as: 'assignedAdmin', attributes: ['id', 'name'] }
];

const isAdmin = (user) => user.role === 'admin';

const assertAccess = (ticket, user) => {
  if (!ticket) throw ApiError.notFound('Обращение не найдено', 'TICKET_NOT_FOUND');
  if (!isAdmin(user) && ticket.userId !== user.id) {
    throw ApiError.forbidden('Нет доступа к этому обращению', 'TICKET_FORBIDDEN');
  }
  return ticket;
};

const findTicket = async (id, options = {}) => SupportTicket.findByPk(Number(id), {
  include: ticketInclude,
  ...options
});

const withLastMessages = async (tickets, viewerRole) => {
  const lastMessages = await messages.lastByTicketIds(tickets.map((ticket) => ticket.id));
  return tickets.map((ticket) => serializeTicket(ticket, {
    viewerRole,
    lastMessage: lastMessages.get(ticket.id)
  }));
};

const listForUser = async (user, query) => {
  const { page, limit, offset } = parsePagination(query, 10);
  const where = { userId: user.id };
  if (query.status && query.status !== 'all') where.status = query.status;
  if (query.search) where.subject = { [Op.iLike]: `%${query.search}%` };

  const { rows, count } = await SupportTicket.findAndCountAll({
    where,
    include: ticketInclude,
    order: [['lastMessageAt', 'DESC'], ['createdAt', 'DESC']],
    limit,
    offset,
    distinct: true
  });

  return {
    items: await withLastMessages(rows, 'user'),
    total: count,
    page,
    limit,
    totalPages: Math.ceil(count / limit)
  };
};

const getTicket = async (user, id) => {
  const ticket = await findTicket(id);
  assertAccess(ticket, user);
  const rows = await messages.listForTicket(ticket.id);
  return serializeTicket(ticket, {
    viewerRole: isAdmin(user) ? 'admin' : 'user',
    messages: rows,
    lastMessage: rows[rows.length - 1]
  });
};

const getMessages = async (user, id, query) => {
  const ticket = await findTicket(id);
  assertAccess(ticket, user);
  const { page, limit, offset } = parsePagination(query, 50, 200);
  const { rows, count } = await messages.listPage(ticket.id, { limit, offset });
  return {
    items: rows.map(serializeMessage),
    total: count,
    page,
    limit,
    totalPages: Math.ceil(count / limit)
  };
};

const createTicket = async (user, payload) => {
  const ticket = await sequelize.transaction((transaction) => SupportTicket.create({
    userId: user.id,
    subject: payload.subject,
    priority: payload.priority || 'normal',
    status: 'open',
    lastMessageAt: Date.now(),
    adminUnreadCount: 1,
    userUnreadCount: 0
  }, { transaction }));

  try {
    await messages.create({
      ticketId: ticket.id,
      senderId: user.id,
      senderRole: 'user',
      senderName: user.name,
      senderAvatarUrl: user.avatarUrl,
      body: payload.message
    });
  } catch (error) {
    await ticket.destroy().catch(() => {});
    throw error;
  }

  const adminIds = await notifyAdmins({
    excludeUserId: user.id,
    type: 'support',
    title: `Новое обращение #${ticket.id}`,
    body: `${user.name}: ${payload.subject}`,
    link: `/admin/tickets/${ticket.id}`
  });

  adminIds.forEach((adminId) => emitSupportUnread({ userId: adminId }));
  emitSupportTicketUpdate({ ticketId: ticket.id, status: ticket.status });

  return getTicket(user, ticket.id);
};

const addMessage = async (user, id, body, attachments = []) => {
  const ticket = await findTicket(id);
  assertAccess(ticket, user);
  if (ticket.status === 'closed') {
    throw ApiError.conflict('Обращение закрыто. Откройте новое обращение.', 'TICKET_CLOSED');
  }

  const senderRole = isAdmin(user) ? 'admin' : 'user';
  const now = Date.now();
  const message = await messages.create({
    ticketId: ticket.id,
    senderId: user.id,
    senderRole,
    senderName: user.name,
    senderAvatarUrl: user.avatarUrl,
    body,
    attachments
  });

  const updates = { lastMessageAt: now };
  if (senderRole === 'user') {
    updates.adminUnreadCount = ticket.adminUnreadCount + 1;
    if (ticket.status === 'resolved') updates.status = 'open';
  } else {
    updates.userUnreadCount = ticket.userUnreadCount + 1;
    if (ticket.status === 'open') updates.status = 'pending';
  }
  await ticket.update(updates);

  const payload = serializeMessage(message);
  const notificationBody = body ? body.slice(0, 160) : `Вложение: ${attachments[0]?.name || 'файл'}`;

  emitSupportMessage({ ticketId: ticket.id, message: payload });
  emitSupportTicketUpdate({
    ticketId: ticket.id,
    status: updates.status || ticket.status,
    adminUnreadCount: updates.adminUnreadCount ?? ticket.adminUnreadCount,
    userUnreadCount: updates.userUnreadCount ?? ticket.userUnreadCount,
    lastMessageAt: now
  });

  if (senderRole === 'user') {
    const adminIds = await notifyAdmins({
      excludeUserId: user.id,
      type: 'support',
      title: `Сообщение в обращении #${ticket.id}`,
      body: notificationBody,
      link: `/admin/tickets/${ticket.id}`
    });
    adminIds.forEach((adminId) => emitSupportUnread({ userId: adminId }));
  } else if (ticket.userId) {
    await notify({
      userId: ticket.userId,
      type: 'support',
      title: `Ответ поддержки по обращению #${ticket.id}`,
      body: notificationBody,
      link: `/app/support/${ticket.id}`
    });
    emitSupportUnread({ userId: ticket.userId });
  }

  return payload;
};

const markRead = async (user, id) => {
  const ticket = await findTicket(id);
  assertAccess(ticket, user);
  const admin = isAdmin(user);
  const senderRole = admin ? 'user' : 'admin';
  await messages.markRead(ticket.id, senderRole);
  await ticket.update(admin ? { adminUnreadCount: 0 } : { userUnreadCount: 0 });
  await Notification.update(
    { isRead: true },
    {
      where: {
        userId: user.id,
        isRead: false,
        link: { [Op.in]: [`/app/support/${ticket.id}`, `/admin/tickets/${ticket.id}`] }
      }
    }
  );
  emitSupportUnread({ userId: user.id });
  return { message: 'Сообщения прочитаны' };
};

const updateTicket = async (user, id, payload) => {
  const ticket = await findTicket(id);
  assertAccess(ticket, user);
  const admin = isAdmin(user);
  const updates = {};
  const systemNotes = [];

  if (payload.subject !== undefined) updates.subject = payload.subject;
  if (payload.priority !== undefined) {
    updates.priority = payload.priority;
    systemNotes.push(`Приоритет изменён: ${PRIORITY_LABELS[payload.priority] || payload.priority}`);
  }
  if (payload.status !== undefined) {
    if (!admin && !['open', 'closed'].includes(payload.status)) {
      throw ApiError.forbidden('Пользователь может только закрыть или переоткрыть обращение', 'STATUS_FORBIDDEN');
    }
    updates.status = payload.status;
    systemNotes.push(`Статус изменён: ${STATUS_LABELS[payload.status] || payload.status}`);
  }
  if (payload.assignedAdminId !== undefined) {
    if (!admin) throw ApiError.forbidden('Назначение администратора недоступно', 'ASSIGN_FORBIDDEN');
    if (payload.assignedAdminId) {
      const target = await User.findOne({
        where: { id: payload.assignedAdminId, role: 'admin', status: 'active' }
      });
      if (!target) throw ApiError.badRequest('Администратор не найден', 'ADMIN_NOT_FOUND');
    }
    updates.assignedAdminId = payload.assignedAdminId || null;
    systemNotes.push(payload.assignedAdminId
      ? 'Обращение назначено администратору'
      : 'Назначение администратора снято');
  }

  await ticket.update(updates);

  if (systemNotes.length) {
    const message = await messages.create({
      ticketId: ticket.id,
      senderId: user.id,
      senderRole: 'system',
      senderName: user.name,
      senderAvatarUrl: user.avatarUrl,
      body: systemNotes.join('. ')
    });
    emitSupportMessage({ ticketId: ticket.id, message: serializeMessage(message) });
  }

  emitSupportTicketUpdate({ ticketId: ticket.id, status: ticket.status });
  if (ticket.userId) emitSupportUnread({ userId: ticket.userId });

  const updated = await findTicket(ticket.id);
  return serializeTicket(updated, { viewerRole: admin ? 'admin' : 'user' });
};

const deleteTicket = async (user, id) => {
  const ticket = await findTicket(id);
  assertAccess(ticket, user);
  const ticketId = ticket.id;
  const userId = ticket.userId;
  await messages.deleteByTicketId(ticketId);
  await ticket.destroy();
  emitSupportTicketUpdate({ ticketId, deleted: true });
  if (userId) emitSupportUnread({ userId });
  return { message: 'Обращение удалено', id: ticketId };
};

const unreadCounts = async (user) => {
  if (isAdmin(user)) {
    const adminUnread = await SupportTicket.sum('adminUnreadCount', { where: { adminUnreadCount: { [Op.gt]: 0 } } });
    return { unread: Number(adminUnread) || 0, role: 'admin' };
  }
  const userUnread = await SupportTicket.sum('userUnreadCount', { where: { userId: user.id, userUnreadCount: { [Op.gt]: 0 } } });
  return { unread: Number(userUnread) || 0, role: 'user' };
};

const adminList = async (query) => {
  const { page, limit, offset } = parsePagination(query, 20);
  const where = {};
  if (query.status && query.status !== 'all') where.status = query.status;
  if (query.priority && query.priority !== 'all') where.priority = query.priority;
  if (query.assigned === 'me') where.assignedAdminId = query.adminId;
  if (query.assigned === 'none') where.assignedAdminId = null;
  if (query.search) {
    where[Op.or] = [
      { subject: { [Op.iLike]: `%${query.search}%` } },
      { '$user.name$': { [Op.iLike]: `%${query.search}%` } },
      { '$user.email$': { [Op.iLike]: `%${query.search}%` } }
    ];
  }

  const { rows, count } = await SupportTicket.findAndCountAll({
    where,
    include: ticketInclude,
    order: [
      ['status', 'ASC'],
      ['lastMessageAt', 'DESC'],
      ['createdAt', 'DESC']
    ],
    limit,
    offset,
    distinct: true
  });

  return {
    items: await withLastMessages(rows, 'admin'),
    total: count,
    page,
    limit,
    totalPages: Math.ceil(count / limit)
  };
};

const adminStats = async () => {
  const [open, pending, resolved, closed, unread] = await Promise.all([
    SupportTicket.count({ where: { status: 'open' } }),
    SupportTicket.count({ where: { status: 'pending' } }),
    SupportTicket.count({ where: { status: 'resolved' } }),
    SupportTicket.count({ where: { status: 'closed' } }),
    SupportTicket.sum('adminUnreadCount', { where: { adminUnreadCount: { [Op.gt]: 0 } } })
  ]);
  return {
    open,
    pending,
    resolved,
    closed,
    total: open + pending + resolved + closed,
    unread: Number(unread) || 0
  };
};

module.exports = {
  listForUser,
  getTicket,
  getMessages,
  createTicket,
  addMessage,
  markRead,
  updateTicket,
  deleteTicket,
  unreadCounts,
  adminList,
  adminStats,
  assertAccess,
  findTicket,
  isAdmin
};
