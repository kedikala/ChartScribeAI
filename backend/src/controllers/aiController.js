const aiService = require('../services/aiService');
const { getConfig } = require('../config/env');
const { requireString } = require('../utils/requestValidation');
const logger = require('../lib/logger');

/**
 * Generate suggested questions based on patient data using AWS Bedrock
 */
exports.suggestQuestions = async (req, res, next) => {
  try {
    const patientId = requireString(req.params.patientId, 'Patient ID');
    const patientData = req.body.patientData; // Get patient data from request body

    try {
      const suggestedQuestions = patientData
        ? await aiService.generateSuggestedQuestionsFromData(patientId, patientData)
        : await aiService.generateSuggestedQuestions(patientId, req.fhirService);

      res.json({
        suggestedQuestions,
        generated: true,
        patientId,
        timestamp: new Date().toISOString()
      });

    } catch (aiError) {
      logger.error('AI question generation failed', {
        patientId,
        error: aiError.message,
      });

      const fallbackQuestions = [
        "How have you been feeling since your last visit?",
        "Are you taking your medications as prescribed?",
        "Have you noticed any new symptoms or changes in your condition?",
        "How would you rate your overall pain or discomfort level?",
        "Are there any concerns or questions you'd like to discuss today?"
      ];

      res.json({
        suggestedQuestions: fallbackQuestions,
        generated: false,
        patientId,
        error: "AI service temporarily unavailable",
        timestamp: new Date().toISOString()
      });
    }

  } catch (error) {
    logger.error('Suggest questions controller failed', { error: error.message });
    res.status(500).json({
      error: 'Failed to generate suggested questions',
      patientId: req.params.patientId,
      timestamp: new Date().toISOString()
    });
  }
};

const agentChat = async (req, res) => {
  try {
    const { enableAgentService, epic } = getConfig();
    const { spawn } = require('child_process');
    const path = require('path');

    if (!enableAgentService) {
      return res.status(503).json({
        error: 'Agent service is disabled',
      });
    }

    const agentPath = path.join(__dirname, '../../../agent-service/medical_agent.py');

    const agentData = {
      message: req.body.message,
      patientId: req.body.patientId,
      sessionId: req.body.sessionId,
      fhirBaseUrl: epic.fhirBaseUrl,
      jwtToken: req.authSession.accessToken,
    };

    const python = spawn('python3', [agentPath], {
      stdio: ['pipe', 'pipe', 'pipe']
    });
    
    // Send request data to Python process
    python.stdin.write(JSON.stringify(agentData));
    python.stdin.end();
    
    let output = '';
    let error = '';
    
    python.stdout.on('data', (data) => {
      output += data.toString();
    });
    
    python.stderr.on('data', (data) => {
      error += data.toString();
      process.stdout.write('[agent] ' + data.toString());
    });
    
    python.on('close', (code) => {
      if (code !== 0) {
        logger.error('Python agent process failed', { error });
        return res.status(500).json({ 
          error: 'Agent processing failed', 
          details: error 
        });
      }
      
      try {
        const result = JSON.parse(output);
        res.json(result);
      } catch (parseError) {
        logger.error('Failed to parse agent response', { error: parseError.message });
        res.status(500).json({ 
          error: 'Invalid agent response',
          details: output 
        });
      }
    });
    
  } catch (error) {
    logger.error('Agent chat failed', { error: error.message });
    res.status(500).json({ 
      error: 'Agent chat failed', 
      message: error.message 
    });
  }
};

module.exports = {
  suggestQuestions: exports.suggestQuestions,
  agentChat
};
