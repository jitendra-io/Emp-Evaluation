const express = require('express');
const userController = require('../controllers/userController');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const validateRequest = require('../middleware/validateRequest');
const { createUserSchema, updateStatusSchema } = require('../validators/userValidator');

const router = express.Router();

/**
 * @swagger
 * /auth/users:
 *   post:
 *     summary: Create a new user (ADMIN, HR)
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       201: { description: User created }
 *       403: { description: Forbidden }
 *       409: { description: Email already exists }
 */
router.post(
  '/users',
  authenticate,
  authorize('ADMIN', 'HR'),
  validateRequest(createUserSchema),
  userController.createUser
);

/**
 * @swagger
 * /auth/users/{id}/status:
 *   patch:
 *     summary: Activate or deactivate a user (ADMIN, HR)
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200: { description: User status updated }
 *       403: { description: Forbidden }
 *       404: { description: User not found }
 */
router.patch(
  '/users/:id/status',
  authenticate,
  authorize('ADMIN', 'HR'),
  validateRequest(updateStatusSchema),
  userController.updateUserStatus
);

/**
 * @swagger
 * /auth/roles:
 *   get:
 *     summary: List all roles and scopes (ADMIN, HR)
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200: { description: Roles retrieved }
 *       403: { description: Forbidden }
 */
router.get('/roles', authenticate, authorize('ADMIN', 'HR'), userController.listRoles);

module.exports = router;

