require('dotenv').config();
const http = require('http');
const express = require('express');
const cors = require('cors');
const { Server } = require('socket.io');
const { sequelize } = require('./models');
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const profileRoutes = require('./routes/profile');
const linkRoutes = require('./routes/links');
const groupRoutes = require('./routes/groups');
const analyticsRoutes = require('./routes/analytics');
const redirectRoutes = require('./routes/redirect');
const errorHandler = require('./middlewares/errorHandler');
const { secretFromEnv } = require('./utils/tokenService');
const { registerSockets } = require('./sockets/register');
const { setIo } = require('./utils/realtime');

const swaggerUi = require('swagger-ui-express');
const swaggerSpec = require('./swagger');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  credentials: true
}));
app.use(express.json());

app.get('/health', async (req, res) => {
  try {
    await sequelize.authenticate();

    res.status(200).json({
      status: 'ok',
      service: 'Click.me Backend',
      database: 'connected'
    });
  } catch (error) {
    res.status(503).json({
      status: 'error',
      database: 'disconnected'
    });
  }
});

app.use('/auth', authRoutes);
app.use('/users', userRoutes);
app.use('/profile', profileRoutes);
app.use('/links', linkRoutes);
app.use('/groups', groupRoutes);
app.use('/analytics', analyticsRoutes);

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/links', linkRoutes);
app.use('/api/groups', groupRoutes);
app.use('/api/analytics', analyticsRoutes);

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
  explorer: true,
  customCss: '.swagger-ui .topbar { display: none }',
  customSiteTitle: 'Click.me API Documentation'
}));

app.use('/', redirectRoutes);

app.use(errorHandler);

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
    credentials: true
  }
});
setIo(io);
registerSockets(io);

if (!secretFromEnv) {
  console.warn('ВНИМАНИЕ: JWT_SECRET не задан в .env — используется значение по умолчанию');
}

sequelize.authenticate()
  .then(() => {
    console.log('PostgreSQL connected successfully');
    if (String(process.env.DB_SYNC).toLowerCase() === 'true') {
      console.log('DB_SYNC=true -> выполняю sequelize.sync()');
      return sequelize.sync();
    }
    return null;
  })
  .then(() => {
    server.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
      console.log('Socket.IO ready on the same port');
    });
  })
  .catch(err => {
    console.error('Unable to connect to PostgreSQL:', err.message);
    process.exit(1);
  });