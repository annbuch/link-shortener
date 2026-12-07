'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { parseUserAgent } = require('../utils/userAgent');
const { previousPeriod, buildDailySeries } = require('../utils/period');
const { validateAlias, generateShortCode } = require('../utils/shortCode');
const {
  signResetToken,
  verifyResetToken,
  hashToken,
  passwordFingerprint
} = require('../utils/tokenService');

test('user agent detects desktop, mobile and bots', () => {
  const desktop = parseUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36');
  assert.equal(desktop.device, 'desktop');
  assert.equal(desktop.isBot, false);

  const mobile = parseUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1');
  assert.equal(mobile.device, 'mobile');

  const bot = parseUserAgent('Googlebot/2.1 (+http://www.google.com/bot.html)');
  assert.equal(bot.device, 'bot');
  assert.equal(bot.isBot, true);
  assert.equal(bot.isSuspicious, true);
});

test('previous period keeps the same duration', () => {
  const from = Date.parse('2026-01-10T00:00:00.000Z');
  const to = Date.parse('2026-01-20T00:00:00.000Z');
  const previous = previousPeriod(from, to);
  assert.equal(previous.to, from - 1);
  assert.equal(previous.to - previous.from, to - from);
  assert.equal(previousPeriod(null, to), null);
});

test('daily series fills empty days', () => {
  const rows = [{ date: '2026-01-02', count: 3 }];
  const from = Date.parse('2026-01-01T00:00:00.000Z');
  const to = Date.parse('2026-01-04T00:00:00.000Z');
  const series = buildDailySeries(rows, from, to);
  assert.deepEqual(series.map((item) => item.count), [0, 3, 0, 0]);
});

test('alias validation rejects reserved and malformed values', () => {
  assert.equal(validateAlias('summer-2026'), 'summer-2026');
  assert.throws(() => validateAlias('admin'), (error) => error.code === 'ALIAS_RESERVED');
  assert.throws(() => validateAlias('a b'), (error) => error.code === 'INVALID_ALIAS');
});

test('short code has expected length and alphabet', () => {
  const code = generateShortCode(9);
  assert.equal(code.length, 9);
  assert.match(code, /^[a-zA-Z0-9]+$/);
});

test('reset token contains user, purpose and password fingerprint', () => {
  const user = { id: 42, passwordHash: 'hash-value' };
  const token = signResetToken(user);
  const decoded = verifyResetToken(token);
  assert.equal(decoded.id, 42);
  assert.equal(decoded.purpose, 'password-reset');
  assert.equal(decoded.pwd, passwordFingerprint(user.passwordHash));
  assert.equal(hashToken(token).length, 64);
  assert.throws(() => verifyResetToken(`${token}broken`));
});
