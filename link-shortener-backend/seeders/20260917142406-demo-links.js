'use strict';

const bcrypt = require('bcryptjs');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    const now = Date.now();
    const passwordHash = await bcrypt.hash('secret', 10);
    await queryInterface.bulkInsert('links', [
      {
        id: 1,
        user_id: 1,
        group_id: 1,
        title: 'Google',
        original_url: 'https://google.com',
        short_code: 'goog12',
        alias: 'g',
        expires_at: null,
        password_hash: null,
        utm_params: null,
        tags: JSON.stringify([]),
        clicks: 10,
        max_clicks: null,
        is_active: true,
        is_favorite: false,
        guest_token: null,
        last_accessed_at: null,
        deleted_at: null,
        created_at: new Date(),
        updated_at: new Date()
      },
      {
        id: 2,
        user_id: 1,
        group_id: 2,
        title: 'Instagram',
        original_url: 'https://instagram.com',
        short_code: 'insta3',
        alias: 'insta',
        expires_at: null,
        password_hash: passwordHash,
        utm_params: null,
        tags: JSON.stringify(['social']),
        clicks: 5,
        max_clicks: 100,
        is_active: true,
        is_favorite: true,
        guest_token: null,
        last_accessed_at: null,
        deleted_at: null,
        created_at: new Date(),
        updated_at: new Date()
      },
      {
        id: 3,
        user_id: 2,
        group_id: null,
        title: 'GitHub',
        original_url: 'https://github.com',
        short_code: 'gh5678',
        alias: 'gh',
        expires_at: now + 30 * 24 * 60 * 60 * 1000,
        password_hash: null,
        utm_params: null,
        tags: JSON.stringify(['dev']),
        clicks: 3,
        max_clicks: null,
        is_active: true,
        is_favorite: false,
        guest_token: null,
        last_accessed_at: null,
        deleted_at: null,
        created_at: new Date(),
        updated_at: new Date()
      }
    ], {});
    await queryInterface.sequelize.query(
      "SELECT setval(pg_get_serial_sequence('links', 'id'), COALESCE((SELECT MAX(id) FROM links), 1), (SELECT COUNT(*) > 0 FROM links))"
    );
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('links', null, { truncate: true, restartIdentity: true, cascade: true });
  }
};
