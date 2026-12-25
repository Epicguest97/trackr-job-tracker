const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const AppError = require('../utils/AppError');

function signToken(user) {
  return jwt.sign({ sub: user.id }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
}

async function register(req, res) {
  const { name, email, password } = req.body;
  if (await User.exists({ email })) throw AppError.conflict('An account with this email already exists');

  const user = await User.create({ name, email, password });
  res.status(201).json({ user, token: signToken(user) });
}

async function login(req, res) {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+password');
  // Same message for unknown email and wrong password so we don't leak which emails exist.
  if (!user || !(await user.comparePassword(password))) {
    throw AppError.unauthorized('Invalid email or password');
  }
  res.json({ user, token: signToken(user) });
}

function me(req, res) {
  res.json({ user: req.user });
}

module.exports = { register, login, me };
