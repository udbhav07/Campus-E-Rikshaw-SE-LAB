const { test, before, after, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert');
const { once } = require('node:events');
const { setTimeout: wait } = require('node:timers/promises');
const mongoose = require('mongoose');
const request = require('supertest');
const { io: connectClient } = require('socket.io-client');
const Ride = require('../models/Ride');
const User = require('../models/User');
const { activeDrivers } = require('../sockets/socketManager');
const { startServer, stubFirebase, bearer, makeUser, resetDb } = require('./helpers');

const PICKUP = { type: 'Point', coordinates: [86.44, 23.81] };
const DROP = { type: 'Point', coordinates: [86.45, 23.81] };
const AT_PICKUP = [23.81, 86.44]; // [lat, lng]
const FAR_AWAY = [28.61, 77.2];
const SILENCE_MS = 300; // how long to wait before deciding that no event is coming

let api;
let openSockets = [];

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
  await makeUser({ uid: 'suspended', role: 'DRIVER', isActive: false });
  await makeUser({ uid: 'admin', role: 'ADMIN' });
});
afterEach(async () => {
  openSockets.forEach((socket) => socket.close());
  openSockets = [];
  await waitUntil(() => Object.keys(activeDrivers).length === 0);
});
after(() => api.stop());

async function waitUntil(condition) {
  for (let attempt = 0; attempt < 100; attempt++) {
    if (condition()) return;
    await wait(20);
  }
  throw new Error('Condition was not met in time');
}

function openSocket(auth) {
  // WebSocket only: closing a polling connection can keep the test process alive for another 30 seconds.
  const socket = connectClient(api.url, { auth, reconnection: false, forceNew: true, transports: ['websocket'] });
  openSockets.push(socket);
  return socket;
}

async function connectAs(uid) {
  const socket = openSocket({ token: uid });
  await once(socket, 'connect');
  return socket;
}

async function connectDriverAt(uid, location) {
  const socket = await connectAs(uid);
  socket.emit('DRIVER_ONLINE');
  socket.emit('DRIVER_LOCATION_UPDATE', { location });
  await waitUntil(() => activeDrivers[socket.id]?.lat === location[0]);
  return socket;
}

async function connectPassengerAt(uid, location) {
  const socket = await connectAs(uid);
  socket.emit('WATCH_DRIVERS', { location });
  return socket;
}

/** Collects every payload the socket receives for this event. */
function record(socket, event) {
  const received = [];
  socket.on(event, (data) => received.push(data));
  return received;
}

async function requestRide(uid) {
  const res = await request(api.url).post('/api/rides/request').set(bearer(uid))
    .send({ pickupLocation: PICKUP, dropLocation: DROP });
  assert.strictEqual(res.status, 201);
  return res.body;
}

async function setStatus(uid, rideId, status) {
  const res = await request(api.url).put(`/api/rides/${rideId}/status`).set(bearer(uid)).send({ status });
  assert.strictEqual(res.status, 200);
}

test("no token, bad token or suspended user → connect_error 'unauthorized'", async () => {
  for (const auth of [{}, { token: 'bad1' }, { token: 'suspended' }]) {
    const [error] = await once(openSocket(auth), 'connect_error');
    assert.strictEqual(error.message, 'unauthorized');
  }
});

test('passenger cannot go online as a driver', async () => {
  const passenger = await connectAs('p2');
  const requests = record(passenger, 'NEW_RIDE_REQUEST');
  passenger.emit('DRIVER_ONLINE');

  await requestRide('p1');
  await wait(SILENCE_MS);

  assert.deepStrictEqual(requests, []);
});

test('ride request reaches only the nearby driver', async () => {
  const nearby = await connectDriverAt('d1', AT_PICKUP);
  const farAway = await connectDriverAt('d2', FAR_AWAY);
  const nearbyRequests = record(nearby, 'NEW_RIDE_REQUEST');
  const farAwayRequests = record(farAway, 'NEW_RIDE_REQUEST');

  const ride = await requestRide('p1');
  await wait(SILENCE_MS);

  assert.deepStrictEqual(nearbyRequests, [{
    rideId: ride._id,
    pickup: { lat: 23.81, lng: 86.44 },
    dropoff: { lat: 23.81, lng: 86.45 },
    fare: ride.fare,
  }]);
  assert.deepStrictEqual(farAwayRequests, []);
});

test('ride request reaches every online driver when none are nearby', async () => {
  const farAway = await connectDriverAt('d1', FAR_AWAY);
  const requests = record(farAway, 'NEW_RIDE_REQUEST');

  await requestRide('p1');
  await waitUntil(() => requests.length === 1);
});

