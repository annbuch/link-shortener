'use strict';

const express = require('express');
const controller = require('./admin.controller');
const { authenticate, requireAdmin } = require('../../middlewares/auth');
const { validate } = require('../../middlewares/validate');
const { createUserSchema, updateUserSchema } = require('./admin.validation');
const { messageSchema, updateTicketSchema } = require('../support/support.validation');

const router = express.Router();

router.use(authenticate, requireAdmin);

router.get('/stats', controller.stats);
router.get('/analytics', controller.analytics);

router.get('/users', controller.listUsers);
router.get('/users/options', controller.userOptions);
router.post('/users', validate({ body: createUserSchema }), controller.createUser);
router.get('/admins', controller.listAdmins);
router.get('/users/:id', controller.getUser);
router.put('/users/:id', validate({ body: updateUserSchema }), controller.updateUser);
router.delete('/users/:id', controller.deleteUser);
router.post('/users/:id/block', controller.blockUser);
router.post('/users/:id/unblock', controller.unblockUser);

router.get('/tickets/stats', controller.ticketStats);
router.get('/tickets', controller.tickets);
router.get('/tickets/:id/messages', controller.ticketMessages);
router.get('/tickets/:id', controller.getTicket);
router.post('/tickets/:id/messages', validate({ body: messageSchema }), controller.addTicketMessage);
router.post('/tickets/:id/read', controller.markTicketRead);
router.put('/tickets/:id', validate({ body: updateTicketSchema }), controller.updateTicket);
router.delete('/tickets/:id', controller.deleteTicket);

module.exports = router;
