'use strict';

/**
 * Recreates demo analytics data for the user 123456@gmail.com (Аня).
 * The script is idempotent: links/groups with the [Демо] prefix and the
 * anya-demo-* short codes are removed before new data is inserted.
 */

const crypto = require('crypto');
const { Op } = require('sequelize');
const {
  sequelize,
  User,
  Group,
  Link,
  Click,
  LinkHistory
} = require('../models');
const { countryName } = require('../utils/geo');

sequelize.options.logging = false;

const EMAIL = '123456@gmail.com';
const DEMO_PREFIX = '[Демо]';
const SHORT_PREFIX = 'anya-demo-';
const DAY = 24 * 60 * 60 * 1000;

const createRandom = (initialSeed) => {
  let seed = initialSeed >>> 0;
  return () => {
    seed += 0x6d2b79f5;
    let value = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    value ^= value + Math.imul(value ^ (value >>> 7), 61 | value);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
};

const random = createRandom(20261207);
const pick = (items) => items[Math.floor(random() * items.length)];
const randomInt = (min, max) => min + Math.floor(random() * (max - min + 1));

const GROUPS = [
  {
    key: 'autumn',
    name: '[Демо] Осенняя кампания',
    description: 'Демонстрационная группа: распродажа и лендинг курса.',
    color: '#8b5cf6'
  },
  {
    key: 'social',
    name: '[Демо] Социальные сети',
    description: 'Демонстрационная группа: Telegram и Instagram.',
    color: '#ec4899'
  },
  {
    key: 'partners',
    name: '[Демо] Партнёры',
    description: 'Демонстрационная группа: вебинар и промокод партнёра.',
    color: '#38bdf8'
  }
];

const LINKS = [
  {
    key: 'sale',
    group: 'autumn',
    title: '[Демо] Осенняя распродажа',
    url: 'https://example.com/autumn-sale',
    tags: ['demo', 'sale', 'autumn'],
    favorite: true
  },
  {
    key: 'course',
    group: 'autumn',
    title: '[Демо] Лендинг курса',
    url: 'https://example.com/course/analytics',
    tags: ['demo', 'course'],
    favorite: false
  },
  {
    key: 'telegram',
    group: 'social',
    title: '[Демо] Пост в Telegram',
    url: 'https://example.com/social/telegram',
    tags: ['demo', 'telegram'],
    favorite: true
  },
  {
    key: 'instagram',
    group: 'social',
    title: '[Демо] Реклама Instagram',
    url: 'https://example.com/social/instagram',
    tags: ['demo', 'instagram'],
    favorite: false
  },
  {
    key: 'webinar',
    group: 'partners',
    title: '[Демо] Партнёрский вебинар',
    url: 'https://example.com/partners/webinar',
    tags: ['demo', 'webinar'],
    favorite: false
  },
  {
    key: 'promo',
    group: 'partners',
    title: '[Демо] Промокод партнёра',
    url: 'https://example.com/partners/promo',
    tags: ['demo', 'promo'],
    favorite: false
  }
];

const CLICK_BUCKETS = [
  { minDays: 0, maxDays: 0, count: 3, today: true },
  { minDays: 1, maxDays: 7, count: 8 },
  { minDays: 8, maxDays: 14, count: 4 },
  { minDays: 15, maxDays: 30, count: 10 },
  { minDays: 31, maxDays: 60, count: 9 },
  { minDays: 61, maxDays: 90, count: 8 },
  { minDays: 91, maxDays: 140, count: 8 }
];

const LOCATIONS = [
  { country: 'BY', region: 'Minsk', city: 'Minsk', timezone: 'Europe/Minsk' },
  { country: 'RU', region: 'Moscow', city: 'Moscow', timezone: 'Europe/Moscow' },
  { country: 'RU', region: 'Saint Petersburg', city: 'Saint Petersburg', timezone: 'Europe/Moscow' },
  { country: 'KZ', region: 'Almaty', city: 'Almaty', timezone: 'Asia/Almaty' },
  { country: 'PL', region: 'Mazovia', city: 'Warsaw', timezone: 'Europe/Warsaw' },
  { country: 'DE', region: 'Berlin', city: 'Berlin', timezone: 'Europe/Berlin' },
  { country: 'US', region: 'New York', city: 'New York', timezone: 'America/New_York' },
  { country: 'GE', region: 'Tbilisi', city: 'Tbilisi', timezone: 'Asia/Tbilisi' },
  { country: 'UA', region: 'Kyiv', city: 'Kyiv', timezone: 'Europe/Kyiv' },
  { country: 'TR', region: 'Istanbul', city: 'Istanbul', timezone: 'Europe/Istanbul' }
];

const NORMAL_PROFILES = [
  {
    device: 'desktop',
    browser: 'Chrome',
    os: 'Windows',
    ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
  },
  {
    device: 'desktop',
    browser: 'Firefox',
    os: 'Linux',
    ua: 'Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0'
  },
  {
    device: 'desktop',
    browser: 'Safari',
    os: 'macOS',
    ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15'
  },
  {
    device: 'desktop',
    browser: 'Edge',
    os: 'Windows',
    ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0'
  },
  {
    device: 'mobile',
    browser: 'Safari',
    os: 'iOS',
    ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'
  },
  {
    device: 'mobile',
    browser: 'Chrome',
    os: 'Android',
    ua: 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'
  },
  {
    device: 'mobile',
    browser: 'Chrome',
    os: 'Android',
    ua: 'Mozilla/5.0 (Linux; Android 14; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36'
  },
  {
    device: 'tablet',
    browser: 'Safari',
    os: 'iPadOS',
    ua: 'Mozilla/5.0 (iPad; CPU OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'
  },
  {
    device: 'tablet',
    browser: 'Chrome',
    os: 'Android',
    ua: 'Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
  },
  {
    device: 'tv',
    browser: 'Samsung Internet',
    os: 'Tizen',
    ua: 'Mozilla/5.0 (SMART-TV; Linux; Tizen 6.0) AppleWebKit/537.36 (KHTML, like Gecko) 76.0.3809.146/6.0 TV Safari/537.36'
  }
];

const BOT_PROFILES = [
  {
    device: 'bot',
    browser: 'Googlebot',
    os: 'Unknown',
    ua: 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'
  },
  {
    device: 'bot',
    browser: 'Bingbot',
    os: 'Unknown',
    ua: 'Mozilla/5.0 (compatible; Bingbot/2.0; +http://www.bing.com/bingbot.htm)'
  },
  {
    device: 'bot',
    browser: 'YandexBot',
    os: 'Unknown',
    ua: 'Mozilla/5.0 (compatible; YandexBot/3.0; +http://yandex.com/bots)'
  },
  {
    device: 'bot',
    browser: 'TelegramBot',
    os: 'Unknown',
    ua: 'TelegramBot (like TwitterBot)'
  },
  {
    device: 'bot',
    browser: 'facebookexternalhit',
    os: 'Unknown',
    ua: 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)'
  }
];

