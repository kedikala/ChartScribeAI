describe('appConfig', () => {
  afterEach(() => {
    delete process.env.REACT_APP_API_URL;
    jest.resetModules();
  });

  it('reads the API URL from the environment', () => {
    process.env.REACT_APP_API_URL = 'https://example.com/api';
    const { appConfig } = require('./config');

    expect(appConfig.apiUrl).toBe('https://example.com/api');
  });
});

export {};
