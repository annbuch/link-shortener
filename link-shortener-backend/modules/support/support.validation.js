'use strict';

const { z } = require('zod');

const attachmentSchema = z.object({
  name: z.string().trim().min(1).max(255),
  type: z.string().trim().min(1).max(120),
  size: z.number().int().min(1).max(2 * 1024 * 1024),
  data: z.string().regex(/^data:[^;]+;base64,/, 'Некорректный формат файла').max(3 * 1024 * 1024)
});

const attachmentsSchema = z.array(attachmentSchema).max(3).optional();

const createTicketSchema = z.object({
  subject: z.string().trim().min(3, 'Тема должна содержать минимум 3 символа').max(255),
  message: z.string().trim().min(1, 'Введите сообщение').max(5000),
  priority: z.enum(['low', 'normal', 'high']).optional()
});

const messageSchema = z.object({
  message: z.string().trim().max(5000).optional(),
  attachments: attachmentsSchema
}).refine(
  (value) => Boolean(value.message?.length || value.attachments?.length),
  { message: 'Введите сообщение или прикрепите файл' }
);

const updateTicketSchema = z.object({
  subject: z.string().trim().min(3).max(255).optional(),
  status: z.enum(['open', 'pending', 'resolved', 'closed']).optional(),
  priority: z.enum(['low', 'normal', 'high']).optional(),
  assignedAdminId: z.preprocess(
    (value) => {
      if (value === '' || value === null || value === undefined) return null;
      const parsed = Number(value);
      return Number.isFinite(parsed) ? parsed : value;
    },
    z.union([z.number().int().positive(), z.null()])
  ).optional()
});

module.exports = { createTicketSchema, messageSchema, attachmentSchema, attachmentsSchema, updateTicketSchema };
