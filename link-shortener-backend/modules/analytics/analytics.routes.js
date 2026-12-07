'use strict';

const express = require('express');
const controller = require('./analytics.controller');
const { authenticate } = require('../../middlewares/auth');

const router = express.Router();

router.use(authenticate);

router.get('/overview', controller.overview);
router.get('/links/:id/clicks', controller.linkClicks);
router.get('/links/:id/export', controller.exportLink);
router.get('/links/:id', controller.linkAnalytics);
router.get('/export/links', controller.exportLinks);

module.exports = router;