const SUSPICIOUS_PROFILES = [
  { device: 'desktop', browser: 'curl', os: 'Unknown', ua: 'curl/8.5.0' },
  { device: 'desktop', browser: 'PostmanRuntime', os: 'Unknown', ua: 'PostmanRuntime/7.36.0' },
  { device: 'desktop', browser: 'python-requests', os: 'Unknown', ua: 'python-requests/2.31.0' },
  { device: 'desktop', browser: 'Wget', os: 'Unknown', ua: 'Wget/1.21.4' },
  { device: 'desktop', browser: 'axios', os: 'Unknown', ua: 'axios/1.6.0' }
];

const REFERRERS = [
  null,
  null,
  'https://t.me/clickme_demo',
  'https://www.instagram.com/clickme',
  'https://www.google.com/search?q=clickme',
  'https://www.youtube.com/watch?v=demo',
  'https://partner.example.com/blog/clickme',
  'https://vk.com/clickme'
];

const visitorHash = (linkKey, visitor) => crypto
  .createHash('sha256')
  .update(`${linkKey}|demo-visitor-${visitor}`)
  .digest('hex');

const buildLocation = (location) => {
  if (!location) {
    return {
      country: null,
      countryName: null,
      region: null,
      city: null,
      timezone: null,
      private: true
    };
  }
  return {
    country: location.country,
    countryName: countryName(location.country),
    region: location.region,
    city: location.city,
    timezone: location.timezone,
    private: false
  };
};

const bucketTimestamp = (bucket, now) => {
  if (bucket.today) {
    const start = new Date(now);
    start.setUTCHours(0, 0, 0, 0);
    const span = Math.max(1000, now - start.getTime());
    return start.getTime() + Math.floor(random() * span);
  }
  const ageDays = bucket.minDays + random() * (bucket.maxDays - bucket.minDays);
  return Math.floor(now - ageDays * DAY);
};

const cleanDemoData = async (userId, transaction) => {
  const groups = await Group.findAll({
    where: { userId, name: { [Op.like]: `${DEMO_PREFIX}%` } },
    attributes: ['id'],
    transaction
  });
  const groupIds = groups.map((group) => group.id);
  const links = await Link.findAll({
    where: {
      userId,
      [Op.or]: [
        { title: { [Op.like]: `${DEMO_PREFIX}%` } },
        { shortCode: { [Op.like]: `${SHORT_PREFIX}%` } },
        ...(groupIds.length ? [{ groupId: { [Op.in]: groupIds } }] : [])
      ]
    },
    attributes: ['id'],
    transaction
  });
  const linkIds = links.map((link) => link.id);

  if (linkIds.length) {
    await Click.destroy({ where: { linkId: { [Op.in]: linkIds } }, transaction });
    await LinkHistory.destroy({ where: { linkId: { [Op.in]: linkIds } }, transaction });
    await Link.destroy({ where: { id: { [Op.in]: linkIds } }, transaction });
  }
  if (groupIds.length) {
    await Group.destroy({ where: { id: { [Op.in]: groupIds } }, transaction });
  }

  return { links: linkIds.length, groups: groupIds.length };
};

