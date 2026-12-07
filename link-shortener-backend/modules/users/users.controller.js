'use strict';

const { asyncHandler } = require('../../utils/asyncHandler');
const usersService = require('./users.service');

const getProfile = asyncHandler(async (req, res) => {
  res.json(await usersService.getProfile(req.user));
});

const updateProfile = asyncHandler(async (req, res) => {
  res.json(await usersService.updateProfile(req.user, req.validated.body));
});

const updateSettings = asyncHandler(async (req, res) => {
  res.json(await usersService.updateSettings(req.user, req.validated.body));
});

const changePassword = asyncHandler(async (req, res) => {
  res.json(await usersService.changePassword(req.user, req.validated.body));
});

const deleteAccount = asyncHandler(async (req, res) => {
  res.json(await usersService.deleteAccount(req.user, req.validated.body));
});

const getStats = asyncHandler(async (req, res) => {
  res.json(await usersService.buildStats(req.user.id));
});

module.exports = {
  getProfile,
  updateProfile,
  updateSettings,
  changePassword,
  deleteAccount,
  getStats
};
