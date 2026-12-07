'use strict';

module.exports = (sequelize, DataTypes) => {
  const Link = sequelize.define('Link', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    userId: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    title: {
      type: DataTypes.STRING(255),
      allowNull: true
    },
    originalUrl: {
      type: DataTypes.TEXT,
      allowNull: false
    },
    shortCode: {
      type: DataTypes.STRING(50),
      allowNull: false,
      unique: true
    },
    alias: {
      type: DataTypes.STRING(100),
      allowNull: true,
      unique: true
    },
    expiresAt: {
      type: DataTypes.BIGINT,
      allowNull: true,
      get() {
        const value = this.getDataValue('expiresAt');
        return value === null || value === undefined ? null : Number(value);
      }
    },
    passwordHash: {
      type: DataTypes.STRING,
      allowNull: true
    },
    groupId: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    utmParams: {
      type: DataTypes.JSONB,
      allowNull: true
    },
    tags: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: []
    },
    clicks: {
      type: DataTypes.INTEGER,
      defaultValue: 0
    },
    maxClicks: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      defaultValue: true
    },
    isFavorite: {
      type: DataTypes.BOOLEAN,
      defaultValue: false
    },
    guestToken: {
      type: DataTypes.STRING(64),
      allowNull: true
    },
    lastAccessedAt: {
      type: DataTypes.BIGINT,
      allowNull: true,
      get() {
        const value = this.getDataValue('lastAccessedAt');
        return value === null || value === undefined ? null : Number(value);
      }
    },
    limitNotifiedAt: {
      type: DataTypes.BIGINT,
      allowNull: true,
      get() {
        const value = this.getDataValue('limitNotifiedAt');
        return value === null || value === undefined ? null : Number(value);
      }
    },
    deletedAt: {
      type: DataTypes.BIGINT,
      allowNull: true,
      field: 'deleted_at',
      get() {
        const value = this.getDataValue('deletedAt');
        return value === null || value === undefined ? null : Number(value);
      }
    }
  }, {
    tableName: 'links',
    timestamps: true,
    underscored: true,
    indexes: [
      { fields: ['user_id'] },
      { fields: ['short_code'], unique: true },
      { fields: ['group_id'] },
      { fields: ['deleted_at'] },
      { fields: ['created_at'] }
    ]
  });

  Link.associate = (models) => {
    Link.belongsTo(models.User, { foreignKey: 'userId', as: 'user' });
    Link.belongsTo(models.Group, { foreignKey: 'groupId', as: 'group' });
    Link.hasMany(models.Click, { foreignKey: 'linkId', as: 'clicksData' });
    Link.hasMany(models.LinkHistory, { foreignKey: 'linkId', as: 'history' });
  };

  return Link;
};
