'use strict';

module.exports = (sequelize, DataTypes) => {
  const Click = sequelize.define('Click', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    linkId: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    ip: {
      type: DataTypes.STRING(45),
      allowNull: true
    },
    userAgent: {
      type: DataTypes.TEXT,
      allowNull: true,
      field: 'user_agent'
    },
    referer: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    location: {
      type: DataTypes.JSONB,
      allowNull: true
    },
    device: {
      type: DataTypes.STRING(20),
      allowNull: true
    },
    browser: {
      type: DataTypes.STRING(80),
      allowNull: true
    },
    os: {
      type: DataTypes.STRING(80),
      allowNull: true
    },
    visitorHash: {
      type: DataTypes.STRING(64),
      allowNull: true
    },
    isBot: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false
    },
    isSuspicious: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false
    },
    timestamp: {
      type: DataTypes.BIGINT,
      allowNull: false,
      get() {
        const value = this.getDataValue('timestamp');
        return value === null || value === undefined ? null : Number(value);
      }
    }
  }, {
    tableName: 'clicks',
    timestamps: true,
    underscored: true,
    indexes: [
      { fields: ['link_id'] },
      { fields: ['timestamp'] },
      { fields: ['link_id', 'timestamp'] },
      { fields: ['visitor_hash'] },
      { fields: ['is_bot'] },
      { fields: ['is_suspicious'] }
    ]
  });

  Click.associate = (models) => {
    Click.belongsTo(models.Link, { foreignKey: 'linkId', as: 'link' });
  };

  return Click;
};
