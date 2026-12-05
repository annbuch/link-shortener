'use strict';

const dns = require('dns');
const mongoose = require('mongoose');

function applyDnsServers() {
  const servers = String(process.env.DNS_SERVERS || '')
    .split(',')
    .map((server) => server.trim())
    .filter(Boolean);

  if (servers.length > 0) {
    dns.setServers(servers);
    console.log(`DNS for Node: ${servers.join(', ')}`);
  }
}

async function connectDB(uri = process.env.MONGO_URI) {
  if (!uri) {
    throw new Error(
      'MONGO_URI не задан. Скопируйте .env.example в .env и вставьте строку подключения MongoDB Atlas.'
    );
  }

  applyDnsServers();
  mongoose.set('strictQuery', true);

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 15000
  });

  const { host, name } = mongoose.connection;
  console.log(`MongoDB connected: ${host}/${name}`);

  mongoose.connection.on('error', (err) => {
    console.error('MongoDB connection error:', err.message);
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('MongoDB disconnected');
  });

  return mongoose.connection;
}

module.exports = connectDB;
