'use strict';

const { z } = require('zod');

const optionalInt = z.preprocess(
  (value) => {
    if (value === '' || value === null || value === undefined) return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : value;
  },
  z.union([z.number().int().positive(), z.null()])
);

const optionalCount = z.preprocess(
  (value) => {
    if (value === '' || value === null || value === undefined) return undefined;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : value;
  },
  z.number().int().min(0).optional()
);

const optionalDate = z.preprocess(
  (value) => {
    if (value === '' || value === null || value === undefined) return null;
    return value;
  },
  z.union([z.string().min(1), z.number(), z.null()])
);

const tags = z.array(z.string().trim().min(1).max(30)).max(10).optional();

const createLinkSchema = z.object({
  originalUrl: z.string().trim().min(1, 'Укажите ссылку').max(4000),
  title: z.string().trim().max(255).nullable().optional(),
  alias: z.string().trim().max(50).nullable().optional(),
  groupId: optionalInt.optional(),
  expiresAt: optionalDate.optional(),
  password: z.string().min(1).max(72).nullable().optional(),
  maxClicks: optionalInt.optional(),
  tags,
  utmParams: z.record(z.string(), z.string().max(200)).nullable().optional(),
  isFavorite: z.boolean().optional(),
  isActive: z.boolean().optional()
});

const updateLinkSchema = createLinkSchema.partial().extend({
  clearPassword: z.boolean().optional()
});

const listLinksQuerySchema = z.object({
  search: z.string().trim().max(200).optional(),
  userId: z.union([z.literal('none'), z.string().regex(/^\d+$/)]).optional(),
  groupId: z.string().optional(),
  status: z.enum(['all', 'active', 'inactive', 'expired', 'exhausted']).optional(),
  sort: z.enum(['newest', 'oldest', 'clicks', 'title', 'lastAccessed']).optional(),
  favorite: z.enum(['true', 'false']).optional(),
  tag: z.string().trim().max(30).optional(),
  tags: z.string().trim().max(500).optional(),
  hasPassword: z.enum(['true', 'false']).optional(),
  clicksFrom: optionalCount,
  clicksTo: optionalCount,
  createdFrom: z.string().trim().min(1).max(40).optional(),
  createdTo: z.string().trim().min(1).max(40).optional(),
  page: z.string().optional(),
  limit: z.string().optional()
});

const bulkCreateSchema = z.object({
  items: z.array(createLinkSchema).min(1, 'Добавьте хотя бы одну ссылку').max(500)
});

const bulkUpdateSchema = z.object({
  ids: z.array(z.coerce.number().int().positive()).min(1).max(500),
  updates: updateLinkSchema
});

const bulkDeleteSchema = z.object({
  ids: z.array(z.coerce.number().int().positive()).min(1).max(500)
});

const aliasQuerySchema = z.object({
  alias: z.string().trim().min(1).max(50)
});

module.exports = {
  createLinkSchema,
  updateLinkSchema,
  listLinksQuerySchema,
  aliasQuerySchema,
  bulkCreateSchema,
  bulkUpdateSchema,
  bulkDeleteSchema
};