test('offline driver gets no ride requests', async () => {
  const driver = await connectDriverAt('d1', AT_PICKUP);
  const requests = record(driver, 'NEW_RIDE_REQUEST');
  driver.emit('DRIVER_OFFLINE');
  await waitUntil(() => !activeDrivers[driver.id]);

  await requestRide('p1');
  await wait(SILENCE_MS);

  assert.deepStrictEqual(requests, []);
});

test('updates are private to the ride', async () => {
  const passengerA = await connectAs('p1');
  const passengerB = await connectAs('p2');
  const updatesForA = record(passengerA, 'RIDE_STATUS_UPDATED');
  const updatesForB = record(passengerB, 'RIDE_STATUS_UPDATED');
  const rideA = await requestRide('p1');
  await requestRide('p2');

  await setStatus('d1', rideA._id, 'ACCEPTED');
  await wait(SILENCE_MS);

  assert.strictEqual(updatesForA.length, 1);
  assert.strictEqual(updatesForA[0].ride._id, rideA._id);
  assert.strictEqual(updatesForA[0].ride.status, 'ACCEPTED');
  assert.strictEqual(updatesForA[0].driverInfo.name, 'd1');
  assert.deepStrictEqual(updatesForB, []);
});

test('other online drivers hear when a request is taken, but not about later steps', async () => {
  const otherDriver = await connectDriverAt('d2', AT_PICKUP);
  const updates = record(otherDriver, 'RIDE_STATUS_UPDATED');
  const ride = await requestRide('p1');

  await setStatus('d1', ride._id, 'ACCEPTED');
  await setStatus('d1', ride._id, 'ARRIVED');
  await wait(SILENCE_MS);

  assert.deepStrictEqual(updates.map((update) => update.ride.status), ['ACCEPTED']);
});

test('client cannot forge updates or ride requests', async () => {
  const passengerA = await connectAs('p1');
  const driver = await connectDriverAt('d1', AT_PICKUP);
  const updates = record(passengerA, 'RIDE_STATUS_UPDATED');
  const requests = record(driver, 'NEW_RIDE_REQUEST');
  const passengerB = await connectAs('p2');

  passengerB.emit('RIDE_STATUS_UPDATED', { ride: { status: 'CANCELLED' } });
  passengerB.emit('REQUEST_RIDE', { pickup: { lat: 23.81, lng: 86.44 } });
  await wait(SILENCE_MS);

  assert.deepStrictEqual(updates, []);
  assert.deepStrictEqual(requests, []);
});

test('location goes to admins and nearby passengers, not to other drivers', async () => {
  const admin = await connectAs('admin');
  const passenger = await connectPassengerAt('p1', AT_PICKUP);
  const otherDriver = await connectDriverAt('d2', AT_PICKUP);
  const forAdmin = record(admin, 'DRIVER_LOCATION_UPDATE');
  const forPassenger = record(passenger, 'DRIVER_LOCATION_UPDATE');
  const forOtherDriver = record(otherDriver, 'DRIVER_LOCATION_UPDATE');

  await connectDriverAt('d1', AT_PICKUP);
  await wait(SILENCE_MS);

  const expected = { driverId: 'd1', location: AT_PICKUP };
  assert.deepStrictEqual(forAdmin.at(-1), expected);
  assert.deepStrictEqual(forPassenger.at(-1), expected);
  assert.deepStrictEqual(forOtherDriver, []);
});

test('malformed locations are ignored and do not crash the server', async () => {
  const admin = await connectAs('admin');
  const driver = await connectAs('d1');
  const locations = record(admin, 'DRIVER_LOCATION_UPDATE');
  driver.emit('DRIVER_ONLINE');

  for (const payload of [undefined, null, {}, { location: 'x' }, { location: [999, 0] }]) {
    driver.emit('DRIVER_LOCATION_UPDATE', payload);
  }
  driver.emit('DRIVER_LOCATION_UPDATE', { location: AT_PICKUP });
  await wait(SILENCE_MS);

  assert.deepStrictEqual(locations, [{ driverId: 'd1', location: AT_PICKUP }]);
});

test('suspending a driver mid-ride cancels the ride and frees the passenger', async () => {
  const passenger = await connectAs('p1');
  const ride = await requestRide('p1');
  for (const status of ['ACCEPTED', 'ARRIVED', 'ONGOING']) {
    await setStatus('d1', ride._id, status);
  }
  const updates = record(passenger, 'RIDE_STATUS_UPDATED');
  const driver = await User.findOne({ firebaseUid: 'd1' });

  await request(api.url).put(`/api/admin/drivers/${driver._id}/suspend`).set(bearer('admin'));
  await waitUntil(() => updates.length === 1);

  assert.strictEqual(updates[0].ride.status, 'CANCELLED');
  await requestRide('p1'); // asserts 201
});

