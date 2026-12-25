process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret';

const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const request = require('supertest');
const createApp = require('../src/app');
const { connectDB, disconnectDB } = require('../src/config/db');

let mongod;

async function startDb() {
  mongod = await MongoMemoryServer.create();
  await connectDB(mongod.getUri());
  await mongoose.connection.syncIndexes();
}

async function stopDb() {
  await disconnectDB();
  if (mongod) await mongod.stop();
}

async function clearDb() {
  const { collections } = mongoose.connection;
  await Promise.all(Object.values(collections).map((c) => c.deleteMany({})));
}

const app = createApp();

async function registerUser(overrides = {}) {
  const body = { name: 'Test User', email: 'test@example.com', password: 'password123', ...overrides };
  const res = await request(app).post('/api/auth/register').send(body);
  return { token: res.body.token, user: res.body.user, res };
}

module.exports = { app, request, startDb, stopDb, clearDb, registerUser };
