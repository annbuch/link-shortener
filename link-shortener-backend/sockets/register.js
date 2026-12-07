'use strict';

const { verifyAccessToken } = require('../utils/tokenService');
const { User } = require('../models');
const supportService = require('../modules/support/support.service');
const { messageSchema } = require('../modules/support/support.validation');

const MAX_MESSAGE_LENGTH = 5000;
const RATE_WINDOW_MS = 1000;
const RATE_MAX = 12;

const onlineUsers = new Map();
const rate = new Map();

const ticketRoom = (ticketId) => `ticket:${ticketId}`;
const userRoom = (userId) => `user:${userId}`;

const extractToken = (socket) => {
  const auth = socket.handshake.auth || {};
  const header = socket.handshake.headers.authorization || '';
  if (auth.token) return auth.token;
  if (typeof header === 'string') return header.replace(/^Bearer\s+/i, '');
  return null;
};

const socketAuth = async (socket, next) => {
  const token = extractToken(socket);
  if (!token) return next(new Error('auth_required'));

  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch (error) {
    return next(new Error('invalid_token'));
  }
  if (payload.type !== 'access') return next(new Error('invalid_token'));

  try {
    const user = await User.findByPk(payload.id);
    if (!user) return next(new Error('auth_required'));
    if (user.status === 'blocked') return next(new Error('account_blocked'));
    socket.data.user = user;
    socket.data.userId = user.id;
    socket.data.isAdmin = user.role === 'admin';
    return next();
  } catch (error) {
    return next(new Error('auth_required'));
  }
};

const rateAllowed = (socket) => {
  const now = Date.now();
  const attempts = (rate.get(socket.id) || []).filter((time) => now - time < RATE_WINDOW_MS);
  if (attempts.length >= RATE_MAX) {
    rate.set(socket.id, attempts);
    return false;
  }
  attempts.push(now);
  rate.set(socket.id, attempts);
  return true;
};

const parseTicketId = (value) => {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
};

const reply = (ack, payload) => {
  if (typeof ack === 'function') ack(payload);
};

const addOnline = (userId, socketId) => {
  const sockets = onlineUsers.get(userId) || new Set();
  sockets.add(socketId);
  onlineUsers.set(userId, sockets);
};

const removeOnline = (userId, socketId) => {
  const sockets = onlineUsers.get(userId);
  if (!sockets) return;
  sockets.delete(socketId);
  if (!sockets.size) onlineUsers.delete(userId);
};

const emitPresence = (io) => {
  io.to('admins').emit('support:presence', {
    userIds: Array.from(onlineUsers.keys()),
    at: Date.now()
  });
};

const sendUnread = async (socket) => {
  try {
    const counts = await supportService.unreadCounts(socket.data.user);
    socket.emit('support:unread', counts);
  } catch (error) {
    socket.emit('support:unread', { unread: 0 });
  }
};

const registerSockets = (io) => {
  io.use(socketAuth);

  io.on('connection', (socket) => {
    const { user, userId, isAdmin } = socket.data;

    addOnline(userId, socket.id);
    socket.join(userRoom(userId));
    if (isAdmin) socket.join('admins');

    sendUnread(socket);
    if (isAdmin) emitPresence(io);

    socket.emit('support:ready', {
      userId,
      role: user.role,
      at: Date.now()
    });

    socket.on('support:join', async (payload = {}, ack) => {
      const ticketId = parseTicketId(payload.ticketId);
      if (!ticketId) {
        reply(ack, { ok: false, error: 'Некорректное обращение' });
        return;
      }
      try {
        const ticket = await supportService.findTicket(ticketId);
        supportService.assertAccess(ticket, user);
        await socket.join(ticketRoom(ticket.id));
        reply(ack, { ok: true, ticketId: ticket.id, status: ticket.status });
      } catch (error) {
        reply(ack, { ok: false, error: error.message || 'Нет доступа к обращению' });
      }
    });

    socket.on('support:leave', async (payload = {}, ack) => {
      const ticketId = parseTicketId(payload.ticketId);
      if (ticketId) {
        await socket.leave(ticketRoom(ticketId));
      }
      reply(ack, { ok: true });
    });

    socket.on('support:send', async (payload = {}, ack) => {
      const ticketId = parseTicketId(payload.ticketId);
      const message = typeof payload.message === 'string' ? payload.message.trim() : '';
      const attachments = Array.isArray(payload.attachments) ? payload.attachments : [];

      if (!ticketId) {
        reply(ack, { ok: false, error: 'Некорректное обращение' });
        return;
      }
      const parsed = messageSchema.safeParse({ message, attachments });
      if (!parsed.success) {
        reply(ack, { ok: false, error: parsed.error.issues[0]?.message || 'Некорректное сообщение' });
        return;
      }
      if (message.length > MAX_MESSAGE_LENGTH) {
        reply(ack, { ok: false, error: 'Сообщение слишком длинное' });
        return;
      }
      if (!rateAllowed(socket)) {
        reply(ack, { ok: false, error: 'Слишком много сообщений. Подождите немного.' });
        return;
      }

      try {
        const created = await supportService.addMessage(
          user,
          ticketId,
          parsed.data.message || '',
          parsed.data.attachments || []
        );
        reply(ack, { ok: true, message: created });
      } catch (error) {
        reply(ack, { ok: false, error: error.message || 'Не удалось отправить сообщение' });
      }
    });

    socket.on('support:typing', (payload = {}, ack) => {
      const ticketId = parseTicketId(payload.ticketId);
      if (!ticketId || !socket.rooms.has(ticketRoom(ticketId))) {
        reply(ack, { ok: false, error: 'Вы не в обращении' });
        return;
      }
      socket.to(ticketRoom(ticketId)).emit('support:typing', {
        ticketId,
        userId,
        name: user.name,
        role: user.role,
        isTyping: Boolean(payload.isTyping)
      });
      reply(ack, { ok: true });
    });

    socket.on('support:read', async (payload = {}, ack) => {
      const ticketId = parseTicketId(payload.ticketId);
      if (!ticketId) {
        reply(ack, { ok: false, error: 'Некорректное обращение' });
        return;
      }
      try {
        const result = await supportService.markRead(user, ticketId);
        await sendUnread(socket);
        reply(ack, { ok: true, result });
      } catch (error) {
        reply(ack, { ok: false, error: error.message || 'Не удалось отметить прочитанным' });
      }
    });

    socket.on('support:unread:get', async (payload, ack) => {
      const callback = typeof payload === 'function' ? payload : ack;
      try {
        reply(callback, { ok: true, ...(await supportService.unreadCounts(user)) });
      } catch (error) {
        reply(callback, { ok: false, error: 'Не удалось получить счётчик' });
      }
    });

    socket.on('disconnect', () => {
      rate.delete(socket.id);
      removeOnline(userId, socket.id);
      if (isAdmin) emitPresence(io);
    });
  });
};

module.exports = { registerSockets };
