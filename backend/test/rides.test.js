const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const User = require('../models/User');
const { calculateDistance, calculateFare } = require('../utils/geoUtils');
const { startServer, stubFirebase, bearer, makeUser, resetDb } = require('./helpers');

const PICKUP = { type: 'Point', coordinates: [86.44, 23.81] };
const DROP = { type: 'Point', coordinates: [86.45, 23.81] };

let api;

before(async () => {
  stubFirebase();
  api = await startServer();
});
beforeEach(async () => {
  await resetDb();
  await makeUser({ uid: 'p1' });
  await makeUser({ uid: 'p2' });
  await makeUser({ uid: 'd1', role: 'DRIVER' });
  await makeUser({ uid: 'd2', role: 'DRIVER' });
});
after(() => api.stop());

function requestRide(uid, body = { pickupLocation: PICKUP, dropLocation: DROP }) {
  return request(api.url).post('/api/rides/request').set(bearer(uid)).send(body);
}

function setStatus(uid, rideId, status) {
  return request(api.url).put(`/api/rides/${rideId}/status`).set(bearer(uid)).send({ status });
}

function rate(uid, rideId, body) {
  return request(api.url).put(`/api/rides/${rideId}/rating`).set(bearer(uid)).send(body);
}

function getAs(uid, path) {
  return request(api.url).get(path).set(bearer(uid));
}

/** Requests a ride as `passenger` and moves it through `statuses` as `driver`. Returns the ride's id. */
async function makeRide({ passenger = 'p1', driver = 'd1', statuses = [] } = {}) {
  const res = await requestRide(passenger);
  for (const status of statuses) {
    await setStatus(driver, res.body._id, status);
  }
  return res.body._id;
}

test('request stores server-computed fare and ignores one sent by the client', async () => {
  const res = await requestRide('p1', { pickupLocation: PICKUP, dropLocation: DROP, fare: 1 });

  assert.strictEqual(res.status, 201);
  assert.strictEqual(res.body.fare, calculateFare(calculateDistance(23.81, 86.44, 23.81, 86.45)));
});

test('invalid coordinates → 400', async () => {
  const badPoints = [
    undefined,
    { type: 'Point', coordinates: [200, 0] },
    { type: 'Point', coordinates: ['a', 1] },
    { type: 'Point' },
  ];
  for (const dropLocation of badPoints) {
    const res = await requestRide('p1', { pickupLocation: PICKUP, dropLocation });
    assert.strictEqual(res.status, 400);
  }
});

test('driver cannot request a ride → 403', async () => {
  const res = await requestRide('d1');

  assert.strictEqual(res.status, 403);
});

test('second active request → 409', async () => {
  await requestRide('p1');

  const res = await requestRide('p1');

  assert.strictEqual(res.status, 409);
});

test('concurrent requests from one passenger create one ride', async () => {
  const responses = await Promise.all([requestRide('p1'), requestRide('p1'), requestRide('p1')]);

  assert.deepStrictEqual(responses.map((res) => res.status).sort(), [201, 409, 409]);
});

test('driver cannot accept a second ride while on one → 409', async () => {
  await makeRide({ passenger: 'p1', statuses: ['ACCEPTED'] });
  const secondRideId = await makeRide({ passenger: 'p2' });

  const res = await setStatus('d1', secondRideId, 'ACCEPTED');

  assert.strictEqual(res.status, 409);
  assert.strictEqual(res.body.message, 'You already have an active ride');
});

test('concurrent accepts: exactly one wins', async () => {
  const rideId = await makeRide();

  const responses = await Promise.all([
    setStatus('d1', rideId, 'ACCEPTED'),
    setStatus('d2', rideId, 'ACCEPTED'),
  ]);

  assert.deepStrictEqual(responses.map((res) => res.status).sort(), [200, 409]);
});

test('happy path: accepted, arrived, ongoing, completed', async () => {
  const rideId = await makeRide();

  const accepted = await setStatus('d1', rideId, 'ACCEPTED');
  assert.strictEqual(accepted.status, 200);
  assert.strictEqual(accepted.body.driverInfo.name, 'd1');
  assert.strictEqual(accepted.body.driverInfo.firebaseUid, 'd1');

  for (const status of ['ARRIVED', 'ONGOING', 'COMPLETED']) {
    const res = await setStatus('d1', rideId, status);
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.ride.status, status);
  }
});

test('passenger cannot accept → 403', async () => {
  const rideId = await makeRide();

  const res = await setStatus('p2', rideId, 'ACCEPTED');

  assert.strictEqual(res.status, 403);
});

test('passenger cannot complete → 409', async () => {
  const rideId = await makeRide({ statuses: ['ACCEPTED', 'ARRIVED', 'ONGOING'] });

  const res = await setStatus('p1', rideId, 'COMPLETED');

  assert.strictEqual(res.status, 409);
});

test('other driver cannot advance → 409', async () => {
  const rideId = await makeRide({ statuses: ['ACCEPTED'] });

  const res = await setStatus('d2', rideId, 'ARRIVED');

  assert.strictEqual(res.status, 409);
});

