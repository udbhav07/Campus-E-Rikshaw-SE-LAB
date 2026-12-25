const User = require('../models/User');
const { userFromToken } = require('../middleware/authMiddleware');
const { calculateDistance, isValidPosition } = require('../utils/geoUtils');

const MAX_PICKUP_DISTANCE_KM = 2;

// Drivers who are online right now: socketId -> { driverId, lat, lng }. lat and lng are null until the first location.
// shortcut: kept in memory, so it only works with one server process; move it to Redis to run several.
const activeDrivers = {};

// Each user has a private room, so we can reach all of their open tabs at once.
const userRoom = (userId) => `user:${userId}`;

/**
 * Socket middleware: only lets logged-in, active users connect, and remembers who they are.
 */
async function authenticateSocket(socket, next) {
    try {
        socket.data.user = await userFromToken(socket.handshake.auth.token);
        next();
    } catch (err) {
        console.warn(`Socket rejected: ${err.message}`);
        next(new Error('unauthorized'));
    }
}

function goOffline(socket) {
    socket.leave('drivers');
    delete activeDrivers[socket.id];
}

function handleDriverLocation(io, socket, data) {
    const driver = activeDrivers[socket.id];
    if (!driver || !Array.isArray(data?.location)) return;

    const [lat, lng] = data.location;
    if (!isValidPosition(lat, lng)) return;

    driver.lat = lat;
    driver.lng = lng;
    io.to('admins').to('passengers').emit('DRIVER_LOCATION_UPDATE', {
        driverId: driver.driverId,
        location: [lat, lng]
    });
}

function registerDriverEvents(io, socket) {
    socket.on('DRIVER_ONLINE', () => {
        socket.join('drivers');
        activeDrivers[socket.id] = { driverId: socket.data.user.firebaseUid, lat: null, lng: null };
    });
    socket.on('DRIVER_OFFLINE', () => goOffline(socket));
    socket.on('DRIVER_LOCATION_UPDATE', (data) => handleDriverLocation(io, socket, data));
    socket.on('disconnect', () => goOffline(socket));
}

// Someone may be suspended while they are connecting, before disconnectUser() can find their socket.
async function disconnectIfSuspended(socket) {
    try {
        const isActive = await User.exists({ _id: socket.data.user._id, isActive: true });
        if (!isActive) socket.disconnect(true);
    } catch (err) {
        console.error('Could not re-check a connecting user:', err);
    }
}

/**
 * Sets up login, rooms and events for every socket connection.
 */
function setupSocketManager(io) {
    io.use(authenticateSocket);

    io.on('connection', (socket) => {
        const { user } = socket.data;

        socket.join(userRoom(user._id));
        if (user.role === 'ADMIN') socket.join('admins');
        if (user.role === 'PASSENGER') socket.join('passengers');
        if (user.role === 'DRIVER') registerDriverEvents(io, socket);

        disconnectIfSuspended(socket);
    });
}

function isNearby(driver, pickup) {
    if (driver.lat === null) return false; // no location received yet
    return calculateDistance(pickup.lat, pickup.lng, driver.lat, driver.lng) <= MAX_PICKUP_DISTANCE_KM;
}

// GeoJSON stores [lng, lat]; the clients expect { lat, lng }.
function toLatLng({ coordinates: [lng, lat] }) {
    return { lat, lng };
}

/**
 * Sends a new ride to the drivers near the pickup, or to every online driver if none are near.
 */
function dispatchRide(io, ride) {
    const pickup = toLatLng(ride.pickupLocation);
    const nearbySocketIds = Object.keys(activeDrivers)
        .filter((socketId) => isNearby(activeDrivers[socketId], pickup));
    const receivers = nearbySocketIds.length > 0 ? nearbySocketIds : 'drivers';

    io.to(receivers).emit('NEW_RIDE_REQUEST', {
        rideId: ride._id,
        pickup,
        dropoff: toLatLng(ride.dropLocation),
        fare: ride.fare
    });
}

/**
 * Tells the passenger and driver of a ride that its status changed.
 */
function emitRideUpdate(io, ride, driverInfo, previousStatus) {
    const rooms = [userRoom(ride.passengerId)];
    if (ride.driverId) rooms.push(userRoom(ride.driverId));
    // The request was taken or cancelled, so every driver still looking at it must close it.
    if (previousStatus === 'REQUESTED') rooms.push('drivers');

    io.to(rooms).emit('RIDE_STATUS_UPDATED', { ride, driverInfo });
}

/**
 * Closes all open connections of a user, for example after they are suspended.
 */
function disconnectUser(io, userId) {
    io.in(userRoom(userId)).disconnectSockets(true);
}

module.exports = {
    setupSocketManager,
    dispatchRide,
    emitRideUpdate,
    disconnectUser,
    activeDrivers // exported for the tests
};
