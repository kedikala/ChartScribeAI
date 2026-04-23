const crypto = require('crypto');

function parseCookies(cookieHeader = '') {
  return cookieHeader.split(';').reduce((cookies, part) => {
    const [rawName, ...rawValueParts] = part.trim().split('=');
    if (!rawName) {
      return cookies;
    }

    const value = rawValueParts.join('=');
    cookies[rawName] = decodeURIComponent(value || '');
    return cookies;
  }, {});
}

function createSignature(value, secret) {
  return crypto.createHmac('sha256', secret).update(value).digest('base64url');
}

function signCookieValue(value, secret) {
  return `${value}.${createSignature(value, secret)}`;
}

function unsignCookieValue(signedValue, secret) {
  if (!signedValue) {
    return null;
  }

  const lastSeparatorIndex = signedValue.lastIndexOf('.');
  if (lastSeparatorIndex === -1) {
    return null;
  }

  const value = signedValue.slice(0, lastSeparatorIndex);
  const providedSignature = signedValue.slice(lastSeparatorIndex + 1);
  const expectedSignature = createSignature(value, secret);

  if (providedSignature.length !== expectedSignature.length) {
    return null;
  }

  if (!crypto.timingSafeEqual(Buffer.from(providedSignature), Buffer.from(expectedSignature))) {
    return null;
  }

  return value;
}

function buildSetCookie(name, value, options = {}) {
  const {
    httpOnly = true,
    sameSite = 'Lax',
    secure = false,
    path = '/',
    maxAge,
  } = options;

  const parts = [`${name}=${encodeURIComponent(value)}`, `Path=${path}`, `SameSite=${sameSite}`];

  if (typeof maxAge === 'number') {
    parts.push(`Max-Age=${Math.max(0, Math.floor(maxAge / 1000))}`);
  }

  if (httpOnly) {
    parts.push('HttpOnly');
  }

  if (secure) {
    parts.push('Secure');
  }

  return parts.join('; ');
}

module.exports = {
  parseCookies,
  signCookieValue,
  unsignCookieValue,
  buildSetCookie,
};