test('no going back, no skipping steps → 409', async () => {
  const completedRideId = await makeRide({ statuses: ['ACCEPTED', 'ARRIVED', 'ONGOING', 'COMPLETED'] });
  const acceptedRideId = await makeRide({ passenger: 'p2', statuses: ['ACCEPTED'] });

  const goBack = await setStatus('d1', completedRideId, 'ONGOING');
  const skipAhead = await setStatus('d1', acceptedRideId, 'COMPLETED');

  assert.strictEqual(goBack.status, 409);
  assert.strictEqual(skipAhead.status, 409);
});

test('unknown status → 400', async () => {
  const rideId = await makeRide();

  for (const status of ['banana', 'constructor', undefined, ['ACCEPTED']]) {
    const res = await setStatus('d1', rideId, status);
    assert.strictEqual(res.status, 400);
  }
});

test('passenger and driver can cancel their own ride, strangers cannot', async () => {
  const firstRideId = await makeRide({ statuses: ['ACCEPTED'] });
  assert.strictEqual((await setStatus('p2', firstRideId, 'CANCELLED')).status, 409);
  assert.strictEqual((await setStatus('p1', firstRideId, 'CANCELLED')).status, 200);

  const secondRideId = await makeRide({ statuses: ['ACCEPTED'] });
  assert.strictEqual((await setStatus('d2', secondRideId, 'CANCELLED')).status, 409);
  assert.strictEqual((await setStatus('d1', secondRideId, 'CANCELLED')).status, 200);
});

test('after the trip started only the passenger can cancel, and can then book again', async () => {
  const rideId = await makeRide({ statuses: ['ACCEPTED', 'ARRIVED', 'ONGOING'] });

  assert.strictEqual((await setStatus('d1', rideId, 'CANCELLED')).status, 409);
  assert.strictEqual((await setStatus('p2', rideId, 'CANCELLED')).status, 409);
  assert.strictEqual((await setStatus('p1', rideId, 'CANCELLED')).status, 200);
  assert.strictEqual((await requestRide('p1')).status, 201);
});

test('a completed ride cannot be cancelled → 409', async () => {
  const rideId = await makeRide({ statuses: ['ACCEPTED', 'ARRIVED', 'ONGOING', 'COMPLETED'] });

  const res = await setStatus('p1', rideId, 'CANCELLED');

  assert.strictEqual(res.status, 409);
});

test('suspended driver accept → 403', async () => {
  const rideId = await makeRide();
  await User.updateOne({ firebaseUid: 'd1' }, { isActive: false });

  const res = await setStatus('d1', rideId, 'ACCEPTED');

  assert.strictEqual(res.status, 403);
});

test('rating: only whole numbers from 1 to 5', async () => {
  const rideId = await makeRide({ statuses: ['ACCEPTED', 'ARRIVED', 'ONGOING', 'COMPLETED'] });

  for (const rating of [6, 0, 4.5, '4', undefined]) {
    assert.strictEqual((await rate('p1', rideId, { rating })).status, 400);
  }
  const res = await rate('p1', rideId, { rating: 4, feedback: 'Smooth ride' });
  assert.strictEqual(res.status, 200);
  assert.strictEqual(res.body.rating, 4);
  assert.strictEqual(res.body.feedback, 'Smooth ride');
});

test('rating: only the passenger, only once the ride is completed → 404', async () => {
  const completedRideId = await makeRide({ statuses: ['ACCEPTED', 'ARRIVED', 'ONGOING', 'COMPLETED'] });
  const activeRideId = await makeRide({ passenger: 'p2' });

  assert.strictEqual((await rate('p2', completedRideId, { rating: 4 })).status, 404);
  assert.strictEqual((await rate('p2', activeRideId, { rating: 4 })).status, 404);
});

test('history shows only my rides, newest first', async () => {
  const olderRideId = await makeRide({ statuses: ['ACCEPTED', 'ARRIVED', 'ONGOING', 'COMPLETED'] });
  const newerRideId = await makeRide();
  const otherRideId = await makeRide({ passenger: 'p2' });

  const mine = await getAs('p1', '/api/rides/history');
  const others = await getAs('p2', '/api/rides/history');
  const driving = await getAs('d1', '/api/rides/history');

  assert.deepStrictEqual(mine.body.map((ride) => ride._id), [newerRideId, olderRideId]);
  assert.deepStrictEqual(others.body.map((ride) => ride._id), [otherRideId]);
  assert.deepStrictEqual(driving.body.map((ride) => ride._id), [olderRideId]);
});

test('current: null when idle, the ride while active, null after completion', async () => {
  assert.strictEqual((await getAs('p1', '/api/rides/current')).body, null);

  const rideId = await makeRide({ statuses: ['ACCEPTED'] });
  const forPassenger = await getAs('p1', '/api/rides/current');
  const forDriver = await getAs('d1', '/api/rides/current');
  assert.strictEqual(forPassenger.body._id, rideId);
  assert.strictEqual(forPassenger.body.driverId.firebaseUid, 'd1');
  assert.strictEqual(forDriver.body._id, rideId);

  for (const status of ['ARRIVED', 'ONGOING', 'COMPLETED']) {
    await setStatus('d1', rideId, status);
  }
  assert.strictEqual((await getAs('p1', '/api/rides/current')).body, null);
});
