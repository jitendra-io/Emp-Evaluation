require('dotenv').config();
const express = require('express');
const jwt = require('jsonwebtoken');
const Redis = require('ioredis');
const { createProxyMiddleware } = require('http-proxy-middleware');
const { blockEmployeeEvaluationWrites, errorHandler } = require('@emp-eval/common');

const app = express();
const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');

const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'replace_with_strong_access_secret_min_32_chars';
const INTERNAL_SECRET = process.env.INTERNAL_SECRET || 'replace_with_strong_internal_service_secret';

const PUBLIC_PATHS = ['/api/v1/auth/login', '/api/v1/auth/refresh'];

async function rateLimiter(req, res, next) {
  try {
    const key = `ratelimit:${req.ip}`;
    const count = await redis.incr(key);
    if (count === 1) {
      await redis.expire(key, 60);
    }
    if (count > 120) {
      return res.status(429).json({ error: 'Too many requests' });
    }
    return next();
  } catch {
    return next();
  }
}

async function gatewayAuth(req, res, next) {
  if (PUBLIC_PATHS.includes(req.path)) {
    req.headers['x-internal-secret'] = INTERNAL_SECRET;
    return next();
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: Bearer token required' });
  }

  const token = authHeader.slice(7);
  try {
    const decoded = jwt.verify(token, ACCESS_SECRET);
    if (decoded.jti) {
      const blacklisted = await redis.get(`blacklist:jti:${decoded.jti}`);
      if (blacklisted) {
        return res.status(401).json({ error: 'Unauthorized: token has been revoked' });
      }
    }

    req.user = {
      userId: decoded.sub,
      employeeId: decoded.employeeId || '',
      role: decoded.role,
    };

    req.headers['x-user-id'] = decoded.sub;
    req.headers['x-employee-id'] = decoded.employeeId || '';
    req.headers['x-user-role'] = decoded.role;
    req.headers['x-internal-secret'] = INTERNAL_SECRET;

    return next();
  } catch {
    return res.status(401).json({ error: 'Unauthorized: invalid or expired token' });
  }
}

app.get('/health', (_req, res) => res.json({ status: 'ok', service: 'api-gateway' }));

app.use(rateLimiter);
app.use(gatewayAuth);

app.use('/api/v1/evaluations', blockEmployeeEvaluationWrites);

const routes = [
  { prefix: '/api/v1/auth', target: process.env.AUTH_SERVICE_URL || 'http://localhost:8001' },
  { prefix: '/api/v1/org', target: process.env.ORG_SERVICE_URL || 'http://localhost:8002' },
  { prefix: '/api/v1/evaluations', target: process.env.EVALUATION_SERVICE_URL || 'http://localhost:8003' },
  { prefix: '/api/v1/goals', target: process.env.GOALS_FEEDBACK_SERVICE_URL || 'http://localhost:8004' },
  { prefix: '/api/v1/feedback', target: process.env.GOALS_FEEDBACK_SERVICE_URL || 'http://localhost:8004' },
  { prefix: '/api/v1/pips', target: process.env.GOALS_FEEDBACK_SERVICE_URL || 'http://localhost:8004' },
  { prefix: '/api/v1/audit', target: process.env.AUDIT_SERVICE_URL || 'http://localhost:8005' },
];

for (const { prefix, target } of routes) {
  app.use(
    prefix,
    createProxyMiddleware({
      target,
      changeOrigin: true,
      pathRewrite: (_path, req) => req.originalUrl,
    })
  );
}

app.use(errorHandler);

const PORT = Number(process.env.API_GATEWAY_PORT) || 8000;
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`api-gateway listening on port ${PORT}`);
  });
}

module.exports = app;
