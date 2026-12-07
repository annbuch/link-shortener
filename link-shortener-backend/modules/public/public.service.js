'use strict';

const { Op } = require('sequelize');
const { Link, Click, User } = require('../../models');
const { ApiError } = require('../../utils/errors');
const { getLinkStatus } = require('../../utils/serializers');
const { buildShortUrl } = require('../../utils/url');
const linksService = require('../links/links.service');

const createLink = async ({ req, payload }) => {
  const isGuest = !req.user;
  return linksService.createLink({
    user: req.user || null,
    req,
    payload,
    isGuest
  });
};

const publicStats = async () => {
  const [links, clicks, users] = await Promise.all([
    Link.count({ where: { deletedAt: null } }),
    Click.count(),
    User.count({ where: { status: 'active' } })
  ]);
  return { links, clicks, users };
};

const resolveShortCode = async (shortCode, req) => {
  const link = await Link.findOne({
    where: {
      [Op.or]: [{ shortCode }, { alias: shortCode }]
    },
    attributes: ['id', 'shortCode', 'alias', 'title', 'passwordHash', 'isActive', 'expiresAt', 'maxClicks', 'clicks', 'deletedAt']
  });
  if (!link) {
    throw ApiError.notFound('Ссылка не найдена', 'LINK_NOT_FOUND');
  }
  return {
    shortCode: link.shortCode,
    status: getLinkStatus(link),
    requiresPassword: Boolean(link.passwordHash),
    title: link.title || null,
    shortUrl: buildShortUrl(req, link.shortCode)
  };
};

module.exports = {
  createLink,
  publicStats,
  resolveShortCode,
  checkAlias: linksService.checkAlias,
  getGuestLink: linksService.getGuestLink,
  deleteGuestLink: linksService.deleteGuestLink,
  getGuestQr: linksService.getGuestQr
};
