const { createApp } = require('./app');
const { getConfig } = require('./config/env');
const logger = require('./lib/logger');

const config = getConfig();
const app = createApp();

app.listen(config.port, () => {
  logger.info('Backend server started', {
    port: config.port,
    corsOrigin: config.corsOrigin,
    agentServiceEnabled: config.enableAgentService,
  });
});
