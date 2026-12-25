const User = require('../models/User');
const Ride = require('../models/Ride');
const admin = require('../firebaseAdmin');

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
 * Toggles the active/suspended status of a specific driver.
 */
const toggleDriverSuspension = async (req, res, next) => {
    try {
        const driver = await User.findById(req.params.id);
        if (!driver) {
            return res.status(404).json({ message: 'Driver not found' });
        }
        
        driver.isActive = !driver.isActive;
        await driver.save();
        res.json(driver);
    } catch (err) {
        next(err);
    }
};

/**
 * Registers a new driver from the Admin portal.
 * Creates the user in Firebase Auth and MongoDB.
 */
const registerDriver = async (req, res, next) => {
    try {
        const { email, password, name, phone, license, vehiclePlate } = req.body;

        // 1. Create purely via Backend Admin SDK
        const userRecord = await admin.auth().createUser({
            email,
            password,
            displayName: name
        });

        // 2. Add custom claims for role management
        await admin.auth().setCustomUserClaims(userRecord.uid, { role: 'DRIVER' });

        // 3. Save matching MongoDB document
        const newDriver = await User.create({
            firebaseUid: userRecord.uid,
            email: email,
            name: name,
            role: 'DRIVER',
            campusId: vehiclePlate, // repurposing campusId for vehiclePlate/license
            isActive: true
        });

        res.status(201).json(newDriver);
    } catch (err) {
        next(err);
    }
};

/**
 * Provides analytical data for the admin dashboard.
 */
const getAnalytics = async (req, res, next) => {
    try {
        const totalRides = await Ride.countDocuments();
        const completedRides = await Ride.countDocuments({ status: 'COMPLETED' });
        const cancelledRides = await Ride.countDocuments({ status: 'CANCELLED' });
        
        // Aggregate rides per day for chart visualization
        const ridesOverTime = await Ride.aggregate([
            {
                $group: {
                    _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
                    count: { $sum: 1 }
                }
            },
            { $sort: { _id: 1 } }
        ]);

        res.json({
            totals: { totalRides, completedRides, cancelledRides },
            chartData: ridesOverTime.map(d => ({ date: d._id, rides: d.count }))
        });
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
