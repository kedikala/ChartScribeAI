function readRequiredEnv(name: 'REACT_APP_API_URL'): string {
  const value = process.env[name];

  if (value && value.trim() !== '') {
    return value.trim();
  }

  if (process.env.NODE_ENV === 'test') {
    return 'http://localhost:8000/api';
  }

  throw new Error(`Missing required environment variable: ${name}`);
}

export const appConfig = {
  apiUrl: readRequiredEnv('REACT_APP_API_URL'),
};
