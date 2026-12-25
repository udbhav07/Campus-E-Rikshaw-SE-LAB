const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const admin = require('../firebaseAdmin');
const { server, io } = require('../server');
const User = require('../models/User');
const Ride = require('../models/Ride');

/**
 * Starts the real server on a free port, backed by a temporary in-memory MongoDB.
 */
async function startServer() {
  const mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  // Wait for the unique indexes, otherwise duplicate-key tests can pass or fail by luck.
  await User.init();
  await new Promise((resolve) => server.listen(0, resolve));

  return {
    url: `http://localhost:${server.address().port}`,
    async stop() {
      await io.close(); // also closes the HTTP server
      await mongoose.disconnect();
      await mongo.stop();
    },
  };
}

/**
 * Replaces Firebase with a fake where the token is simply the user's uid.
 * Tokens starting with "bad" are rejected. Returns the fake so tests can inspect it.
 */
function stubFirebase() {
  const fakeAuth = {
    deletedUids: [],
    async verifyIdToken(token) {
      if (token.startsWith('bad')) throw new Error('invalid token');
      return { uid: token, email: `${token}@test.edu`, name: token };
    },
    async createUser({ email }) {
      return { uid: `fb_${email}` };
    },
    async setCustomUserClaims() {},
    async deleteUser(uid) {
      fakeAuth.deletedUids.push(uid);
    },
  };
  // admin.auth is a read-only getter, so a plain assignment would not replace it.
  Object.defineProperty(admin, 'auth', { value: () => fakeAuth, configurable: true });
  return fakeAuth;
}

/** Builds the login header for a user. */
function bearer(uid) {
  return { Authorization: `Bearer ${uid}` };
}

/** Creates a user directly in the database. */
function makeUser({ uid, role = 'PASSENGER', isActive = true }) {
  return User.create({ firebaseUid: uid, email: `${uid}@test.edu`, name: uid, role, isActive });
}

/** Deletes all users and rides. */
async function resetDb() {
  await User.deleteMany();
  await Ride.deleteMany();
}

module.exports = { startServer, stubFirebase, bearer, makeUser, resetDb };
