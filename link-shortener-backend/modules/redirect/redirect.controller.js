'use strict';

const { asyncHandler } = require('../../utils/asyncHandler');
const service = require('./redirect.service');
const { passwordPage, statusPage } = require('./redirect.templates');

const unavailable = (res, link) => {
  const status = link ? service.getLinkStatus(link) : 'missing';
  const { statusCode, html } = statusPage(status);
  return res.status(statusCode).type('html').send(html);
};

const handleRedirect = asyncHandler(async (req, res) => {
  const link = await service.findLink(req.params.shortCode);
  if (!link || service.getLinkStatus(link) !== 'active') {
    return unavailable(res, link);
  }
  if (link.passwordHash) {
    return res.type('html').send(passwordPage({ shortCode: link.shortCode }));
  }
  const clicked = await service.registerClick({ link, req });
  if (!clicked) {
    return unavailable(res, await service.findLink(req.params.shortCode));
  }
  return res.redirect(302, service.withUtm(link));
});

const verify = asyncHandler(async (req, res) => {
  const link = await service.findLink(req.params.shortCode);
  if (!link || service.getLinkStatus(link) !== 'active') {
    return unavailable(res, link);
  }
  if (!link.passwordHash) {
    const clicked = await service.registerClick({ link, req });
    if (!clicked) {
      return unavailable(res, await service.findLink(req.params.shortCode));
    }
    return res.redirect(302, service.withUtm(link));
  }
  const valid = await service.verifyPassword(req.body && req.body.password, link.passwordHash);
  if (!valid) {
    return res.status(401).type('html').send(passwordPage({
      shortCode: link.shortCode,
      error: 'Неверный пароль. Попробуйте снова.'
    }));
  }
  const clicked = await service.registerClick({ link, req });
  if (!clicked) {
    return unavailable(res, await service.findLink(req.params.shortCode));
  }
  return res.redirect(302, service.withUtm(link));
});

const qr = asyncHandler(async (req, res) => {
  const buffer = await service.getQr(req.params.shortCode, req);
  if (!buffer) {
    return res.status(404).json({ error: 'Ссылка не найдена', code: 'LINK_NOT_FOUND' });
  }
  res.type('png').set('Cache-Control', 'public, max-age=3600').send(buffer);
});

module.exports = { handleRedirect, verify, qr };
