'use strict';

const { asyncHandler } = require('../../utils/asyncHandler');
const service = require('./public.service');

const createLink = asyncHandler(async (req, res) => {
  res.status(201).json(await service.createLink({ req, payload: req.validated.body }));
});

const stats = asyncHandler(async (req, res) => {
  res.json(await service.publicStats());
});

const resolve = asyncHandler(async (req, res) => {
  res.json(await service.resolveShortCode(req.params.shortCode, req));
});

const checkAlias = asyncHandler(async (req, res) => {
  res.json(await service.checkAlias(req.validated.query.alias));
});

const getLink = asyncHandler(async (req, res) => {
  res.json(await service.getGuestLink(req.params.token, req));
});

const removeLink = asyncHandler(async (req, res) => {
  res.json(await service.deleteGuestLink(req.params.token));
});

const qr = asyncHandler(async (req, res) => {
  res.json(await service.getGuestQr(req.params.token, req));
});

module.exports = { createLink, stats, resolve, checkAlias, getLink, removeLink, qr };
