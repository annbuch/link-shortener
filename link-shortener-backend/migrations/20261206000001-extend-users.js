'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('users', 'status', {
      type: Sequelize.STRING(20),
      allowNull: false,
      defaultValue: 'active'
    });
    await queryInterface.addColumn('users', 'avatar_url', {
      type: Sequelize.TEXT,
      allowNull: true
    });
    await queryInterface.addIndex('users', ['status']);
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('users', ['status']);
    await queryInterface.removeColumn('users', 'avatar_url');
    await queryInterface.removeColumn('users', 'status');
  }
};
