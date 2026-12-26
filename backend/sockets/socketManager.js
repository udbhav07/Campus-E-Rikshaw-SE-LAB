const Ride = require('../models/Ride');
const User = require('../models/User');
const { userFromToken } = require('../middleware/authMiddleware');
const { isNearby, isValidPosition } = require('../utils/geoUtils');
const {
    registerPassengerEvents, showDriverToPassengers, hideDriverFromPassengers, setRideDriver
} = require('./driverVisibility');

const REQUEST_LIFETIME_MS = 3 * 60 * 1000; // the passenger app gives up after the same time
const MAX_WAITING_RIDES = 20;

// Drivers who are online right now: socketId -> { driverId, lat, lng }. lat and lng are null until the first location.
// shortcut: kept in memory, so it only works with one server process; move it to Redis to run several.
const activeDrivers = {};
const getOnlineDrivers = () => Object.values(activeDrivers);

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

function goOffline(io, socket) {
    const driver = activeDrivers[socket.id];
    if (!driver) return; // was not online

    socket.leave('drivers');
    delete activeDrivers[socket.id];

    const isOnlineInAnotherTab = getOnlineDrivers().some((other) => other.driverId === driver.driverId);
    if (!isOnlineInAnotherTab) {
        io.to('admins').emit('DRIVER_OFFLINE', { driverId: driver.driverId });
        hideDriverFromPassengers(io, driver.driverId);
    }
}

// Fills the map of an admin who just connected, instead of waiting for each driver to move.
function sendOnlineDrivers(socket) {
    for (const { driverId, lat, lng } of getOnlineDrivers()) {
        if (lat !== null) socket.emit('DRIVER_LOCATION_UPDATE', { driverId, location: [lat, lng] });
    }
}

// GeoJSON stores [lng, lat]; the clients expect { lat, lng }.
function toLatLng({ coordinates: [lng, lat] }) {
    return { lat, lng };
}

function findNearbySocketIds(ride) {
    const pickup = toLatLng(ride.pickupLocation);
    return Object.keys(activeDrivers).filter((socketId) => {
        const driver = activeDrivers[socketId];
        return driver.lat !== null && isNearby(driver, pickup); // lat is null until the first location
    });
}

function toRideRequest(ride) {
    return {
        rideId: ride._id,
        pickup: toLatLng(ride.pickupLocation),
        dropoff: toLatLng(ride.dropLocation),
        fare: ride.fare
    };
}

/**
 * Sends a new ride to the drivers near the pickup, or to every online driver if none are near.
 */
function dispatchRide(io, ride) {
    const nearbySocketIds = findNearbySocketIds(ride);
    const receivers = nearbySocketIds.length > 0 ? nearbySocketIds : 'drivers';
    io.to(receivers).emit('NEW_RIDE_REQUEST', toRideRequest(ride));
}

// Shows a driver who just came online the rides that are still waiting, by the same rule as dispatchRide.
async function sendWaitingRides(socket) {
    try {
        const waitingRides = await Ride.find({
            status: 'REQUESTED',
            createdAt: { $gte: new Date(Date.now() - REQUEST_LIFETIME_MS) }
        }).sort({ createdAt: 1 }).limit(MAX_WAITING_RIDES);

        for (const ride of waitingRides) {
            const nearbySocketIds = findNearbySocketIds(ride);
            if (nearbySocketIds.length === 0 || nearbySocketIds.includes(socket.id)) {
                socket.emit('NEW_RIDE_REQUEST', toRideRequest(ride));
            }
        }
    } catch (err) {
        console.error('Could not send the waiting rides to a driver:', err);
    }
}

function handleDriverLocation(io, socket, data) {
    const driver = activeDrivers[socket.id];
    if (!driver || !Array.isArray(data?.location)) return;

    const [lat, lng] = data.location;
    if (!isValidPosition(lat, lng)) return;

    const isFirstLocation = driver.lat === null;
    driver.lat = lat;
    driver.lng = lng;
    io.to('admins').emit('DRIVER_LOCATION_UPDATE', { driverId: driver.driverId, location: [lat, lng] });
    showDriverToPassengers(io, driver);

    // Wait for the first location, because it decides which rides are near.
    if (isFirstLocation) sendWaitingRides(socket);
}

function registerDriverEvents(io, socket) {
    socket.on('DRIVER_ONLINE', () => {
        socket.join('drivers');
        activeDrivers[socket.id] = { driverId: socket.data.user.firebaseUid, lat: null, lng: null };
    });
    socket.on('DRIVER_OFFLINE', () => goOffline(io, socket));
    socket.on('DRIVER_LOCATION_UPDATE', (data) => handleDriverLocation(io, socket, data));
    socket.on('disconnect', () => goOffline(io, socket));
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
        if (user.role === 'DRIVER') registerDriverEvents(io, socket);
        if (user.role === 'PASSENGER') {
            registerPassengerEvents(socket, getOnlineDrivers);
            socket.join('passengers');
        }
        if (user.role === 'ADMIN') {
            socket.join('admins');
            sendOnlineDrivers(socket);
        }

        disconnectIfSuspended(socket);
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

    const isRideActive = Ride.ACTIVE_STATUSES.includes(ride.status);
    const rideDriverId = isRideActive && driverInfo ? driverInfo.firebaseUid : null;
    setRideDriver(io, userRoom(ride.passengerId), rideDriverId, getOnlineDrivers());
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
