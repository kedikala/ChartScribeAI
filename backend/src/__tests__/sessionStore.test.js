const sessionStore = require('../lib/sessionStore');

describe('sessionStore', () => {
  afterEach(() => {
    sessionStore.clear();
  });

  it('creates and retrieves a session record', () => {
    const session = sessionStore.createSession({
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
      patientId: 'patient-123',
      scope: 'user/Patient.read',
    });

    const storedSession = sessionStore.getSession(session.id);

    expect(storedSession).not.toBeNull();
    expect(storedSession.patientId).toBe('patient-123');
    expect(storedSession.accessToken).toBe('access-token');
  });

  it('drops expired sessions', () => {
    const session = sessionStore.createSession({
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
      patientId: 'patient-123',
      scope: 'user/Patient.read',
    });

    sessionStore.sessions.set(session.id, {
      ...session,
      expiresAt: new Date(Date.now() - 1000).toISOString(),
    });

    expect(sessionStore.getSession(session.id)).toBeNull();
  });
});
