const AppError = require('../utils/AppError');

/**
 * Validates req[source] against a Zod schema and replaces it with the parsed
 * (trimmed, coerced, defaulted) value. Express 5 makes req.query a getter, so
 * parsed query params are stored on req.validatedQuery instead.
 */
function validate(schema, source = 'body') {
  return (req, _res, next) => {
    const result = schema.safeParse(req[source] ?? {});
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join('.') || null,
        message: issue.message,
      }));
      return next(AppError.badRequest('Validation failed', details));
    }
    if (source === 'query') req.validatedQuery = result.data;
    else req[source] = result.data;
    return next();
  };
}

module.exports = validate;
