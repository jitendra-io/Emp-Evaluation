const userService = require('../services/userService');
const { sendSuccess } = require('../utils/response');

async function createUser(req, res, next) {
  try {
    const user = await userService.createUser(req.body);
    return sendSuccess(res, 201, 'User created successfully', user);
  } catch (err) {
    return next(err);
  }
}

async function updateUserStatus(req, res, next) {
  try {
    const result = await userService.updateUserStatus(req.params.id, req.body.isActive);
    return sendSuccess(res, 200, 'User status updated successfully', result);
  } catch (err) {
    return next(err);
  }
}

async function listRoles(_req, res, next) {
  try {
    const roles = await userService.listRoles();
    return sendSuccess(res, 200, 'Roles retrieved successfully', roles);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createUser,
  updateUserStatus,
  listRoles,
};

