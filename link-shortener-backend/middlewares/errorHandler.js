'use strict';

const { ZodError } = require('zod');
const { ApiError } = require('../utils/errors');

const errorHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);

  if (err instanceof ApiError) {
    return res.status(err.status).json({
      error: err.message,
      code: err.code,
      ...(err.details ? { details: err.details } : {})
    });
  }

  if (err instanceof ZodError) {
    return res.status(400).json({
      error: 'Ошибка валидации данных',
      code: 'VALIDATION_ERROR',
      details: err.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message
      }))
    });
  }

  if (err.name === 'SequelizeValidationError') {
    return res.status(400).json({
      error: 'Ошибка валидации данных',
      code: 'VALIDATION_ERROR',
      details: err.errors.map((item) => ({ path: item.path, message: item.message }))
    });
  }

  if (err.name === 'SequelizeUniqueConstraintError') {
    return res.status(409).json({
      error: 'Запись с такими данными уже существует',
      code: 'DUPLICATE',
      details: err.errors.map((item) => ({ path: item.path, message: item.message }))
    });
  }

  if (err.name === 'SequelizeForeignKeyConstraintError') {
    return res.status(409).json({
      error: 'Операция нарушает связи между данными',
      code: 'FOREIGN_KEY_CONFLICT'
    });
  }

  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: 'Некорректный JSON в теле запроса',
      code: 'INVALID_JSON'
    });
  }

  console.error(err);

  return res.status(500).json({
    error: 'Внутренняя ошибка сервера',
    code: 'INTERNAL_ERROR'
  });
};

module.exports = errorHandler;
