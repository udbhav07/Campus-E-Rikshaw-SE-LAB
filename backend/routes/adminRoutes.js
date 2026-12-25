const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { requireRole } = require('../middleware/authMiddleware');

// Every route in this file is for admins only
router.use(requireRole('ADMIN'));

router.get('/drivers', adminController.getAllDrivers);
router.put('/drivers/:id/suspend', adminController.toggleDriverSuspension);
router.post('/register-driver', adminController.registerDriver);
router.get('/analytics', adminController.getAnalytics);

module.exports = router;
