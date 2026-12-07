'use strict';

const { asyncHandler } = require('../../utils/asyncHandler');
const service = require('./notifications.service');

const list = asyncHandler(async (req, res) => {
  res.json(await service.list(req.user, req.query));
});

const unreadCount = asyncHandler(async (req, res) => {
  res.json(await service.unreadCount(req.user));
});

const markRead = asyncHandler(async (req, res) => {
  res.json(await service.markRead(req.user, req.params.id));
});

const markAllRead = asyncHandler(async (req, res) => {
  res.json(await service.markAllRead(req.user));
});

const remove = asyncHandler(async (req, res) => {
  res.json(await service.remove(req.user, req.params.id));
});

module.exports = { list, unreadCount, markRead, markAllRead, remove };
