'use strict';

const { asyncHandler } = require('../../utils/asyncHandler');
const { ApiError } = require('../../utils/errors');
const service = require('./links.service');

const parseId = (value) => {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) {
    throw ApiError.badRequest('Некорректный идентификатор ссылки', 'INVALID_ID');
  }
  return id;
};

const list = asyncHandler(async (req, res) => {
  const query = req.validated?.query || req.query;
  res.json(await service.getLinks(req.user, query, req));
});

const create = asyncHandler(async (req, res) => {
  const result = await service.createLink({
    user: req.user,
    req,
    payload: req.validated.body
  });
  res.status(201).json(result.link);
});

const getOne = asyncHandler(async (req, res) => {
  res.json(await service.getLink(req.user, parseId(req.params.id), req));
});

const update = asyncHandler(async (req, res) => {
  res.json(await service.updateLink(req.user, parseId(req.params.id), req.validated.body, req));
});

const remove = asyncHandler(async (req, res) => {
  res.json(await service.softDelete(req.user, parseId(req.params.id)));
});

const restore = asyncHandler(async (req, res) => {
  res.json(await service.restore(req.user, parseId(req.params.id), req));
});

const trash = asyncHandler(async (req, res) => {
  res.json(await service.getTrash(req.user, req));
});

const emptyTrash = asyncHandler(async (req, res) => {
  res.json(await service.emptyTrash(req.user));
});

const activate = asyncHandler(async (req, res) => {
  res.json(await service.setActive(req.user, parseId(req.params.id), true, req));
});

const deactivate = asyncHandler(async (req, res) => {
  res.json(await service.setActive(req.user, parseId(req.params.id), false, req));
});

const favorite = asyncHandler(async (req, res) => {
  res.json(await service.toggleFavorite(req.user, parseId(req.params.id), req));
});

const qr = asyncHandler(async (req, res) => {
  res.json(await service.getQr(req.user, parseId(req.params.id), req));
});

const preview = asyncHandler(async (req, res) => {
  res.json(await service.getPreview(req.user, parseId(req.params.id)));
});

const duplicate = asyncHandler(async (req, res) => {
  res.status(201).json(await service.duplicateLink(req.user, parseId(req.params.id), req));
});

const history = asyncHandler(async (req, res) => {
  res.json(await service.getHistory(req.user, parseId(req.params.id)));
});

const bulkCreate = asyncHandler(async (req, res) => {
  res.status(201).json(await service.bulkCreate(req.user, req, req.validated.body.items));
});

const bulkUpdate = asyncHandler(async (req, res) => {
  res.json(await service.bulkUpdate(req.user, req.validated.body.ids, req.validated.body.updates, req));
});

const bulkDelete = asyncHandler(async (req, res) => {
  res.json(await service.bulkDelete(req.user, req.validated.body.ids));
});

const checkAlias = asyncHandler(async (req, res) => {
  const query = req.validated?.query || req.query;
  res.json(await service.checkAlias(query.alias));
});

module.exports = {
  list,
  create,
  getOne,
  update,
  remove,
  restore,
  trash,
  emptyTrash,
  activate,
  deactivate,
  favorite,
  qr,
  preview,
  duplicate,
  history,
  bulkCreate,
  bulkUpdate,
  bulkDelete,
  checkAlias
};
