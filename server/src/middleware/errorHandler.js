const mongoose = require('mongoose');
const AppError = require('../utils/AppError');
const env = require('../config/env');

function notFound(req, _res, next) {
  next(AppError.notFound(`Route ${req.method} ${req.originalUrl} not found`));
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, _req, res, _next) {
  let error = err;

  if (err instanceof mongoose.Error.CastError) {
    error = AppError.badRequest(`Invalid ${err.path}: ${err.value}`);
  } else if (err instanceof mongoose.Error.ValidationError) {
    const details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
    error = AppError.badRequest('Validation failed', details);
  } else if (err && err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || 'field';
    error = AppError.conflict(`An account with this ${field} already exists`);
  } else if (err && err.type === 'entity.parse.failed') {
    error = AppError.badRequest('Malformed JSON body');
  }

  if (!(error instanceof AppError)) {
    if (env.nodeEnv !== 'test') console.error(err);
    error = new AppError(500, 'Something went wrong on our end');
  }

  const body = { error: { message: error.message } };
  if (error.details) body.error.details = error.details;
  res.status(error.statusCode).json(body);
}

module.exports = { notFound, errorHandler };
