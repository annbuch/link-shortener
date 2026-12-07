'use strict';

const bcrypt = require('bcryptjs');
const { Op, Sequelize } = require('sequelize');
const { Link, Group, Click, LinkHistory, User, sequelize } = require('../../models');
const { ApiError } = require('../../utils/errors');
const { normalizeUrl } = require('../../utils/url');
const {
  generateUniqueShortCode,
  validateAlias,
  normalizeAlias,
  generateToken,
  hashToken
} = require('../../utils/shortCode');
const { serializeLink, serializeLinkHistory } = require('../../utils/serializers');
const { parsePagination } = require('../../utils/pagination');
const config = require('../../config/env');
const { fetchPreview } = require('../../utils/preview');
const { generateQrDataUrl } = require('../../utils/qr');
const { notify } = require('../../services/notification.service');

const linkIncludes = [{
  model: Group,
  as: 'group',
  attributes: ['id', 'name', 'color']
}, {
  model: User,
  as: 'user',
  attributes: ['id', 'name', 'email']
}];

const isAdmin = (user) => user?.role === 'admin';

const recordHistory = (payload) => LinkHistory.create({
  linkId: payload.linkId,
  userId: payload.userId || null,
  action: payload.action,
  changes: payload.changes || null
});

const linkSnapshot = (link) => ({
  title: link.title || null,
  originalUrl: link.originalUrl,
  shortCode: link.shortCode,
  alias: link.alias || null,
  groupId: link.groupId ?? null,
  expiresAt: link.expiresAt ?? null,
  maxClicks: link.maxClicks ?? null,
  tags: Array.isArray(link.tags) ? link.tags : [],
  isActive: Boolean(link.isActive),
  isFavorite: Boolean(link.isFavorite),
  hasPassword: Boolean(link.passwordHash),
  utmParams: link.utmParams || null
});

const ADMIN_FIELD_LABELS = {
  originalUrl: 'исходный адрес',
  title: 'название',
  groupId: 'группа',
  expiresAt: 'срок действия',
  maxClicks: 'лимит переходов',
  isActive: 'статус',
  isFavorite: 'избранное',
  tags: 'теги',
  utmParams: 'UTM-метки',
  alias: 'алиас',
  shortCode: 'короткий адрес',
  passwordHash: 'пароль'
};

const notifyOwnerAboutAdminAction = async ({ link, actor, action, fields = [] }) => {
  if (!isAdmin(actor) || !link?.userId || Number(link.userId) === Number(actor.id)) return;
  const titles = {
    updated: 'Ссылка изменена администратором',
    deleted: 'Ссылка удалена администратором',
    restored: 'Ссылка восстановлена администратором'
  };
  const name = link.title || link.alias || link.shortCode;
  const fieldText = fields.length
    ? ` Изменено: ${fields.map((field) => ADMIN_FIELD_LABELS[field] || field).join(', ')}.`
    : '';
  await notify({
    userId: link.userId,
    type: 'info',
    title: titles[action] || titles.updated,
    body: `Ссылка «${name}».${fieldText}`,
    link: action === 'deleted' ? '/app/links' : `/app/links/${link.id}`
  });
};

const normalizeTags = (value) => {
  if (!Array.isArray(value)) return undefined;
  const unique = new Map();
  for (const item of value) {
    const tag = String(item).trim();
    if (tag) unique.set(tag.toLowerCase(), tag.slice(0, 30));
  }
  return Array.from(unique.values()).slice(0, config.links.maxTags);
};

const resolveExpiresAt = (value) => {
  if (value === null || value === undefined || value === '') return null;
  const timestamp = typeof value === 'number' ? value : Date.parse(value);
  if (!Number.isFinite(timestamp)) {
    throw ApiError.badRequest('Некорректная дата окончания действия', 'INVALID_EXPIRES_AT');
  }
  return Number(timestamp);
};

