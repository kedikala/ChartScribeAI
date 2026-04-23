const crypto = require('crypto');
const { getConfig } = require('../config/env');

class SessionStore {
  constructor() {
    this.sessions = new Map();
  }

  createSession(data) {
    const { session } = getConfig();
    const sessionId = crypto.randomBytes(32).toString('hex');
    const now = Date.now();
    const record = {
      ...data,
      id: sessionId,
      createdAt: new Date(now).toISOString(),
      updatedAt: new Date(now).toISOString(),
      expiresAt: new Date(now + session.ttlMs).toISOString(),
    };

    this.sessions.set(sessionId, record);
    return record;
  }

  getSession(sessionId) {
    const record = this.sessions.get(sessionId);
    if (!record) {
      return null;
    }

    if (new Date(record.expiresAt).getTime() <= Date.now()) {
      this.sessions.delete(sessionId);
      return null;
    }

    return record;
  }

  updateSession(sessionId, updates) {
    const existing = this.getSession(sessionId);
    if (!existing) {
      return null;
    }

    const { session } = getConfig();
    const nextRecord = {
      ...existing,
      ...updates,
      updatedAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + session.ttlMs).toISOString(),
    };

    this.sessions.set(sessionId, nextRecord);
    return nextRecord;
  }

  deleteSession(sessionId) {
    this.sessions.delete(sessionId);
  }

  clear() {
    this.sessions.clear();
  }
}

module.exports = new SessionStore();
