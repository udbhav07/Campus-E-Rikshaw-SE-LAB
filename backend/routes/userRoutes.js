const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');

// The logged-in user's own profile
router.get('/me', userController.getMyProfile);
router.put('/me', userController.updateMyProfile);

module.exports = router;
