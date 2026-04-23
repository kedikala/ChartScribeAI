const OPERATION_ALIASES = {
  r: 'read',
  s: 'search',
  c: 'create',
  u: 'update',
  d: 'delete',
};

const WRITE_EQUIVALENTS = new Set(['write', 'create', 'update']);

function normalizeScopeToken(token) {
  if (!token || typeof token !== 'string') {
    return null;
  }

  const trimmedToken = token.trim();
  if (!trimmedToken) {
    return null;
  }

  const [scopeWithoutQuery] = trimmedToken.split('?');
  const lastDotIndex = scopeWithoutQuery.lastIndexOf('.');

  if (lastDotIndex === -1) {
    return scopeWithoutQuery;
  }

  const resourcePrefix = scopeWithoutQuery.slice(0, lastDotIndex);
  const operation = scopeWithoutQuery.slice(lastDotIndex + 1);

  return `${resourcePrefix}.${OPERATION_ALIASES[operation] || operation}`;
}

function getNormalizedScopes(scopeString = '') {
  return new Set(
    scopeString
      .split(' ')
      .map(normalizeScopeToken)
      .filter(Boolean)
  );
}

function getAcceptedOperations(operation) {
  if (WRITE_EQUIVALENTS.has(operation)) {
    return WRITE_EQUIVALENTS;
  }

  return new Set([operation]);
}

function hasGrantedScope(scopeString, requiredScope) {
  const normalizedRequiredScope = normalizeScopeToken(requiredScope);
  if (!normalizedRequiredScope) {
    return false;
  }

  const scopes = getNormalizedScopes(scopeString);
  if (scopes.has(normalizedRequiredScope)) {
    return true;
  }

  const lastDotIndex = normalizedRequiredScope.lastIndexOf('.');
  if (lastDotIndex === -1) {
    return false;
  }

  const resourcePrefix = normalizedRequiredScope.slice(0, lastDotIndex);
  const requiredOperation = normalizedRequiredScope.slice(lastDotIndex + 1);

  return Array.from(getAcceptedOperations(requiredOperation)).some((operation) =>
    scopes.has(`${resourcePrefix}.${operation}`)
  );
}

module.exports = {
  normalizeScopeToken,
  getNormalizedScopes,
  hasGrantedScope,
};
