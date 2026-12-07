'use strict';

const { asyncHandler } = require('../../utils/asyncHandler');
const { ApiError } = require('../../utils/errors');
const service = require('./support.service');

const parseId = (value) => {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) {
    throw ApiError.badRequest('Некорректный идентификатор обращения', 'INVALID_ID');
  }
  return id;
};

const list = asyncHandler(async (req, res) => {
  res.json(await service.listForUser(req.user, req.query));
});

const create = asyncHandler(async (req, res) => {
  res.status(201).json(await service.createTicket(req.user, req.validated.body));
});

const getOne = asyncHandler(async (req, res) => {
  res.json(await service.getTicket(req.user, parseId(req.params.id)));
});

const messages = asyncHandler(async (req, res) => {
  res.json(await service.getMessages(req.user, parseId(req.params.id), req.query));
});

const addMessage = asyncHandler(async (req, res) => {
  const body = req.validated.body;
  res.status(201).json(await service.addMessage(
    req.user,
    parseId(req.params.id),
    body.message || '',
    body.attachments || []
  ));
});

const markRead = asyncHandler(async (req, res) => {
  res.json(await service.markRead(req.user, parseId(req.params.id)));
});

const update = asyncHandler(async (req, res) => {
  res.json(await service.updateTicket(req.user, parseId(req.params.id), req.validated.body));
});

const remove = asyncHandler(async (req, res) => {
  res.json(await service.deleteTicket(req.user, parseId(req.params.id)));
});

const unread = asyncHandler(async (req, res) => {
  res.json(await service.unreadCounts(req.user));
});

module.exports = { list, create, getOne, messages, addMessage, markRead, update, remove, unread };
