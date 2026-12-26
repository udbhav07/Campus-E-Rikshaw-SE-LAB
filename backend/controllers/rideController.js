const Ride = require('../models/Ride');
const { ACTIVE_STATUSES } = Ride;
const User = require('../models/User');
const { dispatchRide, emitRideUpdate } = require('../sockets/socketManager');
const { calculateDistance, calculateFare, isValidPosition } = require('../utils/geoUtils');
const { httpError } = require('../utils/httpError');
const { MONGO_DUPLICATE_KEY } = require('../utils/mongoErrors');

const MAX_RIDES_RETURNED = 50;

// For each new status, the statuses a ride may move from. Passengers may also cancel from ONGOING, see below.
const ALLOWED_FROM = {
    ACCEPTED: ['REQUESTED'],
    ARRIVED: ['ACCEPTED'],
    ONGOING: ['ARRIVED'],
    COMPLETED: ['ONGOING'],
    CANCELLED: ['REQUESTED', 'ACCEPTED', 'ARRIVED'],
};

// The unique indexes in models/Ride.js reject a second active ride with a duplicate key error.
const explainDuplicateRide = (err) =>
    (err.code === MONGO_DUPLICATE_KEY ? httpError(409, 'You already have an active ride') : err);

// Checks for { type: 'Point', coordinates: [lng, lat] }. GeoJSON puts longitude first.
const isPoint = (point) => {
    if (point?.type !== 'Point' || !Array.isArray(point.coordinates)) return false;
    const [lng, lat] = point.coordinates;
    return isValidPosition(lat, lng);
};

// Keeps only the two fields we need, so clients can't store extra data in a ride.
const toPoint = ({ coordinates: [lng, lat] }) => ({ type: 'Point', coordinates: [lng, lat] });

const fareBetween = (pickup, drop) => {
    const [pickupLng, pickupLat] = pickup.coordinates;
    const [dropLng, dropLat] = drop.coordinates;
    return calculateFare(calculateDistance(pickupLat, pickupLng, dropLat, dropLng));
};

// The rides a user takes part in: as the driver for drivers, as the passenger for everyone else.
const ridesOf = (user) => (user.role === 'DRIVER' ? { driverId: user._id } : { passengerId: user._id });

/**
 * Creates a ride for the logged-in passenger and sends it to nearby drivers.
 */
const requestRide = async (req, res, next) => {
    try {
        const { pickupLocation, dropLocation } = req.body;
        if (!isPoint(pickupLocation) || !isPoint(dropLocation)) {
            throw httpError(400, 'Valid pickup and drop locations are required');
        }

        const pickup = toPoint(pickupLocation);
        const drop = toPoint(dropLocation);
        const ride = await Ride.create({
            passengerId: req.user._id,
            pickupLocation: pickup,
            dropLocation: drop,
            fare: fareBetween(pickup, drop),
        });

        dispatchRide(req.app.get('io'), ride);
        res.status(201).json(ride);
    } catch (err) {
        next(explainDuplicateRide(err));
    }
};

/**
 * Builds the database filter that only matches the ride if this user may move it to this status now.
 */
const buildTransitionFilter = (rideId, status, user) => {
    const allowedStatuses = { $in: ALLOWED_FROM[status] };

    if (status === 'ACCEPTED') {
        return { _id: rideId, status: allowedStatuses };
    }
    if (status === 'CANCELLED') {
        return {
            _id: rideId,
            $or: [
                { driverId: user._id, status: allowedStatuses },
                // The passenger can also cancel a started trip, so a driver who disappears can't leave them stuck.
                { passengerId: user._id, status: { $in: ACTIVE_STATUSES } },
            ],
        };
    }
    // Only the assigned driver can move the ride forward.
    return { _id: rideId, status: allowedStatuses, driverId: user._id };
};

/**
 * Returns the driver details a passenger may see, or null when no driver is assigned yet.
 */
const getDriverInfo = async (driverId) => {
    if (!driverId) return null;

    const driver = await User.findById(driverId);
    if (!driver) return null;
    return {
        name: driver.name,
        vehicle: driver.campusId, // for drivers, campusId holds the vehicle plate
        firebaseUid: driver.firebaseUid,
    };
};

/**
 * Moves a ride to its next status and tells everyone involved.
 */
const updateRideStatus = async (req, res, next) => {
    try {
        const { status } = req.body;
        if (typeof status !== 'string' || !Object.hasOwn(ALLOWED_FROM, status)) {
            throw httpError(400, 'Invalid status');
        }
        if (status === 'ACCEPTED' && req.user.role !== 'DRIVER') {
            throw httpError(403, 'Only drivers can accept rides');
        }

        const changes = { status };
        if (status === 'ACCEPTED') changes.driverId = req.user._id;

        // Checking and updating in one database step means two drivers can't both accept the same ride.
        const previousRide = await Ride.findOneAndUpdate(
            buildTransitionFilter(req.params.id, status, req.user),
            changes,
            { new: false, runValidators: true } // return the ride as it was, to know its previous status
        );
        if (!previousRide) throw httpError(409, 'Ride not available for this action');

        // Read the ride last, right before sending it, so the update we send is not out of date.
        const driverInfo = await getDriverInfo(changes.driverId || previousRide.driverId);
        const ride = await Ride.findById(previousRide._id);

        emitRideUpdate(req.app.get('io'), ride, driverInfo, previousRide.status);
        res.json({ ride, driverInfo });
    } catch (err) {
        next(explainDuplicateRide(err));
    }
};

/**
 * Returns the logged-in user's rides, newest first.
 */
const getRideHistory = async (req, res, next) => {
    try {
        const rides = await Ride.find(ridesOf(req.user))
            .populate('passengerId', 'name')
            .populate('driverId', 'name campusId firebaseUid')
            .sort({ createdAt: -1 })
            .limit(MAX_RIDES_RETURNED);
        res.json(rides);
    } catch (err) {
        next(err);
    }
};

/**
 * Returns the logged-in user's unfinished ride, or null. Clients use it to restore the ride after a reload.
 */
const getCurrentRide = async (req, res, next) => {
    try {
        const ride = await Ride.findOne({ ...ridesOf(req.user), status: { $in: ACTIVE_STATUSES } })
            .populate('passengerId', 'name')
            .populate('driverId', 'name campusId firebaseUid')
            .sort({ createdAt: -1 });
        res.json(ride);
    } catch (err) {
        next(err);
    }
};

/**
 * Returns the most recent rides of all users, for the admin dashboard.
 */
const getActiveRidesAdmin = async (req, res, next) => {
    try {
        const rides = await Ride.find()
            .populate('driverId', 'name firebaseUid')
            .sort({ createdAt: -1 })
            .limit(MAX_RIDES_RETURNED);
        res.json(rides);
    } catch (err) {
        next(err);
    }
};

/**
 * Saves the passenger's rating and feedback for their completed ride.
 */
const submitRideFeedback = async (req, res, next) => {
    try {
        const { rating, feedback } = req.body;
        if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
            throw httpError(400, 'Rating must be a whole number from 1 to 5');
        }

        const ride = await Ride.findOneAndUpdate(
            { _id: req.params.id, passengerId: req.user._id, status: 'COMPLETED' },
            { rating, feedback },
            { new: true, runValidators: true }
        );
        if (!ride) throw httpError(404, 'Completed ride not found');

        res.json(ride);
    } catch (err) {
        next(err);
    }
};

module.exports = {
    requestRide,
    updateRideStatus,
    getRideHistory,
    getCurrentRide,
    getActiveRidesAdmin,
    submitRideFeedback
};
