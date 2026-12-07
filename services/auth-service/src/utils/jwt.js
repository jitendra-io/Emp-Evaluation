const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');

function getAccessSecret() {
  const secret = process.env.JWT_ACCESS_SECRET;
  if (!secret) throw new Error('JWT_ACCESS_SECRET is not configured');
  return secret;
}

function getRefreshSecret() {
  const secret = process.env.JWT_REFRESH_SECRET;
  if (!secret) throw new Error('JWT_REFRESH_SECRET is not configured');
  return secret;
}

function generateAccessToken(payload) {
  const jti = uuidv4();
  const token = jwt.sign(
    { ...payload, jti },
    getAccessSecret(),
    { expiresIn: process.env.JWT_ACCESS_EXPIRES || '15m' }
  );
  return { token, jti };
}

function generateRefreshToken(payload) {
  const tokenId = uuidv4();
  const token = jwt.sign(
    { ...payload, tokenId },
    getRefreshSecret(),
    { expiresIn: process.env.JWT_REFRESH_EXPIRES || '7d' }
  );
  return { token, tokenId };
}

function verifyAccessToken(token) {
  return jwt.verify(token, getAccessSecret());
}

function verifyRefreshToken(token) {
  return jwt.verify(token, getRefreshSecret());
}

function hashTokenFingerprint(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

module.exports = {
  generateAccessToken,
  generateRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  hashTokenFingerprint,
};

