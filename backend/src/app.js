const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const helmet = require('helmet');

const fhirAuthRoutes = require('./routes/fhirAuthRoutes');
const patientRoutes = require('./routes/patientRoutes');
const aiRoutes = require('./routes/aiRoutes');
const voiceRoutes = require('./routes/voiceRoutes');
const { requireSession } = require('./middleware/authMiddleware');
const { errorHandler } = require('./utils/errorHandler');
const { getConfig } = require('./config/env');

function createApp() {
  const app = express();
  const config = getConfig();

  app.use(helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
  }));
  app.use(cors({
    origin: config.corsOrigin,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type'],
  }));
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ limit: '10mb', extended: true }));
  app.use(morgan('dev'));

  app.get('/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  app.use('/api/auth', fhirAuthRoutes);
  app.use('/api/patients', requireSession, patientRoutes);
  app.use('/api/ai', requireSession, aiRoutes);
  app.use('/api/voice', requireSession, voiceRoutes);

  app.use(errorHandler);
  return app;
}

module.exports = {
  createApp,
};