const seed = async () => {
  const user = await User.findOne({ where: { email: EMAIL } });
  if (!user) {
    throw new Error(`Пользователь ${EMAIL} не найден`);
  }

  const now = Date.now();
  let result;

  await sequelize.transaction(async (transaction) => {
    const removed = await cleanDemoData(user.id, transaction);

    const groupRecords = {};
    for (const group of GROUPS) {
      groupRecords[group.key] = await Group.create({
        userId: user.id,
        name: group.name,
        description: group.description,
        color: group.color
      }, { transaction });
    }

    const clickRows = [];
    const createdLinks = [];
    const linkSummaries = [];
    let globalClickIndex = 0;

    for (const link of LINKS) {
      const rows = [];
      for (const bucket of CLICK_BUCKETS) {
        for (let index = 0; index < bucket.count; index += 1) {
          const timestamp = bucketTimestamp(bucket, now);
          const kind = globalClickIndex % 8 === 0
            ? 'bot'
            : globalClickIndex % 13 === 0
              ? 'suspicious'
              : 'normal';
          const profile = kind === 'bot'
            ? pick(BOT_PROFILES)
            : kind === 'suspicious'
              ? pick(SUSPICIOUS_PROFILES)
              : pick(NORMAL_PROFILES);
          const location = kind === 'bot'
            ? (random() < 0.3 ? null : pick(LOCATIONS))
            : random() < 0.12
              ? null
              : pick(LOCATIONS);
          const referer = kind === 'normal'
            ? pick(REFERRERS)
            : kind === 'bot'
              ? (random() < 0.5 ? 'https://www.google.com/' : null)
              : (random() < 0.5 ? 'https://partner.example.com/blog/clickme' : null);
          const visitor = kind === 'normal'
            ? randomInt(0, 17)
            : randomInt(100, 130);

          rows.push({
            linkId: null,
            ip: `203.0.113.${randomInt(1, 240)}`,
            userAgent: profile.ua,
            referer,
            location: buildLocation(location),
            device: profile.device,
            browser: profile.browser,
            os: profile.os,
            visitorHash: visitorHash(link.key, visitor),
            isBot: kind === 'bot',
            isSuspicious: kind === 'bot' || kind === 'suspicious',
            timestamp,
            createdAt: new Date(timestamp),
            updatedAt: new Date(timestamp)
          });
          globalClickIndex += 1;
        }
      }

      const created = await Link.create({
        userId: user.id,
        groupId: groupRecords[link.group].id,
        title: link.title,
        originalUrl: link.url,
        shortCode: `${SHORT_PREFIX}${link.key}`,
        alias: null,
        tags: link.tags,
        clicks: 0,
        maxClicks: null,
        isActive: true,
        isFavorite: link.favorite,
        expiresAt: null,
        createdAt: new Date(now - 150 * DAY),
        updatedAt: new Date(now - 150 * DAY)
      }, { transaction });

      for (const row of rows) {
        row.linkId = created.id;
      }
      clickRows.push(...rows);
      createdLinks.push({
        id: created.id,
        title: link.title,
        url: link.url
      });

      const lastAccessedAt = Math.max(...rows.map((row) => row.timestamp));
      await created.update({
        clicks: rows.length,
        lastAccessedAt
      }, { transaction, silent: true });

      linkSummaries.push({
        title: link.title,
        clicks: rows.length,
        bots: rows.filter((row) => row.isBot).length,
        suspicious: rows.filter((row) => row.isSuspicious).length
      });
    }

    await Click.bulkCreate(clickRows, { transaction });
    const historyDate = new Date(now - 150 * DAY);
    await LinkHistory.bulkCreate(createdLinks.map((link) => ({
      linkId: link.id,
      userId: user.id,
      action: 'create',
      changes: { title: link.title, originalUrl: link.url },
      createdAt: historyDate,
      updatedAt: historyDate
    })), { transaction });

    result = {
      removed,
      user: { id: user.id, name: user.name, email: user.email },
      groups: GROUPS.length,
      links: linkSummaries,
      clicks: clickRows.length,
      bots: clickRows.filter((row) => row.isBot).length,
      suspicious: clickRows.filter((row) => row.isSuspicious).length
    };
  });

  console.log(JSON.stringify(result, null, 2));
  await sequelize.close();
};

seed().catch(async (error) => {
  console.error(error);
  await sequelize.close().catch(() => {});
  process.exit(1);
});
