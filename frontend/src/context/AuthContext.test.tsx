import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { AuthProvider, useAuth } from './AuthContext';

jest.mock('../services/api', () => ({
  authApi: {
    verifyToken: jest.fn(),
    refreshToken: jest.fn(),
    logout: jest.fn(),
  },
}));

const { authApi } = require('../services/api');

const AuthProbe = () => {
  const auth = useAuth();

  if (auth.isLoading) {
    return <div>loading</div>;
  }

  return (
    <div>
      {auth.isAuthenticated
        ? `authenticated:${auth.patientId}:${auth.missingScopes.join(',')}`
        : 'anonymous'}
    </div>
  );
};

describe('AuthProvider', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('hydrates authenticated session state from the backend', async () => {
    authApi.verifyToken.mockResolvedValue({
      data: {
        authenticated: true,
        patientId: 'patient-123',
        missingScopes: ['user/Observation.read'],
      },
    });

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>
    );

    await waitFor(() =>
      expect(screen.getByText('authenticated:patient-123:user/Observation.read')).toBeInTheDocument()
    );
  });

  it('falls back to anonymous state when session verification fails', async () => {
    authApi.verifyToken.mockRejectedValue(new Error('unauthorized'));

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>
    );

    await waitFor(() => expect(screen.getByText('anonymous')).toBeInTheDocument());
  });
});
