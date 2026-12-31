/** Rate limits. Tests get a high limit, so they never have to wait. */
const rateLimit = require('express-rate-limit');
const env = require('../config/env');

const limiter = ({ minutes, limit, testLimit = 1000, message, ...options }) =>
  rateLimit({
    windowMs: minutes * 60 * 1000,
    limit: env.isTest ? testLimit : limit,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message },
    ...options,
  });

/** Counts per signed-in account instead of per address; use after `protect`. */
const accountLimiter = (options) => limiter({ ...options, keyGenerator: (req) => String(req.user._id) });

module.exports = { limiter, accountLimiter };