const ensureGroup = async (userId, groupId) => {
  if (!groupId) return null;
  const group = await Group.findOne({ where: { id: groupId, userId } });
  if (!group) {
    throw ApiError.badRequest('Группа не найдена', 'GROUP_NOT_FOUND');
  }
  return group;
};

const isCodeTaken = async (code) => {
  const found = await Link.findOne({
    where: { [Op.or]: [{ shortCode: code }, { alias: code }] },
    attributes: ['id']
  });
  return Boolean(found);
};

const resolveAlias = async (alias, excludeLinkId = null) => {
  const value = validateAlias(alias);
  if (!value) return null;
  const found = await Link.findOne({
    where: {
      [Op.or]: [{ shortCode: value }, { alias: value }],
      ...(excludeLinkId ? { id: { [Op.ne]: excludeLinkId } } : {})
    },
    attributes: ['id']
  });
  if (found) {
    throw ApiError.conflict('Этот алиас уже используется', 'ALIAS_TAKEN');
  }
  return value;
};

const buildStatusConditions = (status, now) => {
  switch (status) {
    case 'active':
      return {
        isActive: true,
        [Op.and]: [
          { [Op.or]: [{ expiresAt: null }, { expiresAt: { [Op.gt]: now } }] },
          { [Op.or]: [{ maxClicks: null }, { clicks: { [Op.lt]: Sequelize.col('max_clicks') } }] }
        ]
      };
    case 'inactive':
      return { isActive: false };
    case 'expired':
      return { expiresAt: { [Op.ne]: null, [Op.lt]: now } };
    case 'exhausted':
      return {
        maxClicks: { [Op.ne]: null },
        clicks: { [Op.gte]: Sequelize.col('max_clicks') }
      };
    default:
      return {};
  }
};

const createLink = async ({ user, req, payload, isGuest = false }) => {
  const originalUrl = normalizeUrl(payload.originalUrl);
  const alias = await resolveAlias(payload.alias);
  const group = await ensureGroup(user ? user.id : null, payload.groupId);

  const shortCode = alias || await generateUniqueShortCode(isCodeTaken, config.links.defaultCodeLength);
  const expiresAt = resolveExpiresAt(payload.expiresAt);
  if (expiresAt !== null && expiresAt <= Date.now()) {
    throw ApiError.badRequest('Дата окончания действия должна быть в будущем', 'INVALID_EXPIRES_AT');
  }

  const guestToken = isGuest ? generateToken() : null;
  const link = await Link.create({
    userId: user ? user.id : null,
    title: payload.title ? payload.title.trim() : null,
    originalUrl,
    shortCode,
    alias,
    groupId: payload.groupId || null,
    expiresAt,
    passwordHash: payload.password ? await bcrypt.hash(payload.password, config.jwt.bcryptRounds) : null,
    maxClicks: payload.maxClicks ?? null,
    tags: normalizeTags(payload.tags) || [],
    utmParams: payload.utmParams || null,
    isFavorite: Boolean(payload.isFavorite),
    isActive: payload.isActive !== false,
    guestToken: guestToken ? hashToken(guestToken) : null,
    clicks: 0,
    deletedAt: null
  });

  if (user) {
    await recordHistory({
      linkId: link.id,
      userId: user.id,
      action: 'created',
      changes: linkSnapshot(link)
    });
  }

  return {
    link: serializeLink(link, { req, group }),
    ...(guestToken ? { manageToken: guestToken } : {})
  };
};

