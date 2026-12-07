require('dotenv').config();
const app = require('./app');
const { sequelize } = require('./models');

const PORT = Number(process.env.PORT || 8001);

async function startServer() {
  try {
    await sequelize.authenticate();
    console.log('[auth-service] MySQL connection established (auth_db)');

    app.listen(PORT, () => {
      console.log(`[auth-service] Server running on port ${PORT}`);
    });
  } catch (err) {
    console.error('[auth-service] Startup failed:', err.message);
    process.exit(1);
  }
}

startServer();

