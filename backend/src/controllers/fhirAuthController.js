const crypto = require('crypto');
const { getConfig } = require('../config/env');
const logger = require('../lib/logger');
const sessionStore = require('../lib/sessionStore');
const { hasGrantedScope } = require('../utils/scopeUtils');
const {
  buildSetCookie,
  signCookieValue,
  unsignCookieValue,
} = require('../lib/cookies');

function isSecureCookie() {
  return getConfig().nodeEnv === 'production';
}

function getSessionCookieHeader(sessionId) {
  const { session } = getConfig();
  return buildSetCookie(
    session.cookieName,
    signCookieValue(sessionId, session.secret),
    {
      maxAge: session.ttlMs,
      secure: isSecureCookie(),
    }
  );
}

function getOAuthStateCookieHeader(state) {
  const { session } = getConfig();
  return buildSetCookie(
    session.oauthStateCookieName,
    signCookieValue(state, session.secret),
    {
      maxAge: 10 * 60 * 1000,
      secure: isSecureCookie(),
    }
  );
}

function getOAuthPkceCookieHeader(codeVerifier) {
  const { session } = getConfig();
  return buildSetCookie(
    session.oauthPkceCookieName,
    signCookieValue(codeVerifier, session.secret),
    {
      maxAge: 10 * 60 * 1000,
      secure: isSecureCookie(),
    }
  );
}

function clearCookieHeader(name) {
  return buildSetCookie(name, '', {
    maxAge: 0,
    secure: isSecureCookie(),
  });
}

function createPkcePair() {
  const codeVerifier = crypto.randomBytes(48).toString('base64url');
  const codeChallenge = crypto
    .createHash('sha256')
    .update(codeVerifier)
    .digest('base64url');

  return {
    codeVerifier,
    codeChallenge,
  };
}

function createAuthorizationUrl({ scope, aud }) {
  const { epic } = getConfig();
  const state = crypto.randomBytes(24).toString('hex');
  const { codeVerifier, codeChallenge } = createPkcePair();
  let authUrl =
    `${epic.authUrl}/authorize?` +
    `response_type=code&` +
    `client_id=${encodeURIComponent(epic.clientId)}&` +
    `redirect_uri=${encodeURIComponent(epic.redirectUri)}&` +
    `state=${state}&` +
    `scope=${encodeURIComponent(scope)}&` +
    `code_challenge=${encodeURIComponent(codeChallenge)}&` +
    `code_challenge_method=S256`;

  if (aud) {
    authUrl += `&aud=${encodeURIComponent(String(aud))}`;
  }

  return {
    state,
    codeVerifier,
    authUrl,
  };
}

function getClientAuthorizationHeader() {
  const { epic } = getConfig();
  return `Basic ${Buffer.from(`${epic.clientId}:${epic.clientSecret}`).toString('base64')}`;
}

async function exchangeCodeForToken(code, codeVerifier) {
  const { epic } = getConfig();
  const tokenUrl = `${epic.authUrl}/token`;
  const params = new URLSearchParams({
    grant_type: 'authorization_code',
    code,
    redirect_uri: epic.redirectUri,
    code_verifier: codeVerifier,
  });

  const response = await fetch(tokenUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Authorization: getClientAuthorizationHeader(),
    },
    body: params,
  });

  const body = await response.text();
  if (!response.ok) {
    throw new Error(`Failed to exchange code for token: ${body}`);
  }

  return JSON.parse(body);
}

async function refreshEpicToken(refreshToken) {
  const { epic } = getConfig();
  const tokenUrl = `${epic.authUrl}/token`;
  const params = new URLSearchParams({
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
  });

  const response = await fetch(tokenUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Authorization: getClientAuthorizationHeader(),
    },
    body: params,
  });

  const body = await response.text();
  if (!response.ok) {
    throw new Error(`Failed to refresh token: ${body}`);
  }

  return JSON.parse(body);
}

function getMissingScopes(scope = '') {
  const requiredScopes = [
    'user/Patient.read',
    'user/Patient.search',
    'user/Condition.read',
    'user/MedicationRequest.read',
    'user/Observation.read',
  ];

  return requiredScopes.filter((requiredScope) => !hasGrantedScope(scope, requiredScope));
}

