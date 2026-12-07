'use strict';

const { Op, Sequelize } = require('sequelize');
const { User, Link, Group, SupportTicket, Click, sequelize } = require('../../models');
const { ApiError } = require('../../utils/errors');
const { serializeUser, serializeLink } = require('../../utils/serializers');
const { parsePagination } = require('../../utils/pagination');
const { hashPassword } = require('../auth/auth.service');
const supportMessages = require('../support/support.messages');
const { parsePeriod, buildDailySeries } = require('../../utils/period');
const { countryName } = require('../../utils/geo');

const getStats = async () => {
  const now = Date.now();
  const [users, activeUsers, blockedUsers, admins, links, clicks, ticketsOpen, ticketsPending] = await Promise.all([
    User.count(),
    User.count({ where: { status: 'active' } }),
    User.count({ where: { status: 'blocked' } }),
    User.count({ where: { role: 'admin' } }),
    Link.count({ where: { deletedAt: null } }),
    Click.count(),
    SupportTicket.count({ where: { status: 'open' } }),
    SupportTicket.count({ where: { status: 'pending' } })
  ]);

  const from = now - 29 * 24 * 60 * 60 * 1000;
  const registrations = await sequelize.query(
    `SELECT to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS date, COUNT(*)::int AS count
       FROM users
      WHERE created_at >= :from
      GROUP BY 1
      ORDER BY 1`,
    { replacements: { from: new Date(from) }, type: Sequelize.QueryTypes.SELECT }
  );
  const clicksDaily = await sequelize.query(
    `SELECT to_char(to_timestamp(timestamp / 1000.0) AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS date, COUNT(*)::int AS count
       FROM clicks
      WHERE timestamp >= :from
      GROUP BY 1
      ORDER BY 1`,
    { replacements: { from }, type: Sequelize.QueryTypes.SELECT }
  );

  return {
    users: { total: users, active: activeUsers, blocked: blockedUsers, admins },
    links,
    clicks,
    tickets: { open: ticketsOpen, pending: ticketsPending },
    registrations: buildDailySeries(registrations, from, now),
    clicksDaily: buildDailySeries(clicksDaily, from, now)
  };
};

const DEVICE_LABELS = {
  desktop: 'Компьютер',
  mobile: 'Смартфон',
  tablet: 'Планшет',
  tv: 'Телевизор',
  bot: 'Бот'
};

const normalizeReferrer = (value) => {
  if (!value || value === 'direct') return 'Прямые переходы';
  try {
    return new URL(value).hostname.replace(/^www\./, '');
  } catch (error) {
    return String(value).slice(0, 120);
  }
};

const monthAgo = (to) => to - 29 * 24 * 60 * 60 * 1000;

