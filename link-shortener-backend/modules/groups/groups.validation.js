'use strict';

const { z } = require('zod');

const color = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Цвет должен быть в формате #RRGGBB').nullable().optional();

const createGroupSchema = z.object({
  name: z.string().trim().min(1, 'Название группы обязательно').max(80),
  description: z.string().trim().max(500).optional().default(''),
  color
});

const updateGroupSchema = createGroupSchema.partial();

module.exports = { createGroupSchema, updateGroupSchema };