test('a user suspended while connecting is disconnected', async (t) => {
  // Pretend the suspension happened right after the login check passed.
  t.mock.method(User, 'exists', async () => null);
  const socket = openSocket({ token: 'd1' });

  const [reason] = await once(socket, 'disconnect');

  assert.strictEqual(reason, 'io server disconnect');
});

test('suspending a driver disconnects them immediately', async () => {
  const socket = await connectDriverAt('d1', AT_PICKUP);
  const disconnected = once(socket, 'disconnect');
  const drivers = await request(api.url).get('/api/admin/drivers').set(bearer('admin'));
  const driver = drivers.body.find((user) => user.firebaseUid === 'd1');

  await request(api.url).put(`/api/admin/drivers/${driver._id}/suspend`).set(bearer('admin'));

  const [reason] = await disconnected;
  assert.strictEqual(reason, 'io server disconnect');
});

test('admins and passengers are told when a driver goes offline or disconnects', async () => {
  const admin = await connectAs('admin');
  const passenger = await connectPassengerAt('p1', AT_PICKUP);
  const forAdmin = record(admin, 'DRIVER_OFFLINE');
  const forPassenger = record(passenger, 'DRIVER_OFFLINE');
  const first = await connectDriverAt('d1', AT_PICKUP);
  const second = await connectDriverAt('d2', AT_PICKUP);

  first.emit('DRIVER_OFFLINE');
  await waitUntil(() => forAdmin.length === 1 && forPassenger.length === 1);
  second.close();
  await waitUntil(() => forAdmin.length === 2 && forPassenger.length === 2);

  assert.deepStrictEqual(forAdmin, [{ driverId: 'd1' }, { driverId: 'd2' }]);
});

test('a driver with a second tab still online stays on the map', async () => {
  const passenger = await connectPassengerAt('p1', AT_PICKUP);
  const offline = record(passenger, 'DRIVER_OFFLINE');
  const firstTab = await connectDriverAt('d1', AT_PICKUP);
  await connectDriverAt('d1', AT_PICKUP);

  firstTab.close();
  await wait(SILENCE_MS);

  assert.deepStrictEqual(offline, []);
});

test('an admin who connects later gets all online drivers', async () => {
  await connectDriverAt('d1', AT_PICKUP);
  await connectDriverAt('d2', FAR_AWAY);
  const admin = openSocket({ token: 'admin' });
  const locations = record(admin, 'DRIVER_LOCATION_UPDATE');

  await waitUntil(() => locations.length === 2);

  assert.deepStrictEqual(locations.map((update) => update.driverId).sort(), ['d1', 'd2']);
});

test('a passenger gets only the drivers near the watched place', async () => {
  await connectDriverAt('d1', AT_PICKUP);
  const farAway = await connectDriverAt('d2', FAR_AWAY);
  const passenger = await connectAs('p1');
  const locations = record(passenger, 'DRIVER_LOCATION_UPDATE');

  passenger.emit('WATCH_DRIVERS', { location: AT_PICKUP });
  farAway.emit('DRIVER_LOCATION_UPDATE', { location: FAR_AWAY });
  await wait(SILENCE_MS);

  assert.deepStrictEqual(locations, [{ driverId: 'd1', location: AT_PICKUP }]);
});

test('a passenger gets no drivers before sending a valid place', async () => {
  await connectDriverAt('d1', AT_PICKUP);
  const passenger = await connectAs('p1');
  const locations = record(passenger, 'DRIVER_LOCATION_UPDATE');

  for (const payload of [undefined, null, {}, { location: 'x' }, { location: [999, 0] }]) {
    passenger.emit('WATCH_DRIVERS', payload);
  }
  await wait(SILENCE_MS);

  assert.deepStrictEqual(locations, []);
});

test('a driver who leaves the area is removed from the map once', async () => {
  const passenger = await connectPassengerAt('p1', AT_PICKUP);
  const hidden = record(passenger, 'DRIVER_OFFLINE');
  const locations = record(passenger, 'DRIVER_LOCATION_UPDATE');
  const driver = await connectDriverAt('d1', AT_PICKUP);

  driver.emit('DRIVER_LOCATION_UPDATE', { location: FAR_AWAY });
  driver.emit('DRIVER_LOCATION_UPDATE', { location: FAR_AWAY });
  await wait(SILENCE_MS);

  assert.deepStrictEqual(hidden, [{ driverId: 'd1' }]);
  assert.strictEqual(locations.some((update) => update.location[0] === FAR_AWAY[0]), false);
});

