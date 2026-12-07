'use strict';

const { z } = require('zod');

const avatarSchema = z.preprocess(
  (value) => (value === '' ? null : value),
  z.string().trim().nullable().optional().refine(
    (value) => !value
      || /^data:image\/(png|jpe?g|webp|gif);base64,[a-z0-9+/=]+$/i.test(value)
      || /^https?:\/\//i.test(value),
    'Некорректный формат аватара'
  ).refine(
    (value) => !value
      || (value.startsWith('data:image/') ? value.length <= 3_000_000 : value.length <= 2000),
    'Аватар слишком большой'
  )
);

const profileSchema = z.object({
  name: z.string().trim().min(2, 'Имя должно содержать минимум 2 символа').max(80).optional(),
  email: z.string().trim().toLowerCase().email('Некорректный email').optional(),
  avatarUrl: avatarSchema
});

const settingsSchema = z.object({
  language: z.enum(['ru', 'en']).optional(),
  timezone: z.string().trim().min(1).max(64).optional(),
  notifications: z.boolean().optional()
});

const passwordSchema = z.object({
  currentPassword: z.string().min(1, 'Введите текущий пароль'),
  newPassword: z.string().min(8, 'Новый пароль должен содержать минимум 8 символов').max(72)
});

const deleteAccountSchema = z.object({
  password: z.string().min(1, 'Введите пароль для подтверждения')
});

module.exports = { profileSchema, settingsSchema, passwordSchema, deleteAccountSchema };
