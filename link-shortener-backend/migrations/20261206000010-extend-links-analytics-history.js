'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('users', 'password_reset_token_hash', {
      type: Sequelize.STRING(64),
      allowNull: true
    });
    await queryInterface.addColumn('users', 'password_reset_expires_at', {
      type: Sequelize.BIGINT,
      allowNull: true
    });

    await queryInterface.addColumn('links', 'limit_notified_at', {
      type: Sequelize.BIGINT,
      allowNull: true
    });

    await queryInterface.addColumn('clicks', 'is_bot', {
      type: Sequelize.BOOLEAN,
      allowNull: false,
      defaultValue: false
    });
    await queryInterface.addColumn('clicks', 'is_suspicious', {
      type: Sequelize.BOOLEAN,
      allowNull: false,
      defaultValue: false
    });
    await queryInterface.addIndex('clicks', ['is_bot']);
    await queryInterface.addIndex('clicks', ['is_suspicious']);

    await queryInterface.createTable('link_history', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false
      },
      link_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'links', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      user_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      action: {
        type: Sequelize.STRING(30),
        allowNull: false
      },
      changes: {
        type: Sequelize.JSONB,
        allowNull: true
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.fn('NOW')
      },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.fn('NOW')
      }
    });
    await queryInterface.addIndex('link_history', ['link_id', 'created_at']);
    await queryInterface.addIndex('link_history', ['user_id']);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('link_history');
    await queryInterface.removeIndex('clicks', ['is_suspicious']);
    await queryInterface.removeIndex('clicks', ['is_bot']);
    await queryInterface.removeColumn('clicks', 'is_suspicious');
    await queryInterface.removeColumn('clicks', 'is_bot');
    await queryInterface.removeColumn('links', 'limit_notified_at');
    await queryInterface.removeColumn('users', 'password_reset_expires_at');
    await queryInterface.removeColumn('users', 'password_reset_token_hash');
  }
};
