'use strict';

const express = require('express');
const controller = require('./public.controller');
const { optionalAuth } = require('../../middlewares/auth');
const { validate } = require('../../middlewares/validate');
const { guestLinkLimiter, linkWriteLimiter } = require('../../middlewares/rateLimit');
const { createLinkSchema, aliasQuerySchema } = require('../links/links.validation');
const { shortCodeParamSchema, tokenParamSchema } = require('./public.validation');

const router = express.Router();

router.use(optionalAuth);

router.get('/stats', controller.stats);
router.get('/check-alias', validate({ query: aliasQuerySchema }), controller.checkAlias);
router.get('/resolve/:shortCode', validate({ params: shortCodeParamSchema }), controller.resolve);
router.post('/links', guestLinkLimiter, linkWriteLimiter, validate({ body: createLinkSchema }), controller.createLink);
router.get('/links/:token', validate({ params: tokenParamSchema }), controller.getLink);
router.delete('/links/:token', validate({ params: tokenParamSchema }), controller.removeLink);
router.get('/links/:token/qr', validate({ params: tokenParamSchema }), controller.qr);

module.exports = router;
