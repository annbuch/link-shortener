'use strict';

const { ApiError } = require('../utils/errors');

const notFound = (req, res, next) => {
  next(ApiError.notFound(`Маршрут ${req.method} ${req.originalUrl} не найден`, 'ROUTE_NOT_FOUND'));
};

module.exports = notFound;
