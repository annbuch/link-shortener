'use strict';

module.exports = (sequelize, DataTypes) => {
  const SupportTicket = sequelize.define('SupportTicket', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    userId: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    assignedAdminId: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    subject: {
      type: DataTypes.STRING(255),
      allowNull: false
    },
    status: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: 'open',
      validate: { isIn: [['open', 'pending', 'resolved', 'closed']] }
    },
    priority: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: 'normal',
      validate: { isIn: [['low', 'normal', 'high']] }
    },
    lastMessageAt: {
      type: DataTypes.BIGINT,
      allowNull: true,
      get() {
        const value = this.getDataValue('lastMessageAt');
        return value === null || value === undefined ? null : Number(value);
      }
    },
    userUnreadCount: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0
    },
    adminUnreadCount: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0
    }
  }, {
    tableName: 'support_tickets',
    timestamps: true,
    underscored: true,
    indexes: [
      { fields: ['user_id'] },
      { fields: ['status'] },
      { fields: ['last_message_at'] },
      { fields: ['assigned_admin_id'] }
    ]
  });

  SupportTicket.associate = (models) => {
    SupportTicket.belongsTo(models.User, { foreignKey: 'userId', as: 'user' });
    SupportTicket.belongsTo(models.User, { foreignKey: 'assignedAdminId', as: 'assignedAdmin' });
  };

  return SupportTicket;
};
