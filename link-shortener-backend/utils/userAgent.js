'use strict';

const { UAParser } = require('ua-parser-js');

const BOT_PATTERN = /bot|crawler|spider|slurp|bingpreview|facebookexternalhit|telegrambot|whatsapp|discordbot|headless|lighthouse|pagespeed/i;
const TOOL_PATTERN = /curl|wget|python-requests|python-urllib|axios|node-fetch|go-http-client|java\/|okhttp|postman|insomnia|phantomjs|selenium|puppeteer|playwright/i;

const parseUserAgent = (rawUserAgent) => {
  const raw = String(rawUserAgent || '').trim();
  const parser = new UAParser(raw);
  const result = parser.getResult();
  const deviceType = result.device.type;
  const isBot = BOT_PATTERN.test(raw);
  const isSuspicious = isBot || raw.length < 12 || TOOL_PATTERN.test(raw);
  const device = isBot
    ? 'bot'
    : deviceType === 'mobile'
      ? 'mobile'
      : deviceType === 'tablet'
        ? 'tablet'
        : deviceType === 'smarttv'
          ? 'tv'
          : 'desktop';

  return {
    device,
    isBot,
    isSuspicious,
    browser: result.browser.name || 'Неизвестный браузер',
    browserVersion: result.browser.version || null,
    os: result.os.name || 'Неизвестная ОС',
    osVersion: result.os.version || null
  };
};

module.exports = { parseUserAgent, BOT_PATTERN, TOOL_PATTERN };
