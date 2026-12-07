# Employee Evaluation System – Auth Service

Authentication and Role-Based Access Control (RBAC) microservice built with Node.js, Express.js, MySQL 8 (Sequelize 6), and Redis 7.

## Features
- Email & password login with `bcrypt`
- JWT access tokens (15m) with `jti` Redis blacklist on logout
- Refresh tokens (7d) stored as SHA-256 fingerprints in Redis with safe rotation & reuse detection
- 5 RBAC roles (`ADMIN`, `HR`, `MANAGER`, `TL`, `EMPLOYEE`) with JSON `scopes`
- Swagger API docs at `/api-docs`
- Health check at `/health`

## Setup & Installation

```bash
cd services/auth-service
cp .env.example .env
npm install
```

Run database migrations and seed default roles/users:

```bash
npm run migrate
npm run seed
```

Start the service:

```bash
npm run dev   # development
npm start     # production
```

Run tests:

```bash
npm test
```

## Sample Development Credentials
(Created by `npm run seed`, password: `Password@123`)
- **ADMIN**: `admin@company.com`
- **HR**: `hr@company.com`
- **EMPLOYEE**: `employee@company.com`

