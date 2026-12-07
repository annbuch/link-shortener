'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await queryInterface.bulkInsert('groups', [
      {
        id: 1,
        user_id: 1,
        name: 'Work',
        description: 'Рабочие ссылки',
        created_at: new Date(),
        updated_at: new Date()
      },
      {
        id: 2,
        user_id: 1,
        name: 'Personal',
        description: 'Личные ссылки',
        created_at: new Date(),
        updated_at: new Date()
      }
    ], {});
    await queryInterface.sequelize.query(
      "SELECT setval(pg_get_serial_sequence('groups', 'id'), COALESCE((SELECT MAX(id) FROM groups), 1), (SELECT COUNT(*) > 0 FROM groups))"
    );
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('groups', null, { truncate: true, restartIdentity: true, cascade: true });
  }
};