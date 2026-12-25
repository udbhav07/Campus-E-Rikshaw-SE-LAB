const mongoose = require('mongoose');

const RIDE_STATUSES = ['REQUESTED', 'ACCEPTED', 'ARRIVED', 'ONGOING', 'COMPLETED', 'CANCELLED'];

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

module.exports = mongoose.model('Ride', RideSchema);
