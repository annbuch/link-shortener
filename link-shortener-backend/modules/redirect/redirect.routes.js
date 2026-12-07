'use strict';

const express = require('express');
const controller = require('./redirect.controller');

const router = express.Router();

router.get('/:shortCode/qr', controller.qr);
router.post('/:shortCode/verify', express.urlencoded({ extended: false }), controller.verify);
router.get('/:shortCode', controller.handleRedirect);

module.exports = router;
