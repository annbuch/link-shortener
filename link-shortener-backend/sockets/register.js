'use strict';

const crypto = require('crypto');
const { verifyAccessToken } = require('../utils/tokenService');

const HISTORY_LIMIT = 50;
const MAX_TEXT_LENGTH = 1000;
const RATE_WINDOW_MS = 1000;
const RATE_MAX = 15;
const LINK_ROOM_RE = /^link:[A-Za-z0-9_-]{1,64}$/;

const history = new Map();
const online = new Map();
const rate = new Map();

const normalizeRoom = (value) => {
  if (value === 'general') return value;
  if (typeof value === 'string' && LINK_ROOM_RE.test(value)) return value;
  return null;
};

const displayName = (socket) =>
  socket.data.name || socket.data.user?.email || `Гость ${socket.id.slice(0, 4)}`;

const actor = (socket) => ({
  id: socket.data.user?.id || socket.id,
  name: displayName(socket),
  socketId: socket.id,
});

const identity = (socket) => ({
  socketId: socket.id,
  userId: socket.data.user ? socket.data.user.id : null,
  name: displayName(socket),
  guest: Boolean(socket.data.guest),
});

const pushHistory = (room, message) => {
  const list = history.get(room) || [];
  list.push(message);
  if (list.length > HISTORY_LIMIT) list.splice(0, list.length - HISTORY_LIMIT);
  history.set(room, list);
};

const rateAllowed = (socket) => {
  const now = Date.now();
  const times = (rate.get(socket.id) || []).filter((time) => now - time < RATE_WINDOW_MS);
  if (times.length >= RATE_MAX) {
    rate.set(socket.id, times);
    return false;
  }
  times.push(now);
  rate.set(socket.id, times);
  return true;
};

const emitPresence = (io) => {
  const users = Array.from(online.values());
  io.emit('presence:update', { total: users.length, users, at: Date.now() });
};

const socketAuth = (socket, next) => {
  const auth = socket.handshake.auth || {};
  const header = socket.handshake.headers.authorization || '';
  const token = auth.token || (typeof header === 'string' ? header.replace(/^Bearer\s+/i, '') : '');
  const customName = typeof auth.name === 'string' ? auth.name.trim().slice(0, 30) : '';

  if (token) {
    try {
      const payload = verifyAccessToken(token);
      if (payload.type !== 'access') throw new Error('wrong token type');
      socket.data.user = { id: payload.id, email: payload.email, role: payload.role };
      socket.data.name = customName || payload.email || `User ${payload.id}`;
    } catch (err) {
      return next(new Error('invalid_token'));
    }
  } else {
    socket.data.guest = true;
    socket.data.name = customName || `Гость ${socket.id.slice(0, 4)}`;
  }
  return next();
};

const registerSockets = (io) => {
  io.use(socketAuth);

  io.on('connection', (socket) => {
    online.set(socket.id, identity(socket));
    emitPresence(io);
    socket.emit('system', { text: `Вы подключены как ${displayName(socket)}`, at: Date.now() });
    console.log(`Socket connected: ${socket.id} (${displayName(socket)})`);

    const leaveRoom = (room, notify) => {
      if (!room || !socket.rooms.has(room)) return;
      socket.leave(room);
      if (notify) {
        io.to(room).emit('system', { text: `${displayName(socket)} покинул комнату`, at: Date.now() });
      }
    };

    socket.on('room:join', (payload = {}, ack) => {
      const room = normalizeRoom(payload && payload.room);
      if (!room) {
        if (typeof ack === 'function') ack({ ok: false, error: 'Некорректная комната' });
        return;
      }
      if (socket.data.room && socket.data.room !== room) leaveRoom(socket.data.room, true);
      socket.join(room);
      socket.data.room = room;
      io.to(room).emit('system', { text: `${displayName(socket)} вошёл в комнату`, at: Date.now() });
      if (typeof ack === 'function') ack({ ok: true, room, history: history.get(room) || [] });
      emitPresence(io);
    });

    socket.on('room:leave', (payload = {}, ack) => {
      const room = normalizeRoom(payload && payload.room) || socket.data.room;
      leaveRoom(room, true);
      if (room === socket.data.room) socket.data.room = null;
      if (typeof ack === 'function') ack({ ok: true });
      emitPresence(io);
    });

    socket.on('message:send', (payload = {}, ack) => {
      const room = normalizeRoom(payload && payload.room) || socket.data.room || 'general';
      const text = typeof payload.text === 'string' ? payload.text.trim() : '';
      if (!socket.rooms.has(room)) return ack && ack({ ok: false, error: 'Сначала войдите в комнату' });
      if (!text) return ack && ack({ ok: false, error: 'Пустое сообщение' });
      if (text.length > MAX_TEXT_LENGTH) return ack && ack({ ok: false, error: 'Слишком длинное сообщение' });
      if (!rateAllowed(socket)) return ack && ack({ ok: false, error: 'Слишком много сообщений' });

      const message = { id: crypto.randomUUID(), room, ...actor(socket), text, at: Date.now() };
      pushHistory(room, message);
      io.to(room).emit('message:new', message);
      if (typeof ack === 'function') ack({ ok: true, message });
      return undefined;
    });

    socket.on('typing', (payload = {}, ack) => {
      const room = normalizeRoom(payload && payload.room) || socket.data.room || 'general';
      socket.to(room).emit('typing:update', {
        room,
        ...actor(socket),
        isTyping: Boolean(payload.isTyping),
      });
      if (typeof ack === 'function') ack({ ok: true });
    });

    socket.on('private:send', (payload = {}, ack) => {
      const to = payload && payload.to;
      const text = typeof payload.text === 'string' ? payload.text.trim() : '';
      const target = typeof to === 'string' ? io.sockets.sockets.get(to) : null;
      if (!target) return ack && ack({ ok: false, error: 'Получатель не в сети' });
      if (!text) return ack && ack({ ok: false, error: 'Пустое сообщение' });
      if (text.length > MAX_TEXT_LENGTH) return ack && ack({ ok: false, error: 'Слишком длинное сообщение' });
      if (!rateAllowed(socket)) return ack && ack({ ok: false, error: 'Слишком много сообщений' });

      const message = {
        id: crypto.randomUUID(),
        to: target.id,
        ...actor(socket),
        text,
        at: Date.now(),
        private: true,
      };
      target.emit('private:message', message);
      socket.emit('private:message', message);
      if (typeof ack === 'function') ack({ ok: true, message });
      return undefined;
    });

    socket.on('disconnecting', () => {
      socket.rooms.forEach((room) => {
        if (room !== socket.id) {
          io.to(room).emit('system', { text: `${displayName(socket)} отключился`, at: Date.now() });
        }
      });
    });

    socket.on('disconnect', (reason) => {
      online.delete(socket.id);
      rate.delete(socket.id);
      emitPresence(io);
      console.log(`Socket disconnected: ${socket.id} (${reason})`);
    });
  });
};

module.exports = { registerSockets };
