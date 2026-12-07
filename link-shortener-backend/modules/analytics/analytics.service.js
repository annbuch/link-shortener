'use strict';

const { Op, Sequelize } = require('sequelize');
const { Link, Click, User, sequelize } = require('../../models');
const { ApiError } = require('../../utils/errors');
const { parsePeriod, buildDailySeries, previousPeriod } = require('../../utils/period');
const { parsePagination } = require('../../utils/pagination');
const { serializeLink, serializeClick } = require('../../utils/serializers');
const { countryName } = require('../../utils/geo');

const maskIp = (ip) => {
  if (!ip) return null;
  if (ip.includes(':')) return `${ip.slice(0, Math.max(0, ip.lastIndexOf(':')))}:****`;
  const parts = ip.split('.');
  if (parts.length === 4) return `${parts[0]}.${parts[1]}.${parts[2]}.***`;
  return null;
};

const getPeriodParams = (query) => {
  const { from, to, period } = parsePeriod(query);
  return { from, to, period };
};

const getClickFilters = (query) => ({
  excludeBots: query.excludeBots === 'true',
  onlySuspicious: query.onlySuspicious === 'true'
});

const DEVICE_LABELS = {
  desktop: 'Компьютер',
  mobile: 'Смартфон',
  tablet: 'Планшет',
  tv: 'Телевизор',
  bot: 'Бот'
};

const linkIdsForUser = async (userId) => {
  const links = await Link.findAll({
    where: { userId, deletedAt: null },
    attributes: ['id']
  });
  return links.map((link) => link.id);
};

const buildClickSql = (linkIds, from, to, filters = {}) => {
  const conditions = ['link_id IN (:linkIds)'];
  const replacements = { linkIds, ...(from ? { from } : {}), to };
  if (from) conditions.push('timestamp >= :from');
  conditions.push('timestamp <= :to');
  if (filters.excludeBots) conditions.push('is_bot = false');
  if (filters.onlySuspicious) conditions.push('is_suspicious = true');
  return { where: conditions.join(' AND '), replacements };
};

// Main metrics (clicks/visitors) honor the bot/suspicious filters, while the
// detected bots/suspicious counters stay visible for the same period.
const buildMainFilterExpr = (filters = {}) => {
  const conditions = [];
  if (filters.excludeBots) conditions.push('is_bot = false');
  if (filters.onlySuspicious) conditions.push('is_suspicious = true');
  return conditions.length ? conditions.join(' AND ') : 'TRUE';
};

const runDaily = async (query, linkIds, from, to, filters = {}) => {
  const { where, replacements } = buildClickSql(linkIds, from, to, filters);
  if (!linkIds.length) return [];
  const rows = await query(
    `SELECT to_char(to_timestamp(timestamp / 1000.0) AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS date,
            COUNT(*)::int AS count
       FROM clicks
      WHERE ${where}
      GROUP BY 1
      ORDER BY 1`,
    { replacements, type: Sequelize.QueryTypes.SELECT }
  );
  return buildDailySeries(rows, from, to);
};

const runCount = async (query, linkIds, from, to, filters = {}) => {
  if (!linkIds.length) {
    return { clicks: 0, visitors: 0, bots: 0, suspicious: 0 };
  }
  const { where, replacements } = buildClickSql(linkIds, from, to);
  const mainFilter = buildMainFilterExpr(filters);
  const rows = await query(
    `SELECT COUNT(*) FILTER (WHERE ${mainFilter})::int AS clicks,
            COUNT(DISTINCT visitor_hash) FILTER (WHERE ${mainFilter})::int AS visitors,
            COUNT(*) FILTER (WHERE is_bot)::int AS bots,
            COUNT(*) FILTER (WHERE is_suspicious)::int AS suspicious
       FROM clicks
      WHERE ${where}`,
    { replacements, type: Sequelize.QueryTypes.SELECT }
  );
  return rows[0] || { clicks: 0, visitors: 0, bots: 0, suspicious: 0 };
};

const runGrouped = async (query, linkIds, from, to, column, filters = {}) => {
  if (!linkIds.length) return [];
  const { where, replacements } = buildClickSql(linkIds, from, to, filters);
  return query(
    `SELECT ${column} AS value, COUNT(*)::int AS count
       FROM clicks
      WHERE ${where}
      GROUP BY 1
      ORDER BY count DESC`,
    { replacements, type: Sequelize.QueryTypes.SELECT }
  );
};

