const mongoose = require('mongoose');

const RIDE_STATUSES = ['REQUESTED', 'ACCEPTED', 'ARRIVED', 'ONGOING', 'COMPLETED', 'CANCELLED'];
const ACTIVE_STATUSES = ['REQUESTED', 'ACCEPTED', 'ARRIVED', 'ONGOING'];

const RideSchema = new mongoose.Schema({
    passengerId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    driverId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
    },
    pickupLocation: {
        type: mongoose.Schema.Types.Mixed,
        required: true,
    },
    dropLocation: {
        type: mongoose.Schema.Types.Mixed,
        required: true,
    },
    status: {
        type: String,
        enum: RIDE_STATUSES,
        default: 'REQUESTED',
    },
    fare: {
        type: Number,
    },
    rating: {
        type: Number,
    },
    feedback: {
        type: String,
    }
}, {
    timestamps: true,
});

// The database itself allows one active ride per passenger and one per driver,
// so a double click or two requests at the same moment can't create a second one. Needs MongoDB 6 or newer.
RideSchema.index({ passengerId: 1 }, {
    name: 'one_active_ride_per_passenger',
    unique: true,
    partialFilterExpression: { status: { $in: ACTIVE_STATUSES } },
});
RideSchema.index({ driverId: 1 }, {
    name: 'one_active_ride_per_driver',
    unique: true,
    partialFilterExpression: { status: { $in: ACTIVE_STATUSES }, driverId: { $exists: true } },
});

// Keep the ride history, the admin list and the search for waiting rides fast as the number of rides grows.
RideSchema.index({ passengerId: 1, createdAt: -1 });
RideSchema.index({ driverId: 1, createdAt: -1 });
RideSchema.index({ createdAt: -1 });

const Ride = mongoose.model('Ride', RideSchema);

Ride.on('index', (err) => {
    if (err) console.error('Could not create the ride indexes. Close duplicate active rides and restart:', err.message);
});

module.exports = Ride;
module.exports.ACTIVE_STATUSES = ACTIVE_STATUSES;
