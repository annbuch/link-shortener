'use strict';

const { asyncHandler } = require('../../utils/asyncHandler');
const { ApiError } = require('../../utils/errors');
const service = require('./admin.service');
const supportService = require('../support/support.service');

const parseId = (value) => {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) {
    throw ApiError.badRequest('Некорректный идентификатор', 'INVALID_ID');
  }
  return id;
};

const stats = asyncHandler(async (req, res) => {
  res.json(await service.getStats());
});

const analytics = asyncHandler(async (req, res) => {
  res.json(await service.getAnalytics(req.query));
});

const listUsers = asyncHandler(async (req, res) => {
  res.json(await service.listUsers(req.query));
});

const userOptions = asyncHandler(async (req, res) => {
  res.json(await service.listUserOptions());
});

const createUser = asyncHandler(async (req, res) => {
  res.status(201).json(await service.createUser(req.validated.body));
});

const getUser = asyncHandler(async (req, res) => {
  res.json(await service.getUser(parseId(req.params.id)));
});

const updateUser = asyncHandler(async (req, res) => {
  res.json(await service.updateUser(req.user, parseId(req.params.id), req.validated.body));
});

const deleteUser = asyncHandler(async (req, res) => {
  res.json(await service.deleteUser(req.user, parseId(req.params.id)));
});

const blockUser = asyncHandler(async (req, res) => {
  res.json(await service.setStatus(req.user, parseId(req.params.id), 'blocked'));
});

const unblockUser = asyncHandler(async (req, res) => {
  res.json(await service.setStatus(req.user, parseId(req.params.id), 'active'));
});

const listAdmins = asyncHandler(async (req, res) => {
  res.json(await service.listAdmins());
});

const tickets = asyncHandler(async (req, res) => {
  res.json(await supportService.adminList({ ...req.query, adminId: req.user.id }));
});

const ticketStats = asyncHandler(async (req, res) => {
  res.json(await supportService.adminStats());
});

const getTicket = asyncHandler(async (req, res) => {
  res.json(await supportService.getTicket(req.user, parseId(req.params.id)));
});

const ticketMessages = asyncHandler(async (req, res) => {
  res.json(await supportService.getMessages(req.user, parseId(req.params.id), req.query));
});

const addTicketMessage = asyncHandler(async (req, res) => {
  res.status(201).json(await supportService.addMessage(
    req.user,
    parseId(req.params.id),
    req.validated.body.message
  ));
});

const updateTicket = asyncHandler(async (req, res) => {
  res.json(await supportService.updateTicket(req.user, parseId(req.params.id), req.validated.body));
});

const markTicketRead = asyncHandler(async (req, res) => {
  res.json(await supportService.markRead(req.user, parseId(req.params.id)));
});

const deleteTicket = asyncHandler(async (req, res) => {
  res.json(await supportService.deleteTicket(req.user, parseId(req.params.id)));
});

module.exports = {
  stats,
  analytics,
  listUsers,
  userOptions,
  createUser,
  getUser,
  updateUser,
  deleteUser,
  blockUser,
  unblockUser,
  listAdmins,
  tickets,
  ticketStats,
  getTicket,
  ticketMessages,
  addTicketMessage,
  updateTicket,
  markTicketRead,
  deleteTicket
};