const runTopLinks = async (query, linkIds, from, to, limit = 5, filters = {}) => {
  if (!linkIds.length) return [];
  const { where, replacements } = buildClickSql(linkIds, from, to, filters);
  return query(
    `SELECT link_id AS "linkId", COUNT(*)::int AS clicks
       FROM clicks
      WHERE ${where}
      GROUP BY 1
      ORDER BY clicks DESC
      LIMIT :limit`,
    { replacements: { ...replacements, limit }, type: Sequelize.QueryTypes.SELECT }
  );
};

const normalizeReferrer = (value) => {
  if (!value || value === 'direct') return 'Прямые переходы';
  try {
    return new URL(value).hostname.replace(/^www\./, '');
  } catch (error) {
    return String(value).slice(0, 120);
  }
};

const mapCategories = (rows, options = {}) => rows.map((row) => {
  const raw = row.value;
  let label = options.emptyLabel || 'Не определено';
  if (raw !== null && raw !== undefined && raw !== '') {
    if (options.device) label = DEVICE_LABELS[raw] || String(raw);
    else label = options.country ? (countryName(raw) || raw) : String(raw);
  }
  return {
    value: raw,
    label,
    count: Number(row.count)
  };
});

const normalizeCountries = (rows) => rows.map((row) => ({
  code: row.value || null,
  label: row.value ? (countryName(row.value) || row.value) : 'Не определено',
  count: Number(row.count)
}));

const normalizeCities = (rows) => rows.map((row) => ({
  city: row.value || null,
  label: row.value || 'Не определено',
  count: Number(row.count)
}));

const getOverview = async (user, query, req) => {
  const { from, to, period } = getPeriodParams(query);
  const filters = getClickFilters(query);
  const comparisonPeriod = query.compare === 'previous' ? previousPeriod(from, to) : null;
  const links = await Link.findAll({
    where: { userId: user.id, deletedAt: null },
    attributes: ['id', 'title', 'alias', 'shortCode', 'clicks', 'isActive', 'isFavorite', 'expiresAt', 'maxClicks']
  });
  const linkIds = links.map((link) => link.id);
  const now = Date.now();
  const activeLinks = links.filter((link) => link.isActive
    && (!link.expiresAt || Number(link.expiresAt) > now)
    && (link.maxClicks === null || link.clicks < link.maxClicks)).length;
  const totalClicks = links.reduce((sum, link) => sum + (Number(link.clicks) || 0), 0);
  const queryRunner = sequelize.query.bind(sequelize);
  const comparisonStatsPromise = comparisonPeriod
    ? runCount(queryRunner, linkIds, comparisonPeriod.from, comparisonPeriod.to, filters)
    : Promise.resolve(null);
  const comparisonDailyPromise = comparisonPeriod
    ? runDaily(queryRunner, linkIds, comparisonPeriod.from, comparisonPeriod.to, filters)
    : Promise.resolve([]);

  const [periodStats, daily, topLinks, devices, countries, comparisonStats, comparisonDaily] = await Promise.all([
    runCount(queryRunner, linkIds, from, to, filters),
    runDaily(queryRunner, linkIds, from, to, filters),
    runTopLinks(queryRunner, linkIds, from, to, 5, filters),
    runGrouped(queryRunner, linkIds, from, to, 'device', filters),
    runGrouped(queryRunner, linkIds, from, to, "location->>'country'", filters),
    comparisonStatsPromise,
    comparisonDailyPromise
  ]);

  const linkMap = new Map(links.map((link) => [link.id, link]));
  return {
    period: { from, to, key: period },
    filters,
    totals: {
      links: links.length,
      activeLinks,
      totalClicks,
      averageClicks: links.length ? Math.round(totalClicks / links.length) : 0,
      clicksInPeriod: Number(periodStats.clicks) || 0,
      uniqueVisitors: Number(periodStats.visitors) || 0,
      bots: Number(periodStats.bots) || 0,
      suspicious: Number(periodStats.suspicious) || 0
    },
    daily,
    devices: mapCategories(devices, { device: true }),
    countries: normalizeCountries(countries),
    topLinks: topLinks.map((row) => {
      const link = linkMap.get(row.linkId);
      return link ? {
        ...serializeLink(link, { req }),
        clicksInPeriod: Number(row.clicks)
      } : null;
    }).filter(Boolean),
    comparison: comparisonPeriod ? {
      period: comparisonPeriod,
      totals: {
        clicksInPeriod: Number(comparisonStats.clicks) || 0,
        uniqueVisitors: Number(comparisonStats.visitors) || 0,
        bots: Number(comparisonStats.bots) || 0,
        suspicious: Number(comparisonStats.suspicious) || 0
      },
      daily: comparisonDaily
    } : null
  };
};

