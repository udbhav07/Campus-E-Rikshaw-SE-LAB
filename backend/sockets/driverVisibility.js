const Ride = require('../models/Ride');
const { isNearby, isValidPosition } = require('../utils/geoUtils');

// Decides which drivers each passenger sees: the ones near the place they are looking at, and the driver of
// their own ride at any distance. Each passenger's socket.data remembers:
//   watchedPosition: { lat, lng }, or undefined until the app sends it
//   rideDriverId:    Firebase uid of the driver of their ride, null without one, undefined until we know
//   visibleDrivers:  Set of the driver ids now on their map

function hideDriver(socket, driverId) {
    const wasVisible = socket.data.visibleDrivers.delete(driverId);
    if (wasVisible) socket.emit('DRIVER_OFFLINE', { driverId });
}

function showOrHideDriver(socket, driver) {
    if (driver.lat === null) return; // no location received yet

    const { watchedPosition, rideDriverId, visibleDrivers } = socket.data;
    const isOwnDriver = driver.driverId === rideDriverId;
    if (!isOwnDriver && !(watchedPosition && isNearby(driver, watchedPosition))) {
        hideDriver(socket, driver.driverId);
        return;
    }

    visibleDrivers.add(driver.driverId);
    socket.emit('DRIVER_LOCATION_UPDATE', { driverId: driver.driverId, location: [driver.lat, driver.lng] });
}

function refreshDrivers(socket, onlineDrivers) {
    onlineDrivers.forEach((driver) => showOrHideDriver(socket, driver));
}

function socketsInRoom(io, room) {
    const socketIds = io.sockets.adapter.rooms.get(room) ?? [];
    return [...socketIds].map((socketId) => io.sockets.sockets.get(socketId));
}

// After a page reload the passenger may be in the middle of a ride.
async function loadRideDriver(socket, getOnlineDrivers) {
    try {
        const ride = await Ride.findOne({
            passengerId: socket.data.user._id,
            status: { $in: Ride.ACTIVE_STATUSES }
        }).populate('driverId', 'firebaseUid');
        if (socket.data.rideDriverId !== undefined) return; // a ride update arrived first and is newer

        socket.data.rideDriverId = ride?.driverId?.firebaseUid ?? null;
        refreshDrivers(socket, getOnlineDrivers());
    } catch (err) {
        console.error('Could not load the driver of a passenger\'s ride:', err);
    }
}

/**
 * Starts showing drivers to a passenger who just connected.
 */
function registerPassengerEvents(socket, getOnlineDrivers) {
    socket.data.visibleDrivers = new Set();
    socket.on('WATCH_DRIVERS', (data) => {
        if (!Array.isArray(data?.location)) return;
        const [lat, lng] = data.location;
        if (!isValidPosition(lat, lng)) return;

        socket.data.watchedPosition = { lat, lng };
        refreshDrivers(socket, getOnlineDrivers());
    });
    loadRideDriver(socket, getOnlineDrivers);
}

/**
 * Sends a driver's new location to the passengers who may see it.
 */
function showDriverToPassengers(io, driver) {
    socketsInRoom(io, 'passengers').forEach((socket) => showOrHideDriver(socket, driver));
}

/**
 * Removes a driver who went offline from the passengers' maps.
 */
function hideDriverFromPassengers(io, driverId) {
    socketsInRoom(io, 'passengers').forEach((socket) => hideDriver(socket, driverId));
}

/**
 * Remembers who drives a passenger, or null when their ride has ended, and updates their map.
 */
function setRideDriver(io, passengerRoom, rideDriverId, onlineDrivers) {
    socketsInRoom(io, passengerRoom).forEach((socket) => {
        if (!socket.data.visibleDrivers) return; // not a passenger, for example an admin who booked a ride
        socket.data.rideDriverId = rideDriverId;
        refreshDrivers(socket, onlineDrivers);
    });
}

module.exports = { registerPassengerEvents, showDriverToPassengers, hideDriverFromPassengers, setRideDriver };
