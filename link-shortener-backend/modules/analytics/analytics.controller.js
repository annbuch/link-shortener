'use strict';

const { asyncHandler } = require('../../utils/asyncHandler');
const { ApiError } = require('../../utils/errors');
const service = require('./analytics.service');

const parseId = (value) => {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) {
    throw ApiError.badRequest('Некорректный идентификатор ссылки', 'INVALID_ID');
  }
  return id;
};

const sendCsv = (res, file) => {
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${file.fileName}"`);
  res.send(file.content);
};

const overview = asyncHandler(async (req, res) => {
  res.json(await service.getOverview(req.user, req.query, req));
});

const linkAnalytics = asyncHandler(async (req, res) => {
  res.json(await service.getLinkAnalytics(req.user, parseId(req.params.id), req.query, req));
});

const linkClicks = asyncHandler(async (req, res) => {
  res.json(await service.getLinkClicks(req.user, parseId(req.params.id), req.query));
});

const exportLink = asyncHandler(async (req, res) => {
  sendCsv(res, await service.exportLinkCsv(req.user, parseId(req.params.id), req.query));
});

const exportLinks = asyncHandler(async (req, res) => {
  sendCsv(res, await service.exportLinksCsv(req.user));
});

module.exports = { overview, linkAnalytics, linkClicks, exportLink, exportLinks };
