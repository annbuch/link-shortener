'use strict';

require('dotenv').config();
const assert = require('node:assert/strict');
const http = require('node:http');
const { io } = require('socket.io-client');
const { signAccessToken } = require('../utils/tokenService');

const URL = process.env.SOCKET_URL || 'http://localhost:3000';

const TOKEN = process.env.TOKEN || signAccessToken({ id: 1, email: 'alice@example.com', role: 'admin' });
const SHORT_CODE = process.env.SHORT_CODE || 'goog12';

const emitAck = (socket, event, payload) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`ack timeout: ${event}`)), 3000);
    socket.emit(event, payload, (ack) => {
      clearTimeout(timer);
      resolve(ack);
    });
  });

const waitEvent = (socket, event, predicate = () => true) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, handler);
      reject(new Error(`event timeout: ${event}`));
    }, 3000);
    const handler = (data) => {
      if (!predicate(data)) return;
      clearTimeout(timer);
      socket.off(event, handler);
      resolve(data);
    };
    socket.on(event, handler);
  });

const connect = (auth) =>
  new Promise((resolve, reject) => {
    const socket = io(URL, {
      auth,
      transports: ['websocket'],
      reconnection: false,
      timeout: 3000,
    });
    socket.once('connect', () => resolve(socket));
    socket.once('connect_error', reject);
  });

const fetchRedirect = () =>
  new Promise((resolve, reject) => {
    http
      .get(`${URL}/${SHORT_CODE}`, (res) => {
        res.resume();
        res.on('end', () => resolve(res.statusCode));
      })
      .on('error', reject);
  });

async function main() {
  let checks = 0;
  const ok = (label) => {
    checks += 1;
    console.log(`OK ${checks}: ${label}`);
  };

  const alice = await connect({ name: 'Alice', ...(TOKEN ? { token: TOKEN } : {}) });
  const bob = await connect({ name: 'Bob' });
  ok('подключение двух клиентов');

  try {
    const noRoom = await emitAck(alice, 'message:send', { room: 'general', text: 'до входа' });
    assert.equal(noRoom.ok, false);
    ok('отклонение сообщения без входа в комнату');

    const presence = waitEvent(alice, 'presence:update', (p) => p.total >= 2);
    const joinedA = await emitAck(alice, 'room:join', { room: 'general' });
    assert.equal(joinedA.ok, true);
    await emitAck(bob, 'room:join', { room: 'general' });
    const presenceData = await presence;
    assert.equal(presenceData.total, 2);
    assert.ok(presenceData.users.some((user) => user.userId === 1 && !user.guest));
    assert.ok(presenceData.users.some((user) => user.guest));
    ok('join general + presence (JWT и гость)');

    const incoming = waitEvent(bob, 'message:new', (m) => m.text === 'privet');
    const sent = await emitAck(alice, 'message:send', { room: 'general', text: 'privet' });
    assert.equal(sent.ok, true);
    assert.equal((await incoming).id, sent.message.id);
    ok('сообщение по комнате + ack');

    const typingPromise = waitEvent(alice, 'typing:update', (t) => t.name === 'Bob' && t.isTyping);
    await emitAck(bob, 'typing', { room: 'general', isTyping: true });
    assert.equal((await typingPromise).isTyping, true);
    ok('typing без отправки сообщения');

    const privatePromise = waitEvent(bob, 'private:message', (m) => m.text === 'psst');
    const privateAck = await emitAck(alice, 'private:send', { to: bob.id, text: 'psst' });
    assert.equal(privateAck.ok, true);
    assert.equal((await privatePromise).to, bob.id);
    ok('приватное сообщение по socket.id');

    const badRoom = await emitAck(alice, 'room:join', { room: 'hack' });
    assert.equal(badRoom.ok, false);
    ok('отклонение некорректной комнаты');

    const clickPromise = waitEvent(alice, 'analytics:click', (e) => e.shortCode === SHORT_CODE);
    const status = await fetchRedirect();
    assert.equal(status, 302);
    const click = await clickPromise;
    assert.equal(click.type, 'click');
    ok('живое уведомление о клике из редиректа');

    const left = waitEvent(alice, 'presence:update', (p) => p.total === 1);
    bob.close();
    assert.equal((await left).total, 1);
    ok('disconnect + presence');
  } finally {
    alice.close();
    bob.close();
  }

  console.log(`RESULT: ${checks} OK / 0 FAIL`);
}

main().catch((err) => {
  console.error(`FAIL: ${err.message}`);
  process.exitCode = 1;
});
