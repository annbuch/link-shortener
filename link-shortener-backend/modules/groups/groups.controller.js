'use strict';

const { asyncHandler } = require('../../utils/asyncHandler');
const { ApiError } = require('../../utils/errors');
const service = require('./groups.service');

const parseId = (value) => {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) {
    throw ApiError.badRequest('Некорректный идентификатор группы', 'INVALID_ID');
  }
  return id;
};

const list = asyncHandler(async (req, res) => {
  res.json(await service.list(req.user));
});

const create = asyncHandler(async (req, res) => {
  res.status(201).json(await service.create(req.user, req.validated.body));
});

const getOne = asyncHandler(async (req, res) => {
  res.json(await service.getOne(req.user, parseId(req.params.id), req));
});

const update = asyncHandler(async (req, res) => {
  res.json(await service.update(req.user, parseId(req.params.id), req.validated.body));
});

const remove = asyncHandler(async (req, res) => {
  res.json(await service.remove(req.user, parseId(req.params.id)));
});

module.exports = { list, create, getOne, update, remove };
