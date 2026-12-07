'use strict';

const bcrypt = require('bcryptjs');
const { Op } = require('sequelize');
const { Link } = require('../../models');
const { getLinkStatus } = require('../../utils/serializers');
const linksService = require('../links/links.service');
const { generateQrBuffer } = require('../../utils/qr');
const { buildShortUrl } = require('../../utils/url');
const { emitClick } = require('../../utils/realtime');

const findLink = (shortCode) => Link.findOne({
  where: {
    [Op.or]: [{ shortCode }, { alias: shortCode }]
  }
});

const withUtm = (link) => {
  if (!link.utmParams || typeof link.utmParams !== 'object') return link.originalUrl;
  try {
    const url = new URL(link.originalUrl);
    Object.entries(link.utmParams).forEach(([key, value]) => {
      const param = String(key).startsWith('utm_') ? key : `utm_${key}`;
      if (value !== null && value !== undefined && String(value).trim()) {
        url.searchParams.set(param, String(value).trim());
      }
    });
    return url.toString();
  } catch (error) {
    return link.originalUrl;
  }
};

const registerClick = async ({ link, req }) => {
  const result = await linksService.recordClick({ link, req });
  if (!result) return null;
  emitClick({
    shortCode: link.shortCode,
    linkId: link.id,
    title: link.title || null,
    clicks: result.totalClicks,
    device: result.parsed.device,
    country: result.location.country,
    countryName: result.location.countryName
  });
  return result;
};

const verifyPassword = (password, hash) => bcrypt.compare(String(password || ''), hash);

const getQr = async (shortCode, req) => {
  const link = await findLink(shortCode);
  if (!link || getLinkStatus(link) === 'deleted') {
    return null;
  }
  return generateQrBuffer(buildShortUrl(req, link.shortCode));
};

module.exports = {
  findLink,
  withUtm,
  registerClick,
  verifyPassword,
  getQr,
  getLinkStatus
};
