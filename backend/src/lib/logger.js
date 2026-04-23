const REDACTED = '[REDACTED]';
const SENSITIVE_KEY_PATTERN = /(authorization|token|secret|password|cookie|key)/i;

function sanitizeValue(value) {
  if (Array.isArray(value)) {
    return value.map(sanitizeValue);
  }

  if (value && typeof value === 'object') {
    return Object.entries(value).reduce((sanitized, [key, nestedValue]) => {
      sanitized[key] = SENSITIVE_KEY_PATTERN.test(key)
        ? REDACTED
        : sanitizeValue(nestedValue);
      return sanitized;
    }, {});
  }

  return value;
}

function write(level, message, meta) {
  const timestamp = new Date().toISOString();
  const output = [`[${timestamp}]`, level.toUpperCase(), message];

  if (meta && Object.keys(meta).length > 0) {
    output.push(JSON.stringify(sanitizeValue(meta)));
  }

  const method = level === 'error' ? 'error' : 'log';
  console[method](output.join(' '));
}

module.exports = {
  info(message, meta = {}) {
    write('info', message, meta);
  },
  warn(message, meta = {}) {
    write('warn', message, meta);
  },
  error(message, meta = {}) {
    write('error', message, meta);
  },
  sanitizeValue,
};
