const { Sequelize } = require('sequelize');
const dbConfig = require('../config/database');

const env = process.env.NODE_ENV || 'development';
const config = dbConfig[env];

const sequelize = new Sequelize(config.database, config.username, config.password, config);

const RolePermission = require('./RolePermission')(sequelize);
const User = require('./User')(sequelize);

RolePermission.hasMany(User, { foreignKey: 'roleId', as: 'users' });
User.belongsTo(RolePermission, { foreignKey: 'roleId', as: 'role' });

module.exports = {
  sequelize,
  Sequelize,
  RolePermission,
  User,
};

