const express = require('express');
const router = express.Router();
const rideController = require('../controllers/rideController');
const { requireRole } = require('../middleware/authMiddleware');

// Admin global tracking and recent history. Stays above the /:id routes so "active" is never read as an id.
router.get('/active', requireRole('ADMIN'), rideController.getActiveRidesAdmin);

// Create a new ride request
router.post('/request', rideController.requestRide);

// Update ride status (e.g. driver accepts)
router.put('/:id/status', rideController.updateRideStatus);

// Get User Ride History
router.get('/history/:uid', rideController.getRideHistory);

// Post Feedback & Rating
router.put('/:id/rating', rideController.submitRideFeedback);

module.exports = router;
