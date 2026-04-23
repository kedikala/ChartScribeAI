function createBadRequest(message) {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
}

function requireString(value, fieldName) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw createBadRequest(`${fieldName} is required`);
  }

  return value.trim();
}

module.exports = {
  createBadRequest,
  requireString,
};
