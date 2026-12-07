'use strict';

const { z } = require('zod');

const role = z.enum(['user', 'admin']);
const status = z.enum(['active', 'blocked']);

const createUserSchema = z.object({
  email: z.string().trim().toLowerCase().email('Некорректный email'),
  password: z.string().min(8, 'Пароль должен содержать минимум 8 символов').max(72),
  name: z.string().trim().min(2, 'Имя должно содержать минимум 2 символа').max(80),
  role: role.optional().default('user'),
  status: status.optional().default('active')
});

const updateUserSchema = z.object({
  email: z.string().trim().toLowerCase().email('Некорректный email').optional(),
  name: z.string().trim().min(2).max(80).optional(),
  role: role.optional(),
  status: status.optional()
});

module.exports = { createUserSchema, updateUserSchema };
