const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const AppError = require('../utils/AppError');

async function requireAuth(req, _res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) throw AppError.unauthorized();

  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch {
    throw AppError.unauthorized('Invalid or expired token');
  }

  // Make sure the account still exists (e.g. it wasn't deleted after the token was issued).
  const user = await User.findById(payload.sub);
  if (!user) throw AppError.unauthorized('User no longer exists');

  req.user = user;
  next();
}

module.exports = requireAuth;
