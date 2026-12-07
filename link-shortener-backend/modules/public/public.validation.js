'use strict';

const { z } = require('zod');

const shortCodeParamSchema = z.object({
  shortCode: z.string().trim().min(1).max(100)
});

const tokenParamSchema = z.object({
  token: z.string().trim().min(10).max(200)
});

module.exports = { shortCodeParamSchema, tokenParamSchema };
