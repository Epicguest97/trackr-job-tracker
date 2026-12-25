const { Router } = require('express');
const { rateLimit } = require('express-rate-limit');
const validate = require('../middleware/validate');
const requireAuth = require('../middleware/auth');
const { registerSchema, loginSchema } = require('../validators/schemas');
const auth = require('../controllers/authController');
const env = require('../config/env');

const router = Router();

// Slow down brute-force attempts on credential endpoints (disabled in tests).
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 50,
  skip: () => env.nodeEnv === 'test',
  message: { error: { message: 'Too many attempts, please try again later' } },
});

router.post('/register', authLimiter, validate(registerSchema), auth.register);
router.post('/login', authLimiter, validate(loginSchema), auth.login);
router.get('/me', requireAuth, auth.me);

module.exports = router;
