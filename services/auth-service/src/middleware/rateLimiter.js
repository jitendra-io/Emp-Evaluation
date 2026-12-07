const rateLimit = require('express-rate-limit');
const { sendError } = require('../utils/response');

const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'test' ? 1000 : 20,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    return sendError(res, 429, 'Too many requests, please try again later');
  },
});

module.exports = {
  authRateLimiter,
};

