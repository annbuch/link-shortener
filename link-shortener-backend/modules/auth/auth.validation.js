'use strict';

const { z } = require('zod');

const email = z.string().trim().toLowerCase().email('Некорректный email');
const password = z.string().min(8, 'Пароль должен содержать минимум 8 символов').max(72);
const name = z.string().trim().min(2, 'Имя должно содержать минимум 2 символа').max(80);

const registerSchema = z.object({
  email,
  password,
  name: name.optional()
});

const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Введите пароль')
});

const refreshSchema = z.object({
  refreshToken: z.string().min(1, 'Требуется refresh-токен')
});

const forgotSchema = z.object({
  email
});

const resetSchema = z.object({
  token: z.string().min(1, 'Требуется токен сброса'),
  newPassword: password
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Введите текущий пароль'),
  newPassword: password
});

module.exports = {
  registerSchema,
  loginSchema,
  refreshSchema,
  forgotSchema,
  resetSchema,
  changePasswordSchema
};
