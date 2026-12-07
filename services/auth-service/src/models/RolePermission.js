const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const RolePermission = sequelize.define(
    'RolePermission',
    {
      id: {
        type: DataTypes.UUID,
        primaryKey: true,
        defaultValue: DataTypes.UUIDV4,
      },
      roleName: {
        type: DataTypes.ENUM('ADMIN', 'HR', 'MANAGER', 'TL', 'EMPLOYEE'),
        allowNull: false,
        unique: true,
      },
      scopes: {
        type: DataTypes.JSON,
        allowNull: false,
      },
    },
    {
      tableName: 'role_permissions',
      timestamps: true,
      underscored: true,
    }
  );

  return RolePermission;
};

