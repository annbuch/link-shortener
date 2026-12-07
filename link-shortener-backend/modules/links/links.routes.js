'use strict';

const express = require('express');
const controller = require('./links.controller');
const { authenticate } = require('../../middlewares/auth');
const { validate } = require('../../middlewares/validate');
const { linkWriteLimiter } = require('../../middlewares/rateLimit');
const {
  createLinkSchema,
  updateLinkSchema,
  listLinksQuerySchema,
  aliasQuerySchema,
  bulkCreateSchema,
  bulkUpdateSchema,
  bulkDeleteSchema
} = require('./links.validation');

const router = express.Router();

router.use(authenticate);

router.get('/trash', controller.trash);
router.delete('/trash', controller.emptyTrash);
router.get('/check-alias', validate({ query: aliasQuerySchema }), controller.checkAlias);
router.get('/', validate({ query: listLinksQuerySchema }), controller.list);
router.post('/', linkWriteLimiter, validate({ body: createLinkSchema }), controller.create);
router.post('/bulk', linkWriteLimiter, validate({ body: bulkCreateSchema }), controller.bulkCreate);
router.put('/bulk', linkWriteLimiter, validate({ body: bulkUpdateSchema }), controller.bulkUpdate);
router.delete('/bulk', validate({ body: bulkDeleteSchema }), controller.bulkDelete);
router.get('/:id/history', controller.history);
router.post('/:id/duplicate', linkWriteLimiter, controller.duplicate);
router.get('/:id', controller.getOne);
router.put('/:id', linkWriteLimiter, validate({ body: updateLinkSchema }), controller.update);
router.delete('/:id', controller.remove);
router.post('/:id/restore', controller.restore);
router.post('/:id/activate', controller.activate);
router.post('/:id/deactivate', controller.deactivate);
router.post('/:id/favorite', controller.favorite);
router.get('/:id/qr', controller.qr);
router.get('/:id/preview', controller.preview);

module.exports = router;