const getAnalytics = async (query = {}) => {
  const { from, to, period } = parsePeriod(query);
  const excludeBots = query.excludeBots === 'true';
  const onlySuspicious = query.onlySuspicious === 'true';
  const now = Date.now();
  const chartFrom = from || monthAgo(to);
  const baseConditions = ['l.deleted_at IS NULL', 'c.timestamp <= :to'];
  const replacements = { to };
  if (from) {
    baseConditions.push('c.timestamp >= :from');
    replacements.from = from;
  }
  const filterConditions = [];
  if (excludeBots) filterConditions.push('c.is_bot = false');
  if (onlySuspicious) filterConditions.push('c.is_suspicious = true');
  const baseWhere = baseConditions.join(' AND ');
  const filterExpr = filterConditions.length ? filterConditions.join(' AND ') : 'TRUE';
  const clickWhere = filterConditions.length
    ? `${baseWhere} AND ${filterConditions.join(' AND ')}`
    : baseWhere;
  const runner = (sql, extra = {}) => sequelize.query(sql, {
    replacements: { ...replacements, ...extra },
    type: Sequelize.QueryTypes.SELECT
  });

  const [
    clickTotalsRows,
    dailyRows,
    hourlyRows,
    deviceRows,
    countryRows,
    browserRows,
    osRows,
    refererRows,
    topLinkRows,
    links,
    userTotal,
    userActive,
    userBlocked,
    userAdmins,
    guestLinks,
    trashedLinks,
    ticketOpen,
    ticketPending,
    ticketResolved,
    ticketClosed,
    ticketTotal,
    ticketUnread
  ] = await Promise.all([
    runner(
      `SELECT COUNT(*) FILTER (WHERE ${filterExpr})::int AS clicks,
              COUNT(DISTINCT CASE WHEN ${filterExpr} THEN c.visitor_hash END)::int AS visitors,
              COUNT(*) FILTER (WHERE c.is_bot)::int AS bots,
              COUNT(*) FILTER (WHERE c.is_suspicious)::int AS suspicious
         FROM clicks c
         JOIN links l ON l.id = c.link_id
        WHERE ${baseWhere}`
    ),
    runner(
      `SELECT to_char(to_timestamp(c.timestamp / 1000.0) AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS date,
              COUNT(*) FILTER (WHERE ${filterExpr})::int AS count,
              COUNT(*) FILTER (WHERE c.is_bot)::int AS bots,
              COUNT(*) FILTER (WHERE c.is_suspicious)::int AS suspicious
         FROM clicks c
         JOIN links l ON l.id = c.link_id
        WHERE ${baseWhere}
        GROUP BY 1
        ORDER BY 1`
    ),
    runner(
      `SELECT EXTRACT(HOUR FROM to_timestamp(c.timestamp / 1000.0) AT TIME ZONE 'UTC')::int AS hour,
              COUNT(*)::int AS count
         FROM clicks c
         JOIN links l ON l.id = c.link_id
        WHERE ${clickWhere}
        GROUP BY 1
        ORDER BY 1`
    ),
    runner(
      `SELECT c.device AS value, COUNT(*)::int AS count
         FROM clicks c
         JOIN links l ON l.id = c.link_id
        WHERE ${clickWhere}
        GROUP BY 1
        ORDER BY count DESC`
    ),
    runner(
      `SELECT c.location->>'country' AS value, COUNT(*)::int AS count
         FROM clicks c
         JOIN links l ON l.id = c.link_id
        WHERE ${clickWhere}
        GROUP BY 1
        ORDER BY count DESC
        LIMIT 10`
    ),
    runner(
      `SELECT c.browser AS value, COUNT(*)::int AS count
         FROM clicks c
         JOIN links l ON l.id = c.link_id
        WHERE ${clickWhere}
        GROUP BY 1
        ORDER BY count DESC
        LIMIT 10`
    ),
    runner(
      `SELECT c.os AS value, COUNT(*)::int AS count
         FROM clicks c
         JOIN links l ON l.id = c.link_id
        WHERE ${clickWhere}
        GROUP BY 1
        ORDER BY count DESC
        LIMIT 10`
    ),
    runner(
      `SELECT c.referer AS value, COUNT(*)::int AS count
         FROM clicks c
         JOIN links l ON l.id = c.link_id
        WHERE ${clickWhere}
        GROUP BY 1
        ORDER BY count DESC
        LIMIT 25`
    ),
    runner(
      `SELECT c.link_id AS "linkId", COUNT(*)::int AS clicks
         FROM clicks c
         JOIN links l ON l.id = c.link_id
        WHERE ${clickWhere}
        GROUP BY 1
        ORDER BY clicks DESC
        LIMIT 8`
    ),
    Link.findAll({
      where: { deletedAt: null },
      attributes: ['id', 'isActive', 'expiresAt', 'maxClicks', 'clicks']
    }),
    User.count(),
    User.count({ where: { status: 'active' } }),
    User.count({ where: { status: 'blocked' } }),
    User.count({ where: { role: 'admin' } }),
    Link.count({ where: { deletedAt: null, userId: null } }),
    Link.count({ where: { deletedAt: { [Op.ne]: null } } }),
    SupportTicket.count({ where: { status: 'open' } }),
    SupportTicket.count({ where: { status: 'pending' } }),
    SupportTicket.count({ where: { status: 'resolved' } }),
    SupportTicket.count({ where: { status: 'closed' } }),
    SupportTicket.count(),
    SupportTicket.sum('adminUnreadCount')
  ]);

  const topLinkIds = topLinkRows.map((row) => row.linkId);
  const topLinkModels = topLinkIds.length
    ? await Link.findAll({
      where: { id: { [Op.in]: topLinkIds } },
      include: [{ model: User, as: 'user', attributes: ['id', 'name', 'email'] }]
    })
    : [];
  const topLinkMap = new Map(topLinkModels.map((link) => [link.id, link]));
  const topLinks = topLinkRows.map((row) => {
    const link = topLinkMap.get(row.linkId);
    return link ? {
      ...serializeLink(link, { includeOwner: true }),
      clicksInPeriod: Number(row.clicks) || 0
    } : null;
  }).filter(Boolean);

  const topUsers = await sequelize.query(
    `SELECT u.id,
            u.name,
            u.email,
            u.role,
            (SELECT COUNT(*)::int FROM links l WHERE l.user_id = u.id AND l.deleted_at IS NULL) AS links,
            (SELECT COALESCE(SUM(l.clicks), 0)::int FROM links l WHERE l.user_id = u.id AND l.deleted_at IS NULL) AS "totalClicks",
            (SELECT COUNT(*)::int
               FROM links l
               JOIN clicks c ON c.link_id = l.id
              WHERE l.user_id = u.id
                AND l.deleted_at IS NULL
                AND c.timestamp <= :to
                ${from ? 'AND c.timestamp >= :from' : ''}
                ${excludeBots ? 'AND c.is_bot = false' : ''}
                ${onlySuspicious ? 'AND c.is_suspicious = true' : ''}) AS "clicksInPeriod"
       FROM users u
      ORDER BY "clicksInPeriod" DESC, "totalClicks" DESC
      LIMIT 10`,
    { replacements, type: Sequelize.QueryTypes.SELECT }
  );

  const registrationRows = await sequelize.query(
    `SELECT to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS date, COUNT(*)::int AS count
       FROM users
      WHERE created_at >= :chartFrom AND created_at <= :chartTo
      GROUP BY 1
      ORDER BY 1`,
    {
      replacements: { chartFrom: new Date(chartFrom), chartTo: new Date(to) },
      type: Sequelize.QueryTypes.SELECT
    }
  );

  const ticketRows = await sequelize.query(
    `SELECT to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS date, COUNT(*)::int AS count
       FROM support_tickets
      WHERE created_at >= :chartFrom AND created_at <= :chartTo
      GROUP BY 1
      ORDER BY 1`,
    {
      replacements: { chartFrom: new Date(chartFrom), chartTo: new Date(to) },
      type: Sequelize.QueryTypes.SELECT
    }
  );

  const dailyMap = new Map(dailyRows.map((row) => [row.date, row]));
  const hourlyMap = new Map(hourlyRows.map((row) => [Number(row.hour), Number(row.count) || 0]));
  const referrerMap = new Map();
  for (const row of refererRows) {
    const label = normalizeReferrer(row.value);
    referrerMap.set(label, (referrerMap.get(label) || 0) + Number(row.count));
  }

  const linkList = links.map((link) => ({
    isActive: link.isActive,
    expiresAt: link.expiresAt,
    maxClicks: link.maxClicks,
    clicks: Number(link.clicks) || 0
  }));
  const activeLinks = linkList.filter((link) => link.isActive
    && (!link.expiresAt || Number(link.expiresAt) > now)
    && (link.maxClicks === null || link.maxClicks === undefined || link.clicks < link.maxClicks)).length;
  const totalClicks = linkList.reduce((sum, link) => sum + link.clicks, 0);
  const clickTotals = clickTotalsRows[0] || {};

  return {
    period: { from, to, key: period },
    filters: { excludeBots, onlySuspicious },
    totals: {
      users: userTotal,
      activeUsers: userActive,
      blockedUsers: userBlocked,
      admins: userAdmins,
      links: linkList.length,
      activeLinks,
      guestLinks,
      trashedLinks,
      totalClicks,
      averageClicks: linkList.length ? Math.round(totalClicks / linkList.length) : 0,
      clicksInPeriod: Number(clickTotals.clicks) || 0,
      uniqueVisitors: Number(clickTotals.visitors) || 0,
      bots: Number(clickTotals.bots) || 0,
      suspicious: Number(clickTotals.suspicious) || 0
    },
    daily: buildDailySeries(dailyRows, chartFrom, to).map((item) => ({
      ...item,
      bots: Number(dailyMap.get(item.date)?.bots) || 0,
      suspicious: Number(dailyMap.get(item.date)?.suspicious) || 0
    })),
    registrations: buildDailySeries(registrationRows, chartFrom, to),
    ticketsDaily: buildDailySeries(ticketRows, chartFrom, to),
    hourly: Array.from({ length: 24 }, (_, hour) => ({
      hour,
      label: `${String(hour).padStart(2, '0')}:00`,
      count: hourlyMap.get(hour) || 0
    })),
    devices: deviceRows.map((row) => ({
      value: row.value,
      label: DEVICE_LABELS[row.value] || row.value || 'Не определено',
      count: Number(row.count) || 0
    })),
    countries: countryRows.map((row) => ({
      code: row.value || null,
      label: row.value ? (countryName(row.value) || row.value) : 'Не определено',
      count: Number(row.count) || 0
    })),
    browsers: browserRows.map((row) => ({
      value: row.value,
      label: row.value || 'Не определено',
      count: Number(row.count) || 0
    })),
    os: osRows.map((row) => ({
      value: row.value,
      label: row.value || 'Не определено',
      count: Number(row.count) || 0
    })),
    referrers: Array.from(referrerMap.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10),
    topLinks,
    topUsers: topUsers.map((user) => ({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      links: Number(user.links) || 0,
      totalClicks: Number(user.totalClicks) || 0,
      clicksInPeriod: Number(user.clicksInPeriod) || 0
    })),
    support: {
      open: ticketOpen,
      pending: ticketPending,
      resolved: ticketResolved,
      closed: ticketClosed,
      total: ticketTotal,
      unread: Number(ticketUnread) || 0
    }
  };
};

