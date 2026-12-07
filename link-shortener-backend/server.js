'use strict';

require('dotenv').config();

const http = require('node:http');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const { Server } = require('socket.io');
const swaggerUi = require('swagger-ui-express');

const config = require('./config/env');
const { sequelize } = require('./models');
const { connectMongo, disconnectMongo, isMongoConnected } = require('./mongo/connection');
const { setIo } = require('./utils/realtime');
const { registerSockets } = require('./sockets/register');
const { secretFromEnv } = require('./utils/tokenService');

const authRoutes = require('./modules/auth/auth.routes');
const userRoutes = require('./modules/users/users.routes');
const linkRoutes = require('./modules/links/links.routes');
const groupRoutes = require('./modules/groups/groups.routes');
const analyticsRoutes = require('./modules/analytics/analytics.routes');
const supportRoutes = require('./modules/support/support.routes');
const notificationRoutes = require('./modules/notifications/notifications.routes');
const adminRoutes = require('./modules/admin/admin.routes');
const publicRoutes = require('./modules/public/public.routes');
const redirectRoutes = require('./modules/redirect/redirect.routes');

const usersController = require('./modules/users/users.controller');
const linksService = require('./modules/links/links.service');
const { authenticate } = require('./middlewares/auth');
const errorHandler = require('./middlewares/errorHandler');
const notFound = require('./middlewares/notFound');
const { apiLimiter } = require('./middlewares/rateLimit');
const swaggerSpec = require('./swagger');

const app = express();
const server = http.createServer(app);

app.disable('x-powered-by');
app.set('trust proxy', 1);

const allowedOrigins = config.corsOrigin
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginResourcePolicy: { policy: 'cross-origin' }
}));

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(null, false);
  },
  credentials: true
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: false, limit: '100kb' }));
app.use(morgan(config.isProduction ? 'combined' : 'dev', {
  skip: (req) => req.path === '/health'
}));

app.get('/health', async (req, res) => {
  const mongoConnected = isMongoConnected();
  try {
    await sequelize.authenticate();
    const healthy = mongoConnected;
    res.status(healthy ? 200 : 503).json({
      status: healthy ? 'ok' : 'degraded',
      services: {
        postgres: 'connected',
        mongodb: mongoConnected ? 'connected' : 'disconnected'
      },
      uptime: Math.round(process.uptime())
    });
  } catch (error) {
    res.status(503).json({
      status: 'error',
      services: {
        postgres: 'disconnected',
        mongodb: mongoConnected ? 'connected' : 'disconnected'
      }
    });
  }
});

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
  explorer: true,
  customCss: '.swagger-ui .topbar { display: none }',
  customSiteTitle: 'Click.me API'
}));

const apiRouter = express.Router();
apiRouter.use(apiLimiter);
apiRouter.use('/auth', authRoutes);
apiRouter.use('/users', userRoutes);
apiRouter.use('/links', linkRoutes);
apiRouter.use('/groups', groupRoutes);
apiRouter.use('/analytics', analyticsRoutes);
apiRouter.use('/support', supportRoutes);
apiRouter.use('/notifications', notificationRoutes);
apiRouter.use('/admin', adminRoutes);
apiRouter.use('/public', publicRoutes);
apiRouter.get('/profile', authenticate, usersController.getProfile);

app.use('/api', apiRouter);

app.use('/auth', authRoutes);
app.use('/users', userRoutes);
app.use('/links', linkRoutes);
app.use('/groups', groupRoutes);
app.use('/analytics', analyticsRoutes);
app.get('/profile', authenticate, usersController.getProfile);

app.use('/api', notFound);
app.use('/', redirectRoutes);
app.use(notFound);
app.use(errorHandler);

const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    credentials: true
  },
  maxHttpBufferSize: 10 * 1024 * 1024
});

setIo(io);
registerSockets(io);

const PURGE_INTERVAL_MS = 6 * 60 * 60 * 1000;

const purgeTrash = async () => {
  try {
    const removed = await linksService.purgeOldTrash();
    if (removed) console.log(`Purged ${removed} expired trash links`);
  } catch (error) {
    console.error('Trash purge failed:', error.message);
  }
};

let purgeTimer = null;

const startServer = async () => {
  try {
    await sequelize.authenticate();
    console.log('PostgreSQL connected');

    await connectMongo();

    if (config.dbSync) {
      await sequelize.sync();
      console.log('Sequelize sync completed');
    }

    await purgeTrash();
    purgeTimer = setInterval(purgeTrash, PURGE_INTERVAL_MS);
    purgeTimer.unref();

    server.listen(config.port, '0.0.0.0', () => {
      console.log(`Click.me API on port ${config.port}`);
      console.log('Socket.IO ready');
    });
  } catch (error) {
    console.error('Server startup failed:', error);
    process.exit(1);
  }
};

const shutdown = async (signal) => {
  console.log(`${signal} received, shutting down`);
  if (purgeTimer) clearInterval(purgeTimer);
  io.close();
  server.close(async () => {
    await Promise.allSettled([sequelize.close(), disconnectMongo()]);
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10000).unref();
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('unhandledRejection', (reason) => {
  console.error('Unhandled rejection:', reason);
});

if (!secretFromEnv) {
  console.warn('JWT_SECRET is not set, using a development fallback');
}

startServer();
