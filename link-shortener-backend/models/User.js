'use strict';

module.exports = (sequelize, DataTypes) => {
  const User = sequelize.define('User', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    email: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
      validate: { isEmail: true }
    },
    passwordHash: {
      type: DataTypes.STRING,
      allowNull: false
    },
    name: {
      type: DataTypes.STRING,
      allowNull: false
    },
    role: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: 'user',
      validate: { isIn: [['user', 'admin']] }
    },
    status: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: 'active',
      validate: { isIn: [['active', 'blocked']] }
    },
    avatarUrl: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    refreshToken: {
      type: DataTypes.STRING(255),
      allowNull: true
    },
    lastLoginAt: {
      type: DataTypes.BIGINT,
      allowNull: true,
      get() {
        const value = this.getDataValue('lastLoginAt');
        return value === null || value === undefined ? null : Number(value);
      }
    },
    isVerified: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true
    },
    settings: {
      type: DataTypes.JSONB,
      defaultValue: { language: 'ru', timezone: 'Europe/Minsk', notifications: true }
    },
    passwordResetTokenHash: {
      type: DataTypes.STRING(64),
      allowNull: true
    },
    passwordResetExpiresAt: {
      type: DataTypes.BIGINT,
      allowNull: true,
      get() {
        const value = this.getDataValue('passwordResetExpiresAt');
        return value === null || value === undefined ? null : Number(value);
      }
    }
  }, {
    tableName: 'users',
    timestamps: true,
    underscored: true,
    defaultScope: {
      attributes: { exclude: ['passwordHash', 'refreshToken', 'passwordResetTokenHash'] }
    },
    scopes: {
      withSecrets: { attributes: {} }
    }
  });

  User.associate = (models) => {
    User.hasMany(models.Link, { foreignKey: 'userId', as: 'links' });
    User.hasMany(models.Group, { foreignKey: 'userId', as: 'groups' });
    User.hasMany(models.SupportTicket, { foreignKey: 'userId', as: 'tickets' });
    User.hasMany(models.SupportTicket, { foreignKey: 'assignedAdminId', as: 'assignedTickets' });
    User.hasMany(models.Notification, { foreignKey: 'userId', as: 'notifications' });
    User.hasMany(models.LinkHistory, { foreignKey: 'userId', as: 'linkHistory' });
  };

  return User;
};
