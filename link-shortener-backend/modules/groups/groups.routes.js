'use strict';

const express = require('express');
const controller = require('./groups.controller');
const { authenticate } = require('../../middlewares/auth');
const { validate } = require('../../middlewares/validate');
const { createGroupSchema, updateGroupSchema } = require('./groups.validation');

const router = express.Router();

router.use(authenticate);

router.get('/', controller.list);
router.post('/', validate({ body: createGroupSchema }), controller.create);
router.get('/:id', controller.getOne);
router.put('/:id', validate({ body: updateGroupSchema }), controller.update);
router.delete('/:id', controller.remove);

module.exports = router;