const listUsers = async (query) => {
  const { page, limit, offset } = parsePagination(query, 20);
  const where = {};
  if (query.role && query.role !== 'all') where.role = query.role;
  if (query.status && query.status !== 'all') where.status = query.status;
  if (query.search) {
    where[Op.or] = [
      { email: { [Op.iLike]: `%${query.search}%` } },
      { name: { [Op.iLike]: `%${query.search}%` } }
    ];
  }

  const { rows, count } = await User.unscoped().findAndCountAll({
    where,
    attributes: { exclude: ['passwordHash', 'refreshToken'] },
    order: [['createdAt', 'DESC']],
    limit,
    offset
  });

  const ids = rows.map((user) => user.id);
  const linkStats = ids.length
    ? await Link.findAll({
      attributes: ['userId', [sequelize.fn('COUNT', sequelize.col('id')), 'links'], [sequelize.fn('SUM', sequelize.col('clicks')), 'clicks']],
      where: { userId: { [Op.in]: ids }, deletedAt: null },
      group: ['userId'],
      raw: true
    })
    : [];
  const statMap = new Map(linkStats.map((row) => [row.userId, row]));

  return {
    items: rows.map((user) => {
      const stats = statMap.get(user.id);
      return serializeUser(user, {
        includeStats: {
          links: Number(stats?.links) || 0,
          totalClicks: Number(stats?.clicks) || 0
        }
      });
    }),
    total: count,
    page,
    limit,
    totalPages: Math.ceil(count / limit)
  };
};