test('watching another place swaps the visible drivers', async () => {
  await connectDriverAt('d1', AT_PICKUP);
  await connectDriverAt('d2', FAR_AWAY);
  const passenger = await connectPassengerAt('p1', AT_PICKUP);
  const hidden = record(passenger, 'DRIVER_OFFLINE');
  const locations = record(passenger, 'DRIVER_LOCATION_UPDATE');
  await waitUntil(() => locations.length === 1);

  passenger.emit('WATCH_DRIVERS', { location: FAR_AWAY });
  await waitUntil(() => locations.length === 2);

  assert.deepStrictEqual(hidden, [{ driverId: 'd1' }]);
  assert.strictEqual(locations[1].driverId, 'd2');
});

test('a passenger sees their own driver at any distance, until the ride ends', async () => {
  await connectDriverAt('d1', FAR_AWAY);
  const passenger = await connectPassengerAt('p1', AT_PICKUP);
  const otherPassenger = await connectPassengerAt('p2', AT_PICKUP);
  const locations = record(passenger, 'DRIVER_LOCATION_UPDATE');
  const hidden = record(passenger, 'DRIVER_OFFLINE');
  const forOther = record(otherPassenger, 'DRIVER_LOCATION_UPDATE');
  const ride = await requestRide('p1');

  await setStatus('d1', ride._id, 'ACCEPTED');
  await waitUntil(() => locations.length === 1);
  await setStatus('p1', ride._id, 'CANCELLED');
  await waitUntil(() => hidden.length === 1);

  assert.deepStrictEqual(locations, [{ driverId: 'd1', location: FAR_AWAY }]);
  assert.deepStrictEqual(forOther, []);
});

test('a passenger who reloads during a ride still sees their far driver', async () => {
  await connectDriverAt('d1', FAR_AWAY);
  const ride = await requestRide('p1');
  await setStatus('d1', ride._id, 'ACCEPTED');

  const passenger = openSocket({ token: 'p1' });
  const locations = record(passenger, 'DRIVER_LOCATION_UPDATE');
  await waitUntil(() => locations.length === 1);

  assert.deepStrictEqual(locations, [{ driverId: 'd1', location: FAR_AWAY }]);
});

test('a driver who comes online later gets the waiting request', async () => {
  const ride = await requestRide('p1');
  const driver = await connectAs('d1');
  const requests = record(driver, 'NEW_RIDE_REQUEST');

  driver.emit('DRIVER_ONLINE');
  driver.emit('DRIVER_LOCATION_UPDATE', { location: AT_PICKUP });
  driver.emit('DRIVER_LOCATION_UPDATE', { location: AT_PICKUP });
  await wait(SILENCE_MS);

  assert.deepStrictEqual(requests.map((request) => request.rideId), [ride._id]); // sent once, not on every move
});

test('a late driver does not get taken or expired requests', async () => {
  await connectDriverAt('d1', AT_PICKUP);
  const takenRide = await requestRide('p1');
  await setStatus('d1', takenRide._id, 'ACCEPTED');
  const expiredRide = await requestRide('p2');
  await Ride.collection.updateOne(
    { _id: new mongoose.Types.ObjectId(expiredRide._id) },
    { $set: { createdAt: new Date(Date.now() - 4 * 60 * 1000) } }
  );
  await makeUser({ uid: 'p3' });
  const waitingRide = await requestRide('p3');
  const lateDriver = await connectAs('d2');
  const requests = record(lateDriver, 'NEW_RIDE_REQUEST');

  lateDriver.emit('DRIVER_ONLINE');
  lateDriver.emit('DRIVER_LOCATION_UPDATE', { location: AT_PICKUP });
  await wait(SILENCE_MS);

  assert.deepStrictEqual(requests.map((request) => request.rideId), [waitingRide._id]);
});

test('a late driver who is far away does not get a request that a nearby driver can take', async () => {
  await connectDriverAt('d1', AT_PICKUP);
  await requestRide('p1');
  const lateDriver = await connectAs('d2');
  const requests = record(lateDriver, 'NEW_RIDE_REQUEST');

  lateDriver.emit('DRIVER_ONLINE');
  lateDriver.emit('DRIVER_LOCATION_UPDATE', { location: FAR_AWAY });
  await wait(SILENCE_MS);

  assert.deepStrictEqual(requests, []);
});
