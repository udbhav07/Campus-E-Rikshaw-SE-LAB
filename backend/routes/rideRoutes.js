const express = require('express');
const router = express.Router();
const rideController = require('../controllers/rideController');
const { requireRole } = require('../middleware/authMiddleware');

// Admin: recent rides of all users. Fixed paths stay above /:id so "active" is never read as an id.
router.get('/active', requireRole('ADMIN'), rideController.getActiveRidesAdmin);

// The logged-in user's own rides
router.get('/history', rideController.getRideHistory);
router.get('/current', rideController.getCurrentRide);

// Ride lifecycle
router.post('/request', requireRole('PASSENGER'), rideController.requestRide);
router.put('/:id/status', rideController.updateRideStatus);
router.put('/:id/rating', rideController.submitRideFeedback);

module.exports = router;
