'use strict';

const express = require('express');
const controller = require('./support.controller');
const { authenticate } = require('../../middlewares/auth');
const { validate } = require('../../middlewares/validate');
const { createTicketSchema, messageSchema, updateTicketSchema } = require('./support.validation');

const router = express.Router();

router.use(authenticate);

router.get('/tickets/unread', controller.unread);
router.get('/tickets', controller.list);
router.post('/tickets', validate({ body: createTicketSchema }), controller.create);
router.get('/tickets/:id/messages', controller.messages);
router.get('/tickets/:id', controller.getOne);
router.post('/tickets/:id/messages', validate({ body: messageSchema }), controller.addMessage);
router.post('/tickets/:id/read', controller.markRead);
router.put('/tickets/:id', validate({ body: updateTicketSchema }), controller.update);
router.delete('/tickets/:id', controller.remove);

module.exports = router;