const getLinks = async (user, query, req) => {
  const { page, limit, offset } = parsePagination(query, 10);
  const now = Date.now();
  const admin = isAdmin(user);
  const where = {
    deletedAt: null,
    ...(admin ? {} : { userId: user.id }),
    ...buildStatusConditions(query.status, now)
  };

  if (admin && query.userId) {
    where.userId = query.userId === 'none' ? null : Number(query.userId);
  }
  if (query.groupId) {
    if (query.groupId === 'none') {
      where.groupId = null;
    } else {
      where.groupId = Number(query.groupId);
    }
  }
  if (query.favorite === 'true') where.isFavorite = true;
  if (query.favorite === 'false') where.isFavorite = false;
  if (query.hasPassword === 'true') where.passwordHash = { [Op.ne]: null };
  if (query.hasPassword === 'false') where.passwordHash = null;
  if (query.tag) {
    where.tags = { [Op.contains]: [query.tag] };
  }
  if (query.tags) {
    const tags = String(query.tags).split(',').map((tag) => tag.trim()).filter(Boolean);
    if (tags.length) where.tags = { [Op.contains]: tags };
  }
  if (query.clicksFrom !== undefined) where.clicks = { ...(where.clicks || {}), [Op.gte]: query.clicksFrom };
  if (query.clicksTo !== undefined) where.clicks = { ...(where.clicks || {}), [Op.lte]: query.clicksTo };
  if (query.createdFrom || query.createdTo) {
    where.createdAt = {};
    if (query.createdFrom) where.createdAt[Op.gte] = new Date(query.createdFrom);
    if (query.createdTo) {
      const end = new Date(query.createdTo);
      end.setHours(23, 59, 59, 999);
      where.createdAt[Op.lte] = end;
    }
  }
  if (query.search) {
    const pattern = `%${query.search}%`;
    where[Op.or] = [
      { title: { [Op.iLike]: pattern } },
      { originalUrl: { [Op.iLike]: pattern } },
      { alias: { [Op.iLike]: pattern } },
      { shortCode: { [Op.iLike]: pattern } }
    ];
  }

  const orderMap = {
    newest: [['createdAt', 'DESC']],
    oldest: [['createdAt', 'ASC']],
    clicks: [['clicks', 'DESC']],
    title: [
      [Sequelize.fn('LOWER', Sequelize.col('Link.title')), 'ASC'],
      [Sequelize.fn('LOWER', Sequelize.col('Link.alias')), 'ASC'],
      ['shortCode', 'ASC']
    ],
    lastAccessed: [['lastAccessedAt', 'DESC']]
  };

  const { rows, count } = await Link.findAndCountAll({
    where,
    include: linkIncludes,
    order: orderMap[query.sort] || orderMap.newest,
    limit,
    offset,
    distinct: true
  });

  return {
    items: rows.map((link) => serializeLink(link, { req, includeOwner: admin })),
    total: count,
    page,
    limit,
    totalPages: Math.ceil(count / limit)
  };
};

const findAccessibleLink = async (user, id, includeDeleted = false) => {
  const where = { id: Number(id) };
  if (!isAdmin(user)) where.userId = user.id;
  if (!includeDeleted) where.deletedAt = null;
  const link = await Link.findOne({ where, include: linkIncludes });
  if (!link) throw ApiError.notFound('Ссылка не найдена', 'LINK_NOT_FOUND');
  return link;
};

const getLink = async (user, id, req) => {
  const link = await findAccessibleLink(user, id);
  return serializeLink(link, { req, includeOwner: true });
};

