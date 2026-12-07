'use strict';

const validate = (schemas) => (req, res, next) => {
  const validated = {};
  try {
    if (schemas.body) {
      validated.body = schemas.body.parse(req.body ?? {});
      req.body = validated.body;
    }
    if (schemas.query) {
      validated.query = schemas.query.parse(req.query ?? {});
    }
    if (schemas.params) {
      validated.params = schemas.params.parse(req.params ?? {});
    }
  } catch (error) {
    return next(error);
  }
  req.validated = validated;
  next();
};

module.exports = { validate };
