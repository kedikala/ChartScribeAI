const express = require('express');
const aiController = require('../controllers/aiController');

const router = express.Router();

// Generate suggested questions based on patient data
router.get('/suggest-questions/:patientId', aiController.suggestQuestions);
router.post('/suggest-questions/:patientId', aiController.suggestQuestions);

// Chat with AI agent
router.post('/agent-chat', aiController.agentChat);

module.exports = router;