const listUserOptions = async () => {
  const users = await User.unscoped().findAll({
    attributes: ['id', 'name', 'email', 'role', 'status'],
    order: [['name', 'ASC'], ['email', 'ASC']]
  });
  return users.map((user) => ({
    id: user.id,
    name: user.name || null,
    email: user.email,
    role: user.role,
    status: user.status
  }));
};

const getUser = async (id) => {
  const user = await User.unscoped().findByPk(Number(id), {
    attributes: { exclude: ['passwordHash', 'refreshToken'] }
  });
  if (!user) throw ApiError.notFound('Пользователь не найден', 'USER_NOT_FOUND');
  const [links, activeLinks, trashed, groups, tickets, clicks] = await Promise.all([
    Link.count({ where: { userId: user.id, deletedAt: null } }),
    Link.count({ where: { userId: user.id, deletedAt: null, isActive: true } }),
    Link.count({ where: { userId: user.id, deletedAt: { [Op.ne]: null } } }),
    Group.count({ where: { userId: user.id } }),
    SupportTicket.count({ where: { userId: user.id } }),
    Link.sum('clicks', { where: { userId: user.id, deletedAt: null } })
  ]);
  return serializeUser(user, {
    includeStats: {
      links,
      activeLinks,
      trashed,
      groups,
      tickets,
      totalClicks: Number(clicks) || 0
    }
  });
};

