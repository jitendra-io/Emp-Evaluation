const Joi = require('joi');

const createUserSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().min(8).required(),
  roleName: Joi.string().valid('ADMIN', 'HR', 'MANAGER', 'TL', 'EMPLOYEE').required(),
});

const updateStatusSchema = Joi.object({
  isActive: Joi.boolean().required(),
});

module.exports = {
  createUserSchema,
  updateStatusSchema,
};

