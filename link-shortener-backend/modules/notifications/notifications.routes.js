'use strict';

const express = require('express');
const controller = require('./notifications.controller');
const { authenticate } = require('../../middlewares/auth');

const router = express.Router();

router.use(authenticate);

router.get('/', controller.list);
router.get('/unread-count', controller.unreadCount);
router.post('/read-all', controller.markAllRead);
router.post('/:id/read', controller.markRead);
router.delete('/:id', controller.remove);

module.exports = router;
