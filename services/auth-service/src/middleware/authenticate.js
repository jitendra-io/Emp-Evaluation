const { verifyAccessToken } = require('../utils/jwt');
const redis = require('../config/redis');
const { sendError } = require('../utils/response');

async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return sendError(res, 401, 'Access token is required');
    }

    const token = authHeader.slice(7).trim();
    let payload;
    try {
      payload = verifyAccessToken(token);
    } catch (err) {
      return sendError(res, 401, 'Invalid or expired access token');
    }

    if (payload.jti) {
      const isBlacklisted = await redis.get(`denylist:${payload.jti}`);
      if (isBlacklisted) {
        return sendError(res, 401, 'Access token has been revoked');
      }
    }

    req.user = {
      id: payload.sub,
      email: payload.email,
      role: payload.role,
      scopes: payload.scopes || [],
      jti: payload.jti,
      exp: payload.exp,
    };

    return next();
  } catch (err) {
    return next(err);
  }
}

module.exports = authenticate;

