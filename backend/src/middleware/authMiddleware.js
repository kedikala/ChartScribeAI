const { getConfig } = require('../config/env');
const { parseCookies, unsignCookieValue } = require('../lib/cookies');
const sessionStore = require('../lib/sessionStore');
const FhirService = require('../services/fhirService');

function loadSession(req, _res, next) {
  const { session, epic } = getConfig();
  req.cookies = parseCookies(req.headers.cookie || '');

  const signedSessionId = req.cookies[session.cookieName];
  if (!signedSessionId) {
    return next();
  }

  const sessionId = unsignCookieValue(signedSessionId, session.secret);
  if (!sessionId) {
    return next();
  }

  const authSession = sessionStore.getSession(sessionId);
  if (!authSession) {
    return next();
  }

  req.sessionId = sessionId;
  req.authSession = authSession;
  req.fhirService = new FhirService({
    baseUrl: epic.fhirBaseUrl,
    accessToken: authSession.accessToken,
    scope: authSession.scope,
    patientMrnSystem: epic.patientMrnSystem,
  });

  return next();
}

function requireSession(req, res, next) {
  return loadSession(req, res, () => {
    if (!req.authSession) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    return next();
  });
}

module.exports = {
  loadSession,
  requireSession,
};