exports.initiateStandaloneLaunch = (req, res) => {
  const { epic } = getConfig();
  const { state, codeVerifier, authUrl } = createAuthorizationUrl({
    scope: epic.standaloneScopes,
    aud: epic.fhirBaseUrl,
  });

  logger.info('Generated Epic authorize URL', {
    mode: 'standalone',
    hasLaunch: false,
    redirectUri: epic.redirectUri,
    aud: epic.fhirBaseUrl,
    scope: epic.standaloneScopes,
    usesPkce: true,
  });

  res.setHeader('Set-Cookie', [
    getOAuthStateCookieHeader(state),
    getOAuthPkceCookieHeader(codeVerifier),
  ]);
  res.json({ launchUrl: authUrl });
};

exports.handleCallback = async (req, res) => {
  try {
    const code = req.query.code || req.body.code;
    const state = req.query.state || req.body.state;

    if (!code) {
      return res.status(400).json({ error: 'Authorization code is required' });
    }

    if (!state) {
      return res.status(400).json({ error: 'Authorization state is required' });
    }

    const { session } = getConfig();
    const expectedState = unsignCookieValue(
      req.cookies?.[session.oauthStateCookieName],
      session.secret
    );
    const codeVerifier = unsignCookieValue(
      req.cookies?.[session.oauthPkceCookieName],
      session.secret
    );

    if (!expectedState || expectedState !== state) {
      return res.status(400).json({ error: 'Invalid authorization state' });
    }

    if (!codeVerifier) {
      return res.status(400).json({ error: 'Missing PKCE verifier' });
    }

    const tokenResponse = await exchangeCodeForToken(code, codeVerifier);
    const grantedScope = tokenResponse.scope || '';
    const missingScopes = getMissingScopes(grantedScope);
    const sessionRecord = sessionStore.createSession({
      accessToken: tokenResponse.access_token,
      refreshToken: tokenResponse.refresh_token,
      patientId: tokenResponse.patient || null,
      encounterId: tokenResponse.encounter || null,
      userId: tokenResponse.fhirUser || null,
      scope: grantedScope,
    });

    logger.info('OAuth callback succeeded', {
      patientId: sessionRecord.patientId,
      encounterId: sessionRecord.encounterId,
      grantedScope,
      missingScopes,
    });

    const cookies = [
      clearCookieHeader(session.oauthStateCookieName),
      clearCookieHeader(session.oauthPkceCookieName),
      getSessionCookieHeader(sessionRecord.id),
    ];

    res.setHeader('Set-Cookie', cookies);
    res.json({
      authenticated: true,
      patientId: sessionRecord.patientId,
      encounterId: sessionRecord.encounterId,
      userId: sessionRecord.userId,
      grantedScope,
      missingScopes,
    });
  } catch (error) {
    logger.error('OAuth callback failed', { error: error.message });
    res.status(500).json({
      error: 'Authentication failed',
      detail: error.message,
    });
  }
};

exports.verifyToken = (req, res) => {
  if (!req.authSession) {
    return res.status(401).json({ authenticated: false });
  }

  res.json({
    authenticated: true,
    patientId: req.authSession.patientId,
    encounterId: req.authSession.encounterId,
    userId: req.authSession.userId,
    missingScopes: getMissingScopes(req.authSession.scope),
    expiresAt: req.authSession.expiresAt,
  });
};

exports.refreshToken = async (req, res) => {
  try {
    if (!req.authSession || !req.sessionId) {
      return res.status(401).json({ error: 'No active session' });
    }

    if (!req.authSession.refreshToken) {
      return res.status(400).json({ error: 'No refresh token available' });
    }

    const refreshedToken = await refreshEpicToken(req.authSession.refreshToken);
    const updatedSession = sessionStore.updateSession(req.sessionId, {
      accessToken: refreshedToken.access_token,
      refreshToken: refreshedToken.refresh_token || req.authSession.refreshToken,
      scope: refreshedToken.scope || req.authSession.scope,
    });

    if (!updatedSession) {
      return res.status(401).json({ error: 'Session expired' });
    }

    res.setHeader('Set-Cookie', getSessionCookieHeader(updatedSession.id));
    res.json({
      authenticated: true,
      patientId: updatedSession.patientId,
      encounterId: updatedSession.encounterId,
      userId: updatedSession.userId,
      missingScopes: getMissingScopes(updatedSession.scope),
      expiresAt: updatedSession.expiresAt,
    });
  } catch (error) {
    logger.error('Epic token refresh failed', { error: error.message });
    res.status(401).json({ error: 'Session expired. Please log in again.' });
  }
};

exports.logout = (req, res) => {
  const { session } = getConfig();
  if (req.sessionId) {
    sessionStore.deleteSession(req.sessionId);
  }

  res.setHeader('Set-Cookie', clearCookieHeader(session.cookieName));
  res.status(204).send();
};