const updateLink = async (user, id, payload, req) => {
  const link = await findAccessibleLink(user, id);
  const updates = {};

  if (payload.originalUrl !== undefined) updates.originalUrl = normalizeUrl(payload.originalUrl);
  if (payload.title !== undefined) updates.title = payload.title ? payload.title.trim() : null;
  if (payload.groupId !== undefined) {
    await ensureGroup(link.userId, payload.groupId);
    updates.groupId = payload.groupId || null;
  }
  if (payload.expiresAt !== undefined) updates.expiresAt = resolveExpiresAt(payload.expiresAt);
  if (payload.maxClicks !== undefined) {
    updates.maxClicks = payload.maxClicks ?? null;
    if (updates.maxClicks === null || Number(link.clicks) < updates.maxClicks) {
      updates.limitNotifiedAt = null;
    }
  }
  if (payload.isActive !== undefined) updates.isActive = Boolean(payload.isActive);
  if (payload.isFavorite !== undefined) updates.isFavorite = Boolean(payload.isFavorite);
  if (payload.tags !== undefined) updates.tags = normalizeTags(payload.tags) || [];
  if (payload.utmParams !== undefined) updates.utmParams = payload.utmParams || null;

  if (payload.clearPassword) {
    updates.passwordHash = null;
  } else if (payload.password === '' || payload.password === null) {
    updates.passwordHash = null;
  } else if (payload.password !== undefined) {
    updates.passwordHash = await bcrypt.hash(payload.password, config.jwt.bcryptRounds);
  }

  if (payload.alias !== undefined) {
    const alias = await resolveAlias(payload.alias, link.id);
    updates.alias = alias;
    if (alias) updates.shortCode = alias;
  }

  const before = linkSnapshot(link);
  await link.update(updates);
  const updated = await findAccessibleLink(user, id);
  if (Object.keys(updates).length) {
    await recordHistory({
      linkId: link.id,
      userId: user.id,
      action: 'updated',
      changes: {
        before,
        after: linkSnapshot(updated)
      }
    });
    await notifyOwnerAboutAdminAction({
      link: updated,
      actor: user,
      action: 'updated',
      fields: Object.keys(updates)
    });
  }
  return serializeLink(updated, { req, includeOwner: true });
};

const softDelete = async (user, id) => {
  const link = await findAccessibleLink(user, id);
  await link.update({ deletedAt: Date.now() });
  await recordHistory({ linkId: link.id, userId: user.id, action: 'deleted' });
  await notifyOwnerAboutAdminAction({ link, actor: user, action: 'deleted' });
  return { message: 'Ссылка перемещена в корзину', id: link.id };
};

const restore = async (user, id, req) => {
  const where = { id: Number(id), deletedAt: { [Op.ne]: null } };
  if (!isAdmin(user)) where.userId = user.id;
  const link = await Link.findOne({ where, include: linkIncludes });
  if (!link) throw ApiError.notFound('Ссылка не найдена в корзине', 'TRASH_LINK_NOT_FOUND');
  await link.update({ deletedAt: null });
  await recordHistory({ linkId: link.id, userId: user.id, action: 'restored' });
  await notifyOwnerAboutAdminAction({ link, actor: user, action: 'restored' });
  return serializeLink(link, { req, includeOwner: true });
};

const getTrash = async (user, req) => {
  const admin = isAdmin(user);
  const links = await Link.findAll({
    where: {
      ...(admin ? {} : { userId: user.id }),
      deletedAt: { [Op.ne]: null }
    },
    include: linkIncludes,
    order: [['deletedAt', 'DESC']]
  });
  return links.map((link) => serializeLink(link, { req, includeOwner: admin }));
};

const emptyTrash = async (user) => {
  const where = { deletedAt: { [Op.ne]: null } };
  if (!isAdmin(user)) where.userId = user.id;
  const deleted = await Link.destroy({ where });
  return { deleted };
};

const setActive = async (user, id, isActive, req) => {
  const link = await findAccessibleLink(user, id);
  await link.update({ isActive });
  await recordHistory({
    linkId: link.id,
    userId: user.id,
    action: isActive ? 'activated' : 'deactivated'
  });
  return serializeLink(link, { req });
};

const toggleFavorite = async (user, id, req) => {
  const link = await findAccessibleLink(user, id);
  const wasFavorite = Boolean(link.isFavorite);
  await link.update({ isFavorite: !wasFavorite });
  await recordHistory({
    linkId: link.id,
    userId: user.id,
    action: wasFavorite ? 'unfavorited' : 'favorited'
  });
  return serializeLink(link, { req });
};

const getQr = async (user, id, req) => {
  const link = await findAccessibleLink(user, id);
  const serialized = serializeLink(link, { req });
  const dataUrl = await generateQrDataUrl(serialized.shortUrl);
  return {
    shortUrl: serialized.shortUrl,
    dataUrl,
    fileName: `clickme-${link.shortCode}.png`
  };
};

