'use strict';

const Message = require('../mongo/models/Message');
const { connectMongo, disconnectMongo } = require('../mongo/connection');

module.exports = {
  async up(queryInterface) {
    const exists = await queryInterface.tableExists('messages');
    if (!exists) return;

    const [rows] = await queryInterface.sequelize.query(
      `SELECT m.id, m.ticket_id, m.sender_id, m.sender_role, m.body, m.read_at,
              m.created_at, m.updated_at,
              u.name AS sender_name, u.avatar_url AS sender_avatar_url
         FROM messages m
         LEFT JOIN users u ON u.id = m.sender_id
        ORDER BY m.id ASC`
    );

    if (rows.length) {
      await connectMongo();
      try {
        await Message.collection.bulkWrite(rows.map((row) => ({
          updateOne: {
            filter: { legacyId: Number(row.id) },
            update: {
              $setOnInsert: {
                legacyId: Number(row.id),
                ticketId: Number(row.ticket_id),
                senderId: row.sender_id === null ? null : Number(row.sender_id),
                senderRole: row.sender_role,
                senderName: row.sender_name || null,
                senderAvatarUrl: row.sender_avatar_url || null,
                body: row.body,
                readAt: row.read_at === null ? null : new Date(Number(row.read_at)),
                createdAt: row.created_at ? new Date(row.created_at) : new Date(),
                updatedAt: row.updated_at ? new Date(row.updated_at) : new Date()
              }
            },
            upsert: true
          }
        })), { ordered: false });
      } finally {
        await disconnectMongo();
      }
    }

    await queryInterface.dropTable('messages');
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.createTable('messages', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true
      },
      ticket_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'support_tickets', key: 'id' },
        onDelete: 'CASCADE'
      },
      sender_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'users', key: 'id' },
        onDelete: 'SET NULL'
      },
      sender_role: {
        type: Sequelize.STRING(20),
        allowNull: false,
        defaultValue: 'user'
      },
      body: {
        type: Sequelize.TEXT,
        allowNull: false
      },
      read_at: {
        type: Sequelize.BIGINT,
        allowNull: true
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.NOW
      },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.NOW
      }
    });

    await queryInterface.addIndex('messages', ['ticket_id']);
    await queryInterface.addIndex('messages', ['ticket_id', 'created_at']);
  }
};
