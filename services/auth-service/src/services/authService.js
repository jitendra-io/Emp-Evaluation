const bcrypt = require('bcrypt');
const { User, RolePermission } = require('../models');
const redis = require('../config/redis');
const {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
  hashTokenFingerprint,
} = require('../utils/jwt');

const REFRESH_TTL_SECONDS = 7 * 24 * 60 * 60;

function createHttpError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

async function login({ email, password }) {
  const user = await User.findOne({
    where: { email },
    include: [{ model: RolePermission, as: 'role' }],
  });

  if (!user) {
    throw createHttpError(401, 'Invalid credentials');
  }

  if (!user.isActive) {
    throw createHttpError(403, 'Account is deactivated');
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    throw createHttpError(401, 'Invalid credentials');
  }

  await user.update({ lastLoginAt: new Date() });

  const roleName = user.role.roleName;
  const scopes = user.role.scopes;

  const { token: accessToken } = generateAccessToken({
    sub: user.id,
    email: user.email,
    role: roleName,
    scopes,
  });

  const { token: refreshToken } = generateRefreshToken({
    sub: user.id,
    role: roleName,
  });

  const fingerprint = hashTokenFingerprint(refreshToken);
  await redis.set(`refresh:${user.id}`, fingerprint, 'EX', REFRESH_TTL_SECONDS);

  return {
    accessToken,
    refreshToken,
    user: {
      id: user.id,
      email: user.email,
      role: roleName,
      scopes,
      isActive: user.isActive,
      lastLoginAt: user.lastLoginAt,
    },
  };
}

async function refresh({ refreshToken }) {
  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    throw createHttpError(401, 'Invalid or expired refresh token');
  }

  const storedFingerprint = await redis.get(`refresh:${payload.sub}`);
  const incomingFingerprint = hashTokenFingerprint(refreshToken);

  if (!storedFingerprint || storedFingerprint !== incomingFingerprint) {
    // Possible token reuse or revoked token: invalidate any active session
    await redis.del(`refresh:${payload.sub}`);
    throw createHttpError(401, 'Refresh token revoked or already used');
  }

  const user = await User.findByPk(payload.sub, {
    include: [{ model: RolePermission, as: 'role' }],
  });

  if (!user || !user.isActive) {
    await redis.del(`refresh:${payload.sub}`);
    throw createHttpError(401, 'User account is inactive or not found');
  }

  const roleName = user.role.roleName;
  const scopes = user.role.scopes;

  const { token: newAccessToken } = generateAccessToken({
    sub: user.id,
    email: user.email,
    role: roleName,
    scopes,
  });

  const { token: newRefreshToken } = generateRefreshToken({
    sub: user.id,
    role: roleName,
  });

  const newFingerprint = hashTokenFingerprint(newRefreshToken);
  await redis.set(`refresh:${user.id}`, newFingerprint, 'EX', REFRESH_TTL_SECONDS);

  return {
    accessToken: newAccessToken,
    refreshToken: newRefreshToken,
  };
}

async function logout({ userId, jti, exp }) {
  await redis.del(`refresh:${userId}`);

  if (jti && exp) {
    const ttl = Math.max(1, exp - Math.floor(Date.now() / 1000));
    await redis.set(`denylist:${jti}`, '1', 'EX', ttl);
  }
}

module.exports = {
  login,
  refresh,
  logout,
};

