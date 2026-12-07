'use strict';

const TABLES = [
  'users',
  'groups',
  'links',
  'clicks',
  'support_tickets',
  'messages',
  'notifications'
];

module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.query(
      'ALTER TABLE "links" DROP CONSTRAINT IF EXISTS "links_user_id_fkey1"'
    );
    await queryInterface.sequelize.query(
      'ALTER TABLE "links" ALTER COLUMN "user_id" DROP NOT NULL'
    );

    for (const table of TABLES) {
      await queryInterface.sequelize.query(
        `SELECT setval(
          pg_get_serial_sequence('"${table}"', 'id'),
          COALESCE((SELECT MAX(id) FROM "${table}"), 1),
          (SELECT COUNT(*) > 0 FROM "${table}")
        )`
      );
    }
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query(
      'ALTER TABLE "links" ALTER COLUMN "user_id" SET NOT NULL'
    );
  }
};
