const authService = require('../services/authService');
const { sendSuccess } = require('../utils/response');

async function login(req, res, next) {
  try {
    const result = await authService.login(req.body);
    return sendSuccess(res, 200, 'Login successful', result);
  } catch (err) {
    return next(err);
  }
}

async function refresh(req, res, next) {
  try {
    const result = await authService.refresh(req.body);
    return sendSuccess(res, 200, 'Token refreshed successfully', result);
  } catch (err) {
    return next(err);
  }
}

async function logout(req, res, next) {
  try {
    await authService.logout({
      userId: req.user.id,
      jti: req.user.jti,
      exp: req.user.exp,
    });
    return sendSuccess(res, 200, 'Logged out successfully', {});
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  login,
  refresh,
  logout,
};