const getPreview = async (user, id) => {
  const link = await findAccessibleLink(user, id);
  return fetchPreview(link.originalUrl);
};

const duplicateLink = async (user, id, req) => {
  const source = await findAccessibleLink(user, id);
  const shortCode = await generateUniqueShortCode(isCodeTaken, config.links.defaultCodeLength);
  const copy = await Link.create({
    userId: source.userId || user.id,
    title: source.title ? `${source.title} (копия)` : null,
    originalUrl: source.originalUrl,
    shortCode,
    alias: null,
    groupId: source.groupId,
    expiresAt: source.expiresAt,
    passwordHash: source.passwordHash,
    maxClicks: source.maxClicks,
    tags: Array.isArray(source.tags) ? [...source.tags] : [],
    utmParams: source.utmParams ? { ...source.utmParams } : null,
    isFavorite: false,
    isActive: source.isActive,
    clicks: 0,
    deletedAt: null,
    limitNotifiedAt: null
  });
  await recordHistory({
    linkId: copy.id,
    userId: user.id,
    action: 'duplicated',
    changes: { sourceLinkId: source.id, ...linkSnapshot(copy) }
  });
  return serializeLink(copy, { req, group: source.group });
};

const bulkCreate = async (user, req, items) => {
  const created = [];
  const failed = [];
  for (let index = 0; index < items.length; index += 1) {
    try {
      const result = await createLink({ user, req, payload: items[index] });
      created.push(result.link);
    } catch (error) {
      failed.push({
        index,
        code: error.code || 'CREATE_FAILED',
        message: error.message || 'Не удалось создать ссылку'
      });
    }
  }
  return { createdCount: created.length, failedCount: failed.length, items: created, failed };
};

const bulkUpdate = async (user, ids, payload, req) => {
  const updated = [];
  const failed = [];
  for (const id of ids) {
    try {
      updated.push(await updateLink(user, id, payload, req));
    } catch (error) {
      failed.push({ id, code: error.code || 'UPDATE_FAILED', message: error.message || 'Не удалось обновить ссылку' });
    }
  }
  return { updatedCount: updated.length, failedCount: failed.length, items: updated, failed };
};

const bulkDelete = async (user, ids) => {
  const deleted = [];
  const failed = [];
  for (const id of ids) {
    try {
      await softDelete(user, id);
      deleted.push(Number(id));
    } catch (error) {
      failed.push({ id, code: error.code || 'DELETE_FAILED', message: error.message || 'Не удалось удалить ссылку' });
    }
  }
  return {
    deletedCount: deleted.length,
    failedCount: failed.length,
    ids: deleted,
    failed,
    message: `Перемещено в корзину: ${deleted.length}`
  };
};

const getHistory = async (user, id) => {
  const link = await findAccessibleLink(user, id);
  const rows = await LinkHistory.findAll({
    where: { linkId: link.id },
    order: [['createdAt', 'DESC']],
    limit: 100
  });
  return rows.map(serializeLinkHistory);
};

const checkAlias = async (alias) => {
  const value = validateAlias(alias);
  if (!value) throw ApiError.badRequest('Укажите алиас', 'ALIAS_REQUIRED');
  const taken = await isCodeTaken(value);
  return { alias: value, available: !taken };
};

const getGuestLink = async (token, req) => {
  const link = await Link.findOne({
    where: { guestToken: hashToken(token), deletedAt: null },
    include: linkIncludes
  });
  if (!link) throw ApiError.notFound('Ссылка не найдена или срок управления истёк', 'GUEST_LINK_NOT_FOUND');
  return serializeLink(link, { req });
};

const deleteGuestLink = async (token) => {
  const link = await Link.findOne({ where: { guestToken: hashToken(token), deletedAt: null } });
  if (!link) throw ApiError.notFound('Ссылка не найдена', 'GUEST_LINK_NOT_FOUND');
  await link.update({ deletedAt: Date.now() });
  return { message: 'Ссылка удалена' };
};

