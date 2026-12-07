'use strict';

const { io } = require('socket.io-client');

const API_URL = (process.env.API_URL || 'http://localhost:3100').replace(/\/+$/, '');
const API_BASE = (process.env.API_BASE || `${API_URL}/api`).replace(/\/+$/, '');
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const email = `socket-smoke-${suffix}@example.com`;
const password = 'SmokeTest123!';
const name = 'Socket Smoke';

const request = async (path, options = {}) => {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });
  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch (error) {
    data = text;
  }
  if (!response.ok) {
    throw new Error(`${options.method || 'GET'} ${path} -> ${response.status}: ${data?.error || text}`);
  }
  return data;
};

const connect = (token) => new Promise((resolve, reject) => {
  const socket = io(API_URL, {
    auth: { token },
    transports: ['websocket'],
    reconnection: false
  });
  const timer = setTimeout(() => {
    socket.close();
    reject(new Error('Таймаут подключения Socket.IO'));
  }, 7000);
  socket.once('support:ready', () => {
    clearTimeout(timer);
    resolve(socket);
  });
  socket.once('connect_error', (error) => {
    clearTimeout(timer);
    reject(error);
  });
});

const emitAck = (socket, event, payload) => new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error(`Таймаут ${event}`)), 7000);
  socket.emit(event, payload, (response) => {
    clearTimeout(timer);
    if (response?.ok) resolve(response);
    else reject(new Error(response?.error || `Ошибка ${event}`));
  });
});

const waitEvent = (socket, event, predicate) => new Promise((resolve, reject) => {
  const timer = setTimeout(() => {
    socket.off(event, handler);
    reject(new Error(`Таймаут события ${event}`));
  }, 7000);
  const handler = (payload) => {
    if (predicate && !predicate(payload)) return;
    clearTimeout(timer);
    socket.off(event, handler);
    resolve(payload);
  };
  socket.on(event, handler);
});

const run = async () => {
  const auth = await request('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ email, password, name })
  });
  const token = auth.token;
  const ticket = await request('/support/tickets', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      subject: `Socket smoke ${suffix}`,
      message: 'Проверка realtime-чата',
      priority: 'normal'
    })
  });

  const first = await connect(token);
  const second = await connect(token);

  try {
    await Promise.all([
      emitAck(first, 'support:join', { ticketId: ticket.id }),
      emitAck(second, 'support:join', { ticketId: ticket.id })
    ]);

    const incoming = waitEvent(second, 'support:message', (payload) => payload.ticketId === ticket.id);
    const sent = await emitAck(first, 'support:send', {
      ticketId: ticket.id,
      message: 'Сообщение через support:send'
    });
    const delivered = await incoming;
    if (sent.message?.body !== delivered.message?.body) {
      throw new Error('Текст сообщения не совпал');
    }

    const typing = waitEvent(second, 'support:typing', (payload) => payload.ticketId === ticket.id);
    await emitAck(first, 'support:typing', { ticketId: ticket.id, isTyping: true });
    await typing;

    const attachment = {
      name: 'note.txt',
      type: 'text/plain',
      size: 5,
      data: 'data:text/plain;base64,aGVsbG8='
    };
    const withFile = await emitAck(first, 'support:send', {
      ticketId: ticket.id,
      message: '',
      attachments: [attachment]
    });
    if (withFile.message?.attachments?.[0]?.name !== attachment.name) {
      throw new Error('Вложение не сохранилось');
    }

    await emitAck(second, 'support:read', { ticketId: ticket.id });
    const unread = await emitAck(second, 'support:unread:get');
    if (typeof unread.unread !== 'number') throw new Error('Некорректный счётчик unread');

    console.log('Socket.IO support smoke: OK');
    console.log(`  ticket=${ticket.id}, messages=3, attachments=1, unread=${unread.unread}`);
  } finally {
    first.close();
    second.close();
    await request(`/support/tickets/${ticket.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` }
    }).catch(() => {});
    await request('/users/me', {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ password })
    }).catch(() => {});
  }
};

run().catch((error) => {
  console.error(`Socket.IO support smoke: FAILED — ${error.message}`);
  process.exitCode = 1;
});
