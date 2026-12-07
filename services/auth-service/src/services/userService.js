const bcrypt = require('bcrypt');
const { User, RolePermission } = require('../models');
const redis = require('../config/redis');

function createHttpError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

async function createUser({ email, password, roleName }) {
  const existing = await User.findOne({ where: { email } });
  if (existing) {
    throw createHttpError(409, 'Email already exists');
  }

  const role = await RolePermission.findOne({ where: { roleName } });
  if (!role) {
    throw createHttpError(400, `Invalid role: ${roleName}`);
  }

  const saltRounds = Number(process.env.BCRYPT_SALT_ROUNDS || 12);
  const passwordHash = await bcrypt.hash(password, saltRounds);

  const user = await User.create({
    email,
    passwordHash,
    roleId: role.id,
    isActive: true,
  });

  return {
    id: user.id,
    email: user.email,
    role: role.roleName,
    scopes: role.scopes,
    isActive: user.isActive,
    createdAt: user.createdAt,
  };
}

async function updateUserStatus(userId, isActive) {
  const user = await User.findByPk(userId);
  if (!user) {
    throw createHttpError(404, 'User not found');
  }

  await user.update({ isActive });

  if (!isActive) {
    await redis.del(`refresh:${user.id}`);
  }

  return {
    id: user.id,
    email: user.email,
    isActive: user.isActive,
  };
}

async function listRoles() {
  const roles = await RolePermission.findAll({
    attributes: ['id', 'roleName', 'scopes'],
    order: [['roleName', 'ASC']],
  });
  return roles;
}

module.exports = {
  createUser,
  updateUserStatus,
  listRoles,
};

