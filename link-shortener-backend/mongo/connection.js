'use strict';

const dns = require('node:dns');
const mongoose = require('mongoose');
const config = require('../config/env');

const applyDnsServers = () => {
  const servers = String(config.mongo.dnsServers || '')
    .split(',')
    .map((server) => server.trim())
    .filter(Boolean);

  if (servers.length) {
    dns.setServers(servers);
    console.log(`MongoDB DNS servers: ${servers.join(', ')}`);
  }
};

const connectMongo = async () => {
  if (!config.mongo.uri) {
    throw new Error('MONGO_URI is not configured');
  }

  applyDnsServers();
  mongoose.set('strictQuery', true);

  await mongoose.connect(config.mongo.uri, {
    serverSelectionTimeoutMS: 15000
  });

  const { host, name } = mongoose.connection;
  console.log(`MongoDB connected: ${host}/${name}`);

  mongoose.connection.on('error', (error) => {
    console.error('MongoDB connection error:', error.message);
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('MongoDB disconnected');
  });

  return mongoose.connection;
};

const disconnectMongo = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
};

const isMongoConnected = () => mongoose.connection.readyState === 1;

module.exports = { connectMongo, disconnectMongo, isMongoConnected };
