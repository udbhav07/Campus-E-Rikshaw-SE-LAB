const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const Ride = require('../models/Ride');
const User = require('../models/User');
const { startServer, stubFirebase, bearer, makeUser, resetDb } = require('./helpers');

const NEW_DRIVER = { email: 'x@y.z', password: 'secret123', name: 'Xavier', phone: '9876543210', license: 'DL-42', vehiclePlate: 'JH-10' };

const DAY_MS = 24 * 60 * 60 * 1000;

let api;
let fakeAuth;

before(async () => {
  fakeAuth = stubFirebase();
  api = await startServer();
});
beforeEach(async () => {
  await resetDb();
  await makeUser({ uid: 'admin', role: 'ADMIN' });
  await makeUser({ uid: 'passenger' });
  fakeAuth.deletedUids.length = 0;
});
after(() => api.stop());

test('passenger → GET /api/admin/drivers → 403', async () => {
  const res = await request(api.url).get('/api/admin/drivers').set(bearer('passenger'));

  assert.strictEqual(res.status, 403);
});

test('admin → GET /api/admin/drivers lists only drivers', async () => {
  await makeUser({ uid: 'd1', role: 'DRIVER' });

  const res = await request(api.url).get('/api/admin/drivers').set(bearer('admin'));

  assert.strictEqual(res.status, 200);
  assert.deepStrictEqual(res.body.map((driver) => driver.firebaseUid), ['d1']);
});

test('only admins can list all rides', async () => {
  const asPassenger = await request(api.url).get('/api/rides/active').set(bearer('passenger'));
  const asAdmin = await request(api.url).get('/api/rides/active').set(bearer('admin'));

  assert.strictEqual(asPassenger.status, 403);
  assert.strictEqual(asAdmin.status, 200);
});

test('register-driver creates DRIVER with Firebase uid', async () => {
  const res = await request(api.url).post('/api/admin/register-driver').set(bearer('admin')).send(NEW_DRIVER);

  assert.strictEqual(res.status, 201);
  assert.strictEqual(res.body.role, 'DRIVER');
  assert.strictEqual(res.body.firebaseUid, 'fb_x@y.z');
});

test('register-driver saves phone, licence and vehicle', async () => {
  await request(api.url).post('/api/admin/register-driver').set(bearer('admin')).send(NEW_DRIVER);

  const driver = await User.findOne({ email: NEW_DRIVER.email });
  assert.strictEqual(driver.phone, '9876543210');
  assert.strictEqual(driver.license, 'DL-42');
  assert.strictEqual(driver.campusId, 'JH-10');
});

test('register-driver without a password → 400', async () => {
  const res = await request(api.url).post('/api/admin/register-driver').set(bearer('admin'))
    .send({ email: 'x@y.z', name: 'Xavier' });

  assert.strictEqual(res.status, 400);
});

test('register-driver rolls back the Firebase user when Mongo fails', async () => {
  await User.create({ firebaseUid: 'old', email: NEW_DRIVER.email, name: 'Old' });

  const res = await request(api.url).post('/api/admin/register-driver').set(bearer('admin')).send(NEW_DRIVER);

  assert.strictEqual(res.status, 409);
  assert.deepStrictEqual(fakeAuth.deletedUids, ['fb_x@y.z']);
});

test('register-driver shows why Firebase rejected the account', async (t) => {
  t.mock.method(fakeAuth, 'createUser', async () => {
    throw Object.assign(new Error('The password must be at least 6 characters.'), { code: 'auth/invalid-password' });
  });

  const res = await request(api.url).post('/api/admin/register-driver').set(bearer('admin')).send(NEW_DRIVER);

  assert.strictEqual(res.status, 400);
  assert.strictEqual(res.body.message, 'The password must be at least 6 characters.');
});

test('toggle suspension flips isActive', async () => {
  const driver = await makeUser({ uid: 'd1', role: 'DRIVER' });

  const res = await request(api.url).put(`/api/admin/drivers/${driver._id}/suspend`).set(bearer('admin'));

  assert.strictEqual(res.status, 200);
  assert.strictEqual(res.body.isActive, false);
});

test('toggle suspension: unknown id → 404, malformed id → 400', async () => {
  const unknown = await request(api.url).put('/api/admin/drivers/64b000000000000000000000/suspend').set(bearer('admin'));
  const malformed = await request(api.url).put('/api/admin/drivers/nope/suspend').set(bearer('admin'));

  assert.strictEqual(unknown.status, 404);
  assert.strictEqual(malformed.status, 400);
});

test('only drivers can be suspended', async () => {
  const admin = await User.findOne({ firebaseUid: 'admin' });

  const res = await request(api.url).put(`/api/admin/drivers/${admin._id}/suspend`).set(bearer('admin'));

  assert.strictEqual(res.status, 404);
});

test('analytics chart covers exactly the last 7 days, including days without rides', async () => {
  const passenger = await User.findOne({ firebaseUid: 'passenger' });
  const point = { type: 'Point', coordinates: [86.44, 23.81] };
  for (const daysAgo of [0, 0, 6, 8]) {
    await Ride.create({
      passengerId: passenger._id,
      pickupLocation: point,
      dropLocation: point,
      status: 'COMPLETED',
      createdAt: new Date(Date.now() - daysAgo * DAY_MS),
    });
  }

  const res = await request(api.url).get('/api/admin/analytics').set(bearer('admin'));

  assert.strictEqual(res.status, 200);
  assert.deepStrictEqual(res.body.chartData.map((day) => day.rides), [1, 0, 0, 0, 0, 0, 2]);
  assert.strictEqual(res.body.totals.totalRides, 4); // the totals still count every ride
});
