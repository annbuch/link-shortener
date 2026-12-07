'use strict';

const express = require('express');
const controller = require('./users.controller');
const { authenticate } = require('../../middlewares/auth');
const { validate } = require('../../middlewares/validate');
const {
  profileSchema,
  settingsSchema,
  passwordSchema,
  deleteAccountSchema
} = require('./users.validation');

const router = express.Router();

router.use(authenticate);

router.get('/me', controller.getProfile);
router.put('/me', validate({ body: profileSchema }), controller.updateProfile);
router.get('/me/stats', controller.getStats);
router.put('/me/password', validate({ body: passwordSchema }), controller.changePassword);
router.get('/me/settings', (req, res) => res.json(req.user.settings || {}));
router.put('/me/settings', validate({ body: settingsSchema }), controller.updateSettings);
router.delete('/me', validate({ body: deleteAccountSchema }), controller.deleteAccount);

module.exports = router;
