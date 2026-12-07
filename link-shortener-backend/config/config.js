
require('dotenv').config();

const localConfig = {
  username: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASS || 'postgres',
  database: process.env.DB_NAME || 'clickme_dev',
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT) || 5432,
  dialect: 'postgres',
  logging: false
};

const productionConfig = {
  use_env_variable: 'DATABASE_URL_UNPOOLED',
  dialect: 'postgres',
  dialectOptions: {
    ssl: {
      require: true,
      rejectUnauthorized: false
    }
  },
  logging: false
};

module.exports = {
  development: {
    ...localConfig
  },

  test: {
    ...localConfig
  },

  production: {
    ...productionConfig
  }
};
