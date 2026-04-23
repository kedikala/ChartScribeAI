const express = require('express');
const fhirAuthController = require('../controllers/fhirAuthController');
const { loadSession } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(loadSession);

// Initiate standalone launch
router.get('/launch', fhirAuthController.initiateStandaloneLaunch);

// Handle authorization callback
router.get('/callback', fhirAuthController.handleCallback);
router.post('/callback', fhirAuthController.handleCallback);

// Verify token
router.get('/verify', fhirAuthController.verifyToken);

// Refresh token
router.post('/refresh', fhirAuthController.refreshToken);

// Logout
router.post('/logout', fhirAuthController.logout);

module.exports = router;
