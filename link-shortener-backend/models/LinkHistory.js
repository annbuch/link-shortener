'use strict';

module.exports = (sequelize, DataTypes) => {
  const LinkHistory = sequelize.define('LinkHistory', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    linkId: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    userId: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    action: {
      type: DataTypes.STRING(30),
      allowNull: false
    },
    changes: {
      type: DataTypes.JSONB,
      allowNull: true
    }
  }, {
    tableName: 'link_history',
    timestamps: true,
    underscored: true,
    updatedAt: false,
    indexes: [
      { fields: ['link_id', 'created_at'] },
      { fields: ['user_id'] }
    ]
  });

  LinkHistory.associate = (models) => {
    LinkHistory.belongsTo(models.Link, { foreignKey: 'linkId', as: 'link' });
    LinkHistory.belongsTo(models.User, { foreignKey: 'userId', as: 'user' });
  };

  return LinkHistory;
};
