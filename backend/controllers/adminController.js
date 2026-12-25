const User = require('../models/User');
const Ride = require('../models/Ride');
const admin = require('../firebaseAdmin');
const { disconnectUser, emitRideUpdate } = require('../sockets/socketManager');
const { httpError } = require('../utils/httpError');
const { MONGO_DUPLICATE_KEY } = require('../utils/mongoErrors');

const CHART_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;
const CAMPUS_TIMEZONE = 'Asia/Kolkata';
const FIREBASE_INPUT_ERRORS = ['auth/email-already-exists', 'auth/invalid-email', 'auth/invalid-password'];

/**
 * Retrieves all registered drivers.
 */
const getAllDrivers = async (req, res, next) => {
    try {
        const drivers = await User.find({ role: 'DRIVER' });
        res.json(drivers);
    } catch (err) {
        next(err);
    }
};

/**
 * Cancels the ride a driver is on. Without this, suspending the driver would leave the passenger stuck in it.
 */
const cancelActiveRide = async (io, driver) => {
    const ride = await Ride.findOneAndUpdate(
        { driverId: driver._id, status: { $in: Ride.ACTIVE_STATUSES } },
        { status: 'CANCELLED' },
        { new: true }
    );
    if (ride) emitRideUpdate(io, ride, null);
};

/**
 * Suspends an active driver, or reactivates a suspended one.
 */
const toggleDriverSuspension = async (req, res, next) => {
    try {
        const driver = await User.findOne({ _id: req.params.id, role: 'DRIVER' });
        if (!driver) throw httpError(404, 'Driver not found');

        driver.isActive = !driver.isActive;
        await driver.save();
        if (!driver.isActive) {
            const io = req.app.get('io');
            await cancelActiveRide(io, driver);
            disconnectUser(io, driver._id);
        }

        res.json(driver);
    } catch (err) {
        next(err);
    }
};

/**
 * Creates the driver's login in Firebase. Turns "bad input" errors from Firebase into a 400.
 */
const createFirebaseDriver = async ({ email, password, name }) => {
    try {
        return await admin.auth().createUser({ email, password, displayName: name });
    } catch (err) {
        if (FIREBASE_INPUT_ERRORS.includes(err.code)) throw httpError(400, err.message);
        throw err;
    }
};

/**
 * Deletes a Firebase login whose MongoDB user could not be saved.
 */
const rollBackFirebaseDriver = async (uid) => {
    try {
        await admin.auth().deleteUser(uid);
    } catch (err) {
        // Only log: the caller must still report the original problem.
        console.error(`Could not delete Firebase user ${uid}; delete it by hand`, err);
    }
};

/**
 * Registers a new driver in Firebase Auth and MongoDB. If MongoDB fails, the Firebase login is removed again.
 */
const registerDriver = async (req, res, next) => {
    try {
        const { email, password, name, phone, license, vehiclePlate } = req.body;
        if (!email || !password || !name) throw httpError(400, 'Name, email and password are required');

        const { uid } = await createFirebaseDriver({ email, password, name });

        try {
            const newDriver = await User.create({
                firebaseUid: uid,
                email,
                name,
                phone,
                license,
                role: 'DRIVER',
                campusId: vehiclePlate, // for drivers, campusId holds the vehicle plate
            });
            res.status(201).json(newDriver);
        } catch (err) {
            await rollBackFirebaseDriver(uid);
            if (err.code === MONGO_DUPLICATE_KEY) throw httpError(409, 'This email is already used by another account');
            throw err;
        }
    } catch (err) {
        next(err);
    }
};

// Returns the last 7 dates in campus time, oldest first, like '2026-12-25'.
const getChartDays = () => {
    const days = [];
    for (let daysAgo = CHART_DAYS - 1; daysAgo >= 0; daysAgo--) {
        const date = new Date(Date.now() - daysAgo * DAY_MS);
        days.push(date.toLocaleDateString('en-CA', { timeZone: CAMPUS_TIMEZONE })); // en-CA writes YYYY-MM-DD
    }
    return days;
};

/**
 * Counts the rides on each of the last 7 days. Days without rides are included as 0.
 */
const getRidesPerDay = async () => {
    const counts = await Ride.aggregate([
        { $match: { createdAt: { $gte: new Date(Date.now() - CHART_DAYS * DAY_MS) } } },
        {
            $group: {
                _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: CAMPUS_TIMEZONE } },
                count: { $sum: 1 }
            }
        }
    ]);

    return getChartDays().map((date) => {
        const day = counts.find((entry) => entry._id === date);
        return { date, rides: day ? day.count : 0 };
    });
};

/**
 * Returns ride totals and the rides per day for the admin dashboard.
 */
const getAnalytics = async (req, res, next) => {
    try {
        const totalRides = await Ride.countDocuments();
        const completedRides = await Ride.countDocuments({ status: 'COMPLETED' });
        const cancelledRides = await Ride.countDocuments({ status: 'CANCELLED' });
        const chartData = await getRidesPerDay();

        res.json({ totals: { totalRides, completedRides, cancelledRides }, chartData });
    } catch (err) {
        next(err);
    }
};

module.exports = {
    getAllDrivers,
    toggleDriverSuspension,
    registerDriver,
    getAnalytics
};
