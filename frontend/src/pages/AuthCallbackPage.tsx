import React, { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Box, Typography, CircularProgress, Button } from '@mui/material';
import { useAuth } from '../context/AuthContext';
import { authApi } from '../services/api';

const CALLBACK_SESSION_KEY = 'chartscribe_auth_callback_key';

const AuthCallbackPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handleCallback = async () => {
      try {
        const params = new URLSearchParams(location.search);
        const code = params.get('code');
        const state = params.get('state');

        if (!code) {
          throw new Error('Authorization code not found in the callback URL');
        }

        const callbackKey = `${code}:${state || ''}`;
        const previousCallbackKey = sessionStorage.getItem(CALLBACK_SESSION_KEY);
        if (previousCallbackKey === callbackKey) {
          return;
        }

        sessionStorage.setItem(CALLBACK_SESSION_KEY, callbackKey);
        window.history.replaceState({}, document.title, '/auth/callback');
        const response = await authApi.handleCallback(code, state);

        if (!response.data?.authenticated) {
          throw new Error('No authenticated session received from server');
        }

        login(response.data);
        sessionStorage.removeItem(CALLBACK_SESSION_KEY);

        if (response.data.patientId) {
          navigate(`/patients/${response.data.patientId}`, { replace: true });
          return;
        }

        navigate('/patients', { replace: true });
      } catch (err: any) {
        sessionStorage.removeItem(CALLBACK_SESSION_KEY);
        const backendMessage = err?.response?.data?.detail || err?.response?.data?.error;
        setError(backendMessage || err.message || 'Authentication failed. Please try again.');
      }
    };

    handleCallback();
  }, [location, login, navigate]);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', mt: 8 }}>
      {error ? (
        <>
          <Typography color="error" variant="h6" gutterBottom>
            Authentication Error
          </Typography>
          <Typography color="error" sx={{ mb: 3 }}>
            {error}
          </Typography>
          <Button variant="contained" color="primary" onClick={() => navigate('/login')}>
            Return to Login
          </Button>
        </>
      ) : (
        <>
          <CircularProgress size={60} />
          <Typography variant="h6" sx={{ mt: 2 }}>
            Completing authentication...
          </Typography>
        </>
      )}
    </Box>
  );
};

export default AuthCallbackPage;