const findOwnedLink = async (user, id) => {
  const where = { id: Number(id), deletedAt: null };
  if (user.role !== 'admin') where.userId = user.id;
  const link = await Link.findOne({
    where,
    include: [{ model: User, as: 'user', attributes: ['id', 'name', 'email'] }]
  });
  if (!link) throw ApiError.notFound('Ссылка не найдена', 'LINK_NOT_FOUND');
  return link;
};

const getLinkAnalytics = async (user, id, query, req) => {
  const link = await findOwnedLink(user, id);
  const { from, to, period } = getPeriodParams(query);
  const filters = getClickFilters(query);
  const comparisonPeriod = query.compare === 'previous' ? previousPeriod(from, to) : null;
  const linkIds = [link.id];
  const queryRunner = sequelize.query.bind(sequelize);
  const comparisonStatsPromise = comparisonPeriod
    ? runCount(queryRunner, linkIds, comparisonPeriod.from, comparisonPeriod.to, filters)
    : Promise.resolve(null);
  const comparisonDailyPromise = comparisonPeriod
    ? runDaily(queryRunner, linkIds, comparisonPeriod.from, comparisonPeriod.to, filters)
    : Promise.resolve([]);

  const [periodStats, daily, countries, cities, devices, browsers, os, referrers, comparisonStats, comparisonDaily] = await Promise.all([
    runCount(queryRunner, linkIds, from, to, filters),
    runDaily(queryRunner, linkIds, from, to, filters),
    runGrouped(queryRunner, linkIds, from, to, "location->>'country'", filters),
    runGrouped(queryRunner, linkIds, from, to, "location->>'city'", filters),
    runGrouped(queryRunner, linkIds, from, to, 'device', filters),
    runGrouped(queryRunner, linkIds, from, to, 'browser', filters),
    runGrouped(queryRunner, linkIds, from, to, 'os', filters),
    runGrouped(queryRunner, linkIds, from, to, 'referer', filters),
    comparisonStatsPromise,
    comparisonDailyPromise
  ]);

  const referrerMap = new Map();
  for (const row of referrers) {
    const label = normalizeReferrer(row.value);
    const current = referrerMap.get(label) || 0;
    referrerMap.set(label, current + Number(row.count));
  }
  const referrerList = Array.from(referrerMap.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  const clickWhere = {
    linkId: link.id,
    ...(from ? { timestamp: { [Op.gte]: from, [Op.lte]: to } } : { timestamp: { [Op.lte]: to } }),
    ...(filters.excludeBots ? { isBot: false } : {}),
    ...(filters.onlySuspicious ? { isSuspicious: true } : {})
  };

  const recentClicks = await Click.findAll({
    where: clickWhere,
    order: [['timestamp', 'DESC']],
    limit: 15
  });

  const lastClick = await Click.findOne({
    where: clickWhere,
    order: [['timestamp', 'DESC']],
    attributes: ['timestamp']
  });

  return {
    link: serializeLink(link, { req, includeOwner: true }),
    period: { from, to, key: period },
    filters,
    summary: {
      totalClicks: Number(link.clicks) || 0,
      clicksInPeriod: Number(periodStats.clicks) || 0,
      uniqueVisitors: Number(periodStats.visitors) || 0,
      bots: Number(periodStats.bots) || 0,
      suspicious: Number(periodStats.suspicious) || 0,
      lastClickAt: lastClick ? Number(lastClick.timestamp) : null
    },
    daily,
    countries: normalizeCountries(countries),
    cities: normalizeCities(cities),
    devices: mapCategories(devices, { device: true }),
    browsers: mapCategories(browsers),
    os: mapCategories(os),
    referrers: referrerList,
    recentClicks: recentClicks.map((click) => ({
      ...serializeClick(click),
      ip: maskIp(click.ip)
    })),
    comparison: comparisonPeriod ? {
      period: comparisonPeriod,
      totals: {
        clicksInPeriod: Number(comparisonStats.clicks) || 0,
        uniqueVisitors: Number(comparisonStats.visitors) || 0,
        bots: Number(comparisonStats.bots) || 0,
        suspicious: Number(comparisonStats.suspicious) || 0
      },
      daily: comparisonDaily
    } : null
  };
};

const getLinkClicks = async (user, id, query) => {
  const link = await findOwnedLink(user, id);
  const { from, to } = getPeriodParams(query);
  const filters = getClickFilters(query);
  const { page, limit, offset } = parsePagination(query, 20);
  const where = {
    linkId: link.id,
    ...(from ? { timestamp: { [Op.gte]: from, [Op.lte]: to } } : { timestamp: { [Op.lte]: to } }),
    ...(filters.excludeBots ? { isBot: false } : {}),
    ...(filters.onlySuspicious ? { isSuspicious: true } : {})
  };
  const { rows, count } = await Click.findAndCountAll({
    where,
    order: [['timestamp', 'DESC']],
    limit,
    offset
  });
  return {
    items: rows.map((click) => ({ ...serializeClick(click), ip: maskIp(click.ip) })),
    total: count,
    page,
    limit,
    totalPages: Math.ceil(count / limit)
  };
};

const escapeCsv = (value) => {
  const text = value === null || value === undefined ? '' : String(value);
  return `"${text.replace(/"/g, '""')}"`;
};

const buildCsv = (rows) => `\uFEFF${rows.map((row) => row.map(escapeCsv).join(';')).join('\r\n')}`;

const exportLinkCsv = async (user, id, query) => {
  const link = await findOwnedLink(user, id);
  const { from, to } = getPeriodParams(query);
  const filters = getClickFilters(query);
  const where = {
    linkId: link.id,
    ...(from ? { timestamp: { [Op.gte]: from, [Op.lte]: to } } : { timestamp: { [Op.lte]: to } }),
    ...(filters.excludeBots ? { isBot: false } : {}),
    ...(filters.onlySuspicious ? { isSuspicious: true } : {})
  };
  const clicks = await Click.findAll({ where, order: [['timestamp', 'DESC']] });
  const header = ['Дата', 'Страна', 'Город', 'Устройство', 'Браузер', 'ОС', 'Источник', 'IP', 'Бот', 'Подозрительный'];
  const rows = clicks.map((click) => {
    const location = click.location || {};
    return [
      new Date(Number(click.timestamp)).toISOString(),
      location.countryName || location.country || 'Не определено',
      location.city || 'Не определено',
      DEVICE_LABELS[click.device] || click.device || 'Не определено',
      click.browser || 'Не определено',
      click.os || 'Не определено',
      normalizeReferrer(click.referer),
      maskIp(click.ip),
      click.isBot ? 'да' : 'нет',
      click.isSuspicious ? 'да' : 'нет'
    ];
  });
  return {
    fileName: `clickme-${link.shortCode}-analytics.csv`,
    content: buildCsv([header, ...rows])
  };
};

const exportLinksCsv = async (user) => {
  const links = await Link.findAll({
    where: {
      ...(user.role === 'admin' ? {} : { userId: user.id }),
      deletedAt: null
    },
    order: [['createdAt', 'DESC']]
  });
  const header = ['Название', 'Короткая ссылка', 'Оригинальная ссылка', 'Клики', 'Статус', 'Создана'];
  const rows = links.map((link) => [
    link.title || link.alias || link.shortCode,
    link.shortCode,
    link.originalUrl,
    link.clicks,
    link.isActive ? 'активна' : 'выключена',
    new Date(link.createdAt).toISOString()
  ]);
  return {
    fileName: 'clickme-links.csv',
    content: buildCsv([header, ...rows])
  };
};

module.exports = {
  getOverview,
  getLinkAnalytics,
  getLinkClicks,
  exportLinkCsv,
  exportLinksCsv,
  maskIp
};