const getGuestQr = async (token, req) => {
  const link = await Link.findOne({ where: { guestToken: hashToken(token), deletedAt: null } });
  if (!link) throw ApiError.notFound('Ссылка не найдена', 'GUEST_LINK_NOT_FOUND');
  const serialized = serializeLink(link, { req });
  return {
    shortUrl: serialized.shortUrl,
    dataUrl: await generateQrDataUrl(serialized.shortUrl),
    fileName: `clickme-${link.shortCode}.png`
  };
};

const recordClick = async ({ link, req }) => {
  const { getClientIp, resolveLocation } = require('../../utils/geo');
  const { parseUserAgent } = require('../../utils/userAgent');
  const { buildVisitorHash } = require('../../utils/visitor');
  const ip = getClientIp(req);
  const userAgentHeader = req.get('User-Agent') || '';
  const parsed = parseUserAgent(userAgentHeader);
  const referer = req.get('Referer') || null;
  const location = resolveLocation(req);
  const now = Date.now();

  const result = await sequelize.transaction(async (transaction) => {
    const [affected] = await Link.update({
      clicks: Sequelize.literal('"clicks" + 1'),
      lastAccessedAt: now
    }, {
      where: {
        id: link.id,
        deletedAt: null,
        isActive: true,
        [Op.and]: [
          { [Op.or]: [{ expiresAt: null }, { expiresAt: { [Op.gt]: now } }] },
          {
            [Op.or]: [
              { maxClicks: null },
              Sequelize.where(Sequelize.col('clicks'), Op.lt, Sequelize.col('max_clicks'))
            ]
          }
        ]
      },
      transaction
    });

    if (!affected) return null;

    const click = await Click.create({
      linkId: link.id,
      ip,
      userAgent: userAgentHeader,
      referer,
      location,
      device: parsed.device,
      browser: parsed.browser,
      os: parsed.os,
      isBot: parsed.isBot,
      isSuspicious: parsed.isSuspicious,
      visitorHash: buildVisitorHash(ip, userAgentHeader),
      timestamp: now
    }, { transaction });

    const updatedLink = await Link.findByPk(link.id, { transaction });
    return { click, updatedLink };
  });

  if (!result) return null;

  const updatedLink = result.updatedLink;
  if (
    updatedLink.userId &&
    updatedLink.maxClicks !== null &&
    updatedLink.maxClicks !== undefined &&
    Number(updatedLink.clicks) >= Number(updatedLink.maxClicks) &&
    !updatedLink.limitNotifiedAt
  ) {
    await updatedLink.update({ limitNotifiedAt: now });
    await notify({
      userId: updatedLink.userId,
      type: 'warning',
      title: 'Достигнут лимит переходов',
      body: `Ссылка «${updatedLink.title || updatedLink.shortCode}» исчерпала лимит в ${updatedLink.maxClicks} переходов.`,
      link: `/app/links/${updatedLink.id}`
    });
  }

  return {
    click: result.click,
    parsed,
    location,
    referer,
    totalClicks: Number(updatedLink.clicks) || 0
  };
};

const purgeOldTrash = async () => {
  const threshold = Date.now() - config.links.trashRetentionDays * 24 * 60 * 60 * 1000;
  return Link.destroy({ where: { deletedAt: { [Op.ne]: null, [Op.lt]: threshold } } });
};

module.exports = {
  createLink,
  getLinks,
  getLink,
  updateLink,
  softDelete,
  restore,
  getTrash,
  emptyTrash,
  setActive,
  toggleFavorite,
  getQr,
  getPreview,
  duplicateLink,
  bulkCreate,
  bulkUpdate,
  bulkDelete,
  getHistory,
  checkAlias,
  getGuestLink,
  deleteGuestLink,
  getGuestQr,
  recordClick,
  purgeOldTrash,
  findAccessibleLink,
  isCodeTaken,
  resolveAlias,
  linkIncludes
};