const createUser = async (payload) => {
  const existing = await User.unscoped().findOne({ where: { email: payload.email } });
  if (existing) throw ApiError.conflict('Пользователь с таким email уже существует', 'EMAIL_TAKEN');
  const user = await User.create({
    email: payload.email,
    passwordHash: await hashPassword(payload.password),
    name: payload.name,
    role: payload.role || 'user',
    status: payload.status || 'active',
    isVerified: true,
    settings: { language: 'ru', timezone: 'Europe/Minsk', notifications: true }
  });
  return getUser(user.id);
};

const assertNotLastAdmin = async (target) => {
  if (target.role !== 'admin') return;
  const admins = await User.count({ where: { role: 'admin', status: 'active' } });
  if (admins <= 1) {
    throw ApiError.badRequest('Нельзя изменить или удалить единственного администратора', 'LAST_ADMIN');
  }
};

const updateUser = async (currentUser, id, payload) => {
  const target = await User.unscoped().findByPk(Number(id));
  if (!target) throw ApiError.notFound('Пользователь не найден', 'USER_NOT_FOUND');

  if (target.id === currentUser.id && (payload.role === 'user' || payload.status === 'blocked')) {
    throw ApiError.badRequest('Нельзя понизить или заблокировать собственную учётную запись', 'SELF_MODIFICATION');
  }
  if ((payload.role === 'user' || payload.status === 'blocked') && target.role === 'admin') {
    await assertNotLastAdmin(target);
  }

  const updates = {};
  if (payload.name !== undefined) updates.name = payload.name;
  if (payload.email !== undefined && payload.email !== target.email) {
    const existing = await User.unscoped().findOne({ where: { email: payload.email } });
    if (existing) throw ApiError.conflict('Пользователь с таким email уже существует', 'EMAIL_TAKEN');
    updates.email = payload.email;
  }
  if (payload.role !== undefined) updates.role = payload.role;
  if (payload.status !== undefined) {
    updates.status = payload.status;
    if (payload.status === 'blocked') updates.refreshToken = null;
  }

  await target.update(updates);
  return getUser(target.id);
};

const deleteUser = async (currentUser, id) => {
  const target = await User.unscoped().findByPk(Number(id));
  if (!target) throw ApiError.notFound('Пользователь не найден', 'USER_NOT_FOUND');
  if (target.id === currentUser.id) {
    throw ApiError.badRequest('Нельзя удалить собственную учётную запись через админ-панель', 'SELF_DELETE');
  }
  await assertNotLastAdmin(target);
  const tickets = await SupportTicket.findAll({
    where: { userId: target.id },
    attributes: ['id']
  });
  await supportMessages.deleteByTicketIds(tickets.map((ticket) => ticket.id));
  await target.destroy();
  return { message: 'Пользователь удалён', id: target.id };
};

const setStatus = async (currentUser, id, status) => {
  return updateUser(currentUser, id, { status });
};

const listAdmins = async () => {
  const admins = await User.unscoped().findAll({
    where: { role: 'admin', status: 'active' },
    attributes: ['id', 'name', 'email'],
    order: [['name', 'ASC']]
  });
  return admins;
};

module.exports = {
  getStats,
  getAnalytics,
  listUsers,
  listUserOptions,
  getUser,
  createUser,
  updateUser,
  deleteUser,
  setStatus,
  listAdmins
};
