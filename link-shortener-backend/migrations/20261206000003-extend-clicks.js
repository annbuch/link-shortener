'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('clicks', 'device', {
      type: Sequelize.STRING(20),
      allowNull: true
    });
    await queryInterface.addColumn('clicks', 'browser', {
      type: Sequelize.STRING(80),
      allowNull: true
    });
    await queryInterface.addColumn('clicks', 'os', {
      type: Sequelize.STRING(80),
      allowNull: true
    });
    await queryInterface.addColumn('clicks', 'visitor_hash', {
      type: Sequelize.STRING(64),
      allowNull: true
    });
    await queryInterface.addIndex('clicks', ['link_id', 'timestamp']);
    await queryInterface.addIndex('clicks', ['visitor_hash']);
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('clicks', ['visitor_hash']);
    await queryInterface.removeIndex('clicks', ['link_id', 'timestamp']);
    await queryInterface.removeColumn('clicks', 'visitor_hash');
    await queryInterface.removeColumn('clicks', 'os');
    await queryInterface.removeColumn('clicks', 'browser');
    await queryInterface.removeColumn('clicks', 'device');
  }
};
