const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const User = require('../models/User');
const { startServer, stubFirebase, bearer, makeUser, resetDb } = require('./helpers');

let api;

before(async () => {
  stubFirebase();
  api = await startServer();
});
beforeEach(resetDb);
after(() => api.stop());

test('no token → 401', async () => {
  const res = await request(api.url).get('/api/user/me');

  assert.strictEqual(res.status, 401);
  assert.strictEqual(res.body.success, false);
});

test('expired/invalid token → 401', async () => {
  const res = await request(api.url).get('/api/user/me').set(bearer('bad1'));

  assert.strictEqual(res.status, 401);
});

test('first request auto-creates PASSENGER', async () => {
  const res = await request(api.url).get('/api/user/me').set(bearer('newbie'));

  assert.strictEqual(res.status, 200);
  assert.strictEqual(res.body.role, 'PASSENGER');
  assert.strictEqual(res.body.email, 'newbie@test.edu');
});

test('simultaneous first requests create one user and all succeed', async () => {
  const requests = [1, 2, 3, 4, 5].map(() =>
    request(api.url).get('/api/user/me').set(bearer('newbie')));
  const responses = await Promise.all(requests);

  assert.deepStrictEqual(responses.map((res) => res.status), [200, 200, 200, 200, 200]);
  assert.strictEqual(await User.countDocuments(), 1);
});

test('email already used by another account → 409', async () => {
  await User.create({ firebaseUid: 'someone-else', email: 'newbie@test.edu', name: 'Other' });

  const res = await request(api.url).get('/api/user/me').set(bearer('newbie'));

  assert.strictEqual(res.status, 409);
});

test('suspended user → 403', async () => {
  await makeUser({ uid: 'd1', role: 'DRIVER', isActive: false });

  const res = await request(api.url).get('/api/user/me').set(bearer('d1'));

  assert.strictEqual(res.status, 403);
  assert.strictEqual(res.body.message, 'Account suspended');
});

test('PUT /api/user/me changes only the caller, and ignores role', async () => {
  await makeUser({ uid: 'p1' });
  await makeUser({ uid: 'p2' });

  const res = await request(api.url).put('/api/user/me').set(bearer('p1'))
    .send({ name: 'New Name', campusId: '21BCS001', role: 'ADMIN' });

  assert.strictEqual(res.status, 200);
  assert.strictEqual(res.body.name, 'New Name');
  assert.strictEqual(res.body.campusId, '21BCS001');
  assert.strictEqual(res.body.role, 'PASSENGER');
  const otherUser = await User.findOne({ firebaseUid: 'p2' });
  assert.strictEqual(otherUser.name, 'p2');
});

test('PUT /api/user/me with an empty name → 400', async () => {
  const res = await request(api.url).put('/api/user/me').set(bearer('p1')).send({ name: '  ' });

  assert.strictEqual(res.status, 400);
});

test('old open routes are gone → 404', async () => {
  const verify = await request(api.url).post('/api/auth/verify').set(bearer('p1'));
  const sync = await request(api.url).post('/api/user/sync').set(bearer('p1'));

  assert.strictEqual(verify.status, 404);
  assert.strictEqual(sync.status, 404);
});

test('500 hides internals', async (t) => {
  t.mock.method(User, 'findOne', async () => {
    throw new Error('secret detail');
  });

  const res = await request(api.url).get('/api/user/me').set(bearer('p1'));

  assert.strictEqual(res.status, 500);
  assert.deepStrictEqual(res.body, { success: false, message: 'Internal Server Error' });
});
