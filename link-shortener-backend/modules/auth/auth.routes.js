'use strict';

const express = require('express');
const controller = require('./auth.controller');
const { validate } = require('../../middlewares/validate');
const { authLimiter } = require('../../middlewares/rateLimit');
const {
  registerSchema,
  loginSchema,
  refreshSchema,
  forgotSchema,
  resetSchema
} = require('./auth.validation');

const router = express.Router();

router.post('/register', authLimiter, validate({ body: registerSchema }), controller.register);
router.post('/login', authLimiter, validate({ body: loginSchema }), controller.login);
router.post('/refresh', validate({ body: refreshSchema }), controller.refresh);
router.post('/logout', controller.logout);
router.post('/forgot-password', authLimiter, validate({ body: forgotSchema }), controller.forgotPassword);
router.post('/reset-password', authLimiter, validate({ body: resetSchema }), controller.resetPassword);

module.exports = router;
