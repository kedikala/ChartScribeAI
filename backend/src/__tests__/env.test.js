const { loadConfig } = require('../config/env');

describe('loadConfig', () => {
  it('loads validated configuration from the environment', () => {
    const config = loadConfig({
      NODE_ENV: 'test',
      PORT: '8123',
      CORS_ORIGIN: 'http://localhost:3000',
      SESSION_SECRET: 'session-secret',
      EPIC_FHIR_BASE_URL: 'https://example.com/fhir',
      EPIC_AUTH_URL: 'https://example.com/oauth2',
      EPIC_CLIENT_ID: 'client-id',
      EPIC_CLIENT_SECRET: 'client-secret',
      EPIC_REDIRECT_URI: 'http://localhost:3000/auth/callback',
      AWS_REGION: 'us-east-1',
      AWS_ACCESS_KEY_ID: 'aws-access',
      AWS_SECRET_ACCESS_KEY: 'aws-secret',
      AWS_BEDROCK_MODEL_ID: 'anthropic.test-v1',
      OPENAI_API_KEY: 'openai-key',
      ENABLE_AGENT_SERVICE: 'true',
    });

    expect(config.port).toBe(8123);
    expect(config.enableAgentService).toBe(true);
    expect(config.session.cookieName).toBe('lumon_ai_session');
    expect(config.session.oauthPkceCookieName).toBe('lumon_oauth_pkce');
    expect(config.epic.clientId).toBe('client-id');
    expect(config.epic.patientMrnSystem).toBe('urn:oid:1.2.840.114350.1.13.0.1.7.5.737384.14');
    expect(config.epic.standaloneScopes).toContain('openid');
    expect(config.epic.standaloneScopes).toContain('user/Observation.read');
    expect(config.epic.standaloneScopes).not.toContain('user/Observation.write');
    expect(config.epic.standaloneScopes).not.toContain('user/DocumentReference.write');
    expect(config.ai.awsBedrockModelId).toBe('anthropic.test-v1');
  });

  it('throws when the session secret is missing', () => {
    expect(() =>
      loadConfig({
        CORS_ORIGIN: 'http://localhost:3000',
        EPIC_FHIR_BASE_URL: 'https://example.com/fhir',
        EPIC_AUTH_URL: 'https://example.com/oauth2',
        EPIC_CLIENT_ID: 'client-id',
        EPIC_CLIENT_SECRET: 'client-secret',
        EPIC_REDIRECT_URI: 'http://localhost:3000/auth/callback',
        AWS_REGION: 'us-east-1',
        AWS_ACCESS_KEY_ID: 'aws-access',
        AWS_SECRET_ACCESS_KEY: 'aws-secret',
        AWS_BEDROCK_MODEL_ID: 'anthropic.test-v1',
        OPENAI_API_KEY: 'openai-key',
      })
    ).toThrow('SESSION_SECRET');
  });

  it('allows the backend to boot without AI credentials', () => {
    const config = loadConfig({
      NODE_ENV: 'test',
      PORT: '8123',
      CORS_ORIGIN: 'http://localhost:3000',
      SESSION_SECRET: 'session-secret',
      EPIC_FHIR_BASE_URL: 'https://example.com/fhir',
      EPIC_AUTH_URL: 'https://example.com/oauth2',
      EPIC_CLIENT_ID: 'client-id',
      EPIC_CLIENT_SECRET: 'client-secret',
      EPIC_REDIRECT_URI: 'http://localhost:3000/auth/callback',
      ENABLE_AGENT_SERVICE: 'false',
    });

    expect(config.enableAgentService).toBe(false);
    expect(config.ai.openAiApiKey).toBeUndefined();
    expect(config.ai.awsBedrockModelId).toBeUndefined();
  });
});
