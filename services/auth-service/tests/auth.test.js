process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test_access_secret';
process.env.JWT_REFRESH_SECRET = 'test_refresh_secret';
process.env.JWT_ACCESS_EXPIRES = '15m';
process.env.JWT_REFRESH_EXPIRES = '7d';
process.env.BCRYPT_SALT_ROUNDS = '4';

const request = require('supertest');
const bcrypt = require('bcrypt');

// In-memory Sequelize models mock
const mockRolesData = [
  { id: '11111111-1111-4111-8111-111111111111', roleName: 'ADMIN', scopes: ['*'] },
  { id: '22222222-2222-4222-8222-222222222222', roleName: 'HR', scopes: ['users:manage'] },
  { id: '55555555-5555-4555-8555-555555555555', roleName: 'EMPLOYEE', scopes: ['evaluations:read_own'] },
];

let mockUsersData = [];

jest.mock('../src/models', () => ({
  sequelize: { authenticate: jest.fn(async () => {}) },
  RolePermission: {
    findOne: jest.fn(async ({ where }) => mockRolesData.find((r) => r.roleName === where.roleName) || null),
    findAll: jest.fn(async () => mockRolesData),
  },
  User: {
    findOne: jest.fn(async ({ where }) => {
      const u = mockUsersData.find((item) => item.email === where.email);
      if (!u) return null;
      return {
        ...u,
        role: mockRolesData.find((r) => r.id === u.roleId),
        update: async (patch) => Object.assign(u, patch),
      };
    }),
    findByPk: jest.fn(async (id) => {
      const u = mockUsersData.find((item) => item.id === id);
      if (!u) return null;
      const instance = {
        ...u,
        role: mockRolesData.find((r) => r.id === u.roleId),
      };
      instance.update = async (patch) => {
        Object.assign(u, patch);
        Object.assign(instance, patch);
        return instance;
      };
      return instance;
    }),
    create: jest.fn(async (data) => {
      const created = {
        id: `user-${mockUsersData.length + 1}`,
        ...data,
        createdAt: new Date(),
      };
      mockUsersData.push(created);
      return created;
    }),
  },
}));

const app = require('../src/app');

describe('Auth Service API', () => {
  let adminAccessToken;
  let adminRefreshToken;
  let employeeAccessToken;

  beforeAll(async () => {
    const hash = await bcrypt.hash('Password@123', 4);
    mockUsersData = [
      {
        id: 'u-admin-1',
        email: 'admin@company.com',
        passwordHash: hash,
        roleId: '11111111-1111-4111-8111-111111111111',
        isActive: true,
        lastLoginAt: null,
      },
      {
        id: 'u-emp-1',
        email: 'employee@company.com',
        passwordHash: hash,
        roleId: '55555555-5555-4555-8555-555555555555',
        isActive: true,
        lastLoginAt: null,
      },
      {
        id: 'u-inactive-1',
        email: 'inactive@company.com',
        passwordHash: hash,
        roleId: '55555555-5555-4555-8555-555555555555',
        isActive: false,
        lastLoginAt: null,
      },
    ];
  });

  test('GET /health returns 200', async () => {
    const res = await request(app).get('/health');
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
  });

  test('Successful login returns tokens and user info', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@company.com', password: 'Password@123' });

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.accessToken).toBeDefined();
    expect(res.body.data.refreshToken).toBeDefined();
    expect(res.body.data.user.role).toBe('ADMIN');
    expect(res.body.data.user.passwordHash).toBeUndefined();

    adminAccessToken = res.body.data.accessToken;
    adminRefreshToken = res.body.data.refreshToken;
  });

  test('Invalid email or password returns 401', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@company.com', password: 'WrongPassword' });

    expect(res.statusCode).toBe(401);
    expect(res.body.success).toBe(false);
  });

  test('Inactive user login is rejected with 403', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'inactive@company.com', password: 'Password@123' });

    expect(res.statusCode).toBe(403);
    expect(res.body.success).toBe(false);
  });

  test('Refresh-token rotation issues new tokens and rejects reused token', async () => {
    const rotateRes = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: adminRefreshToken });

    expect(rotateRes.statusCode).toBe(200);
    expect(rotateRes.body.data.accessToken).toBeDefined();
    expect(rotateRes.body.data.refreshToken).toBeDefined();

    // Reusing the old refresh token must fail
    const reuseRes = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: adminRefreshToken });

    expect(reuseRes.statusCode).toBe(401);

    // Re-login to get fresh tokens for subsequent tests
    const relogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@company.com', password: 'Password@123' });
    adminAccessToken = relogin.body.data.accessToken;
    adminRefreshToken = relogin.body.data.refreshToken;
  });

  test('User creation (ADMIN) and duplicate email rejection (409)', async () => {
    const createRes = await request(app)
      .post('/api/v1/auth/users')
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({
        email: 'newuser@company.com',
        password: 'Password@123',
        roleName: 'HR',
      });

    expect(createRes.statusCode).toBe(201);
    expect(createRes.body.data.email).toBe('newuser@company.com');

    const dupRes = await request(app)
      .post('/api/v1/auth/users')
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({
        email: 'newuser@company.com',
        password: 'Password@123',
        roleName: 'HR',
      });

    expect(dupRes.statusCode).toBe(409);
  });

  test('Unauthorized role access returns 403', async () => {
    const empLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'employee@company.com', password: 'Password@123' });
    employeeAccessToken = empLogin.body.data.accessToken;

    const res = await request(app)
      .get('/api/v1/auth/roles')
      .set('Authorization', `Bearer ${employeeAccessToken}`);

    expect(res.statusCode).toBe(403);
  });

  test('User activation and deactivation', async () => {
    const deactivateRes = await request(app)
      .patch('/api/v1/auth/users/u-emp-1/status')
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({ isActive: false });

    expect(deactivateRes.statusCode).toBe(200);
    expect(deactivateRes.body.data.isActive).toBe(false);

    const activateRes = await request(app)
      .patch('/api/v1/auth/users/u-emp-1/status')
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({ isActive: true });

    expect(activateRes.statusCode).toBe(200);
    expect(activateRes.body.data.isActive).toBe(true);
  });

  test('Successful logout blacklists access token jti', async () => {
    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${adminAccessToken}`);

    expect(logoutRes.statusCode).toBe(200);

    // Using blacklisted access token must fail with 401
    const protectedRes = await request(app)
      .get('/api/v1/auth/roles')
      .set('Authorization', `Bearer ${adminAccessToken}`);

    expect(protectedRes.statusCode).toBe(401);
  });
});

