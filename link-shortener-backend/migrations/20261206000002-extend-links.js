'use strict';

const bcrypt = require('bcryptjs');

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.renameColumn('links', 'password', 'password_hash');
    await queryInterface.changeColumn('links', 'password_hash', {
      type: Sequelize.STRING(255),
      allowNull: true
    });
    await queryInterface.sequelize.query(
      'ALTER TABLE "links" ALTER COLUMN "user_id" DROP NOT NULL'
    );
    await queryInterface.addColumn('links', 'title', {
      type: Sequelize.STRING(255),
      allowNull: true
    });
    await queryInterface.addColumn('links', 'is_favorite', {
      type: Sequelize.BOOLEAN,
      allowNull: false,
      defaultValue: false
    });
    await queryInterface.addColumn('links', 'tags', {
      type: Sequelize.JSONB,
      allowNull: false,
      defaultValue: []
    });
    await queryInterface.addColumn('links', 'guest_token', {
      type: Sequelize.STRING(64),
      allowNull: true
    });
    await queryInterface.addColumn('links', 'last_accessed_at', {
      type: Sequelize.BIGINT,
      allowNull: true
    });
    await queryInterface.addIndex('links', ['deleted_at']);
    await queryInterface.addIndex('links', ['created_at']);
    await queryInterface.addIndex('links', ['is_favorite']);

    const [rows] = await queryInterface.sequelize.query(
      'SELECT id, password_hash FROM links WHERE password_hash IS NOT NULL'
    );
    for (const row of rows) {
      if (!String(row.password_hash).startsWith('$2')) {
        const hash = await bcrypt.hash(String(row.password_hash), 10);
        await queryInterface.sequelize.query(
          'UPDATE links SET password_hash = ? WHERE id = ?',
          { replacements: [hash, row.id] }
        );
      }
    }
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('links', ['is_favorite']);
    await queryInterface.removeIndex('links', ['created_at']);
    await queryInterface.removeIndex('links', ['deleted_at']);
    await queryInterface.removeColumn('links', 'last_accessed_at');
    await queryInterface.removeColumn('links', 'guest_token');
    await queryInterface.removeColumn('links', 'tags');
    await queryInterface.removeColumn('links', 'is_favorite');
    await queryInterface.removeColumn('links', 'title');
    await queryInterface.sequelize.query(
      'ALTER TABLE "links" ALTER COLUMN "user_id" SET NOT NULL'
    );
    await queryInterface.renameColumn('links', 'password_hash', 'password');
  }
};
