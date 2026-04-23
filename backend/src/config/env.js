const dotenv = require('dotenv');

dotenv.config();

let cachedConfig = null;

function readString(env, name, { required = false, defaultValue } = {}) {
  const rawValue = env[name];

  if (typeof rawValue === 'string' && rawValue.trim() !== '') {
    return rawValue.trim();
  }

  if (defaultValue !== undefined) {
    return defaultValue;
  }

  if (required) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return undefined;
}

function readBoolean(env, name, defaultValue = false) {
  const rawValue = env[name];

  if (rawValue === undefined || rawValue === null || rawValue === '') {
    return defaultValue;
  }

  return ['1', 'true', 'yes', 'on'].includes(String(rawValue).toLowerCase());
}

function readInteger(env, name, defaultValue) {
  const rawValue = env[name];

  if (rawValue === undefined || rawValue === null || rawValue === '') {
    return defaultValue;
  }

  const parsedValue = Number.parseInt(String(rawValue), 10);
  if (Number.isNaN(parsedValue)) {
    throw new Error(`Environment variable ${name} must be an integer`);
  }

  return parsedValue;
}

function loadConfig(env = process.env) {
  const sessionSecret =
    readString(env, 'SESSION_SECRET') || readString(env, 'JWT_SECRET');

  if (!sessionSecret) {
    throw new Error('Missing required environment variable: SESSION_SECRET');
  }

  return {
    nodeEnv: readString(env, 'NODE_ENV', { defaultValue: 'development' }),
    port: readInteger(env, 'PORT', 8000),
    corsOrigin: readString(env, 'CORS_ORIGIN', { required: true }),
    enableAgentService: readBoolean(env, 'ENABLE_AGENT_SERVICE', false),
    session: {
      secret: sessionSecret,
      cookieName: readString(env, 'SESSION_COOKIE_NAME', {
        defaultValue: 'lumon_ai_session',
      }),
      oauthStateCookieName: readString(env, 'OAUTH_STATE_COOKIE_NAME', {
        defaultValue: 'lumon_oauth_state',
      }),
      oauthPkceCookieName: readString(env, 'OAUTH_PKCE_COOKIE_NAME', {
        defaultValue: 'lumon_oauth_pkce',
      }),
      ttlMs: readInteger(env, 'SESSION_TTL_MS', 60 * 60 * 1000),
    },
    epic: {
      clientId: readString(env, 'EPIC_CLIENT_ID', { required: true }),
      clientSecret: readString(env, 'EPIC_CLIENT_SECRET', { required: true }),
      redirectUri: readString(env, 'EPIC_REDIRECT_URI', { required: true }),
      authUrl: readString(env, 'EPIC_AUTH_URL', { required: true }),
      fhirBaseUrl: readString(env, 'EPIC_FHIR_BASE_URL', { required: true }),
      patientMrnSystem: readString(env, 'EPIC_PATIENT_MRN_SYSTEM', {
        defaultValue: 'urn:oid:1.2.840.114350.1.13.0.1.7.5.737384.14',
      }),
      standaloneScopes: readString(env, 'EPIC_STANDALONE_SCOPES', {
        defaultValue:
          'openid fhirUser user/Patient.read user/Patient.search user/Condition.read user/Observation.read user/MedicationRequest.read offline_access',
      }),
    },
    ai: {
      awsRegion: readString(env, 'AWS_REGION'),
      awsAccessKeyId: readString(env, 'AWS_ACCESS_KEY_ID'),
      awsSecretAccessKey: readString(env, 'AWS_SECRET_ACCESS_KEY'),
      awsBedrockModelId: readString(env, 'AWS_BEDROCK_MODEL_ID'),
      openAiApiKey: readString(env, 'OPENAI_API_KEY'),
    },
  };
}

function getConfig() {
  if (!cachedConfig) {
    cachedConfig = loadConfig();
  }

  return cachedConfig;
}

function resetConfigCache() {
  cachedConfig = null;
}

module.exports = {
  loadConfig,
  getConfig,
  resetConfigCache,
};
