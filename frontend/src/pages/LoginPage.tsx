import React, { useEffect, useState } from 'react';
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Grid,
  Paper,
  Typography,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import LockOpenRoundedIcon from '@mui/icons-material/LockOpenRounded';
import AutoAwesomeRoundedIcon from '@mui/icons-material/AutoAwesomeRounded';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { authApi } from '../services/api';

const LoginPage: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/patients');
    }
  }, [isAuthenticated, navigate]);

  const handleStandaloneLogin = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await authApi.getLaunchUrl();

      if (response.data?.launchUrl) {
        window.location.href = response.data.launchUrl;
        return;
      }

      throw new Error('No launch URL received from server');
    } catch (err: any) {
      setError(err.message || 'Failed to initiate launch. Please try again.');
      setLoading(false);
    }
  };

  return (
    <Grid container spacing={3} alignItems="start">
      <Grid item xs={12} lg={6}>
        <Box sx={{ pt: { xs: 0, md: 2 }, animation: 'riseIn 0.55s ease-out' }}>
          <Chip
            icon={<AutoAwesomeRoundedIcon />}
            label="Epic SMART on FHIR"
            color="secondary"
            sx={{ mb: 2 }}
          />
          <Typography variant="h2" sx={{ maxWidth: 620, mb: 1.5 }}>
            Chart review, note drafting, and AI support in one place.
          </Typography>
          <Typography variant="h6" color="text.secondary" sx={{ maxWidth: 560, mb: 3 }}>
            Start a standalone Epic login and move into the patient workspace.
          </Typography>
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            <Chip label="Patient search" variant="outlined" />
            <Chip label="Voice to SOAP" variant="outlined" />
            <Chip label="Chart-aware questions" variant="outlined" />
          </Box>
        </Box>
      </Grid>

      <Grid item xs={12} lg={6}>
        <Paper
          sx={{
            p: { xs: 2.25, md: 3 },
            borderRadius: 6,
            animation: 'riseIn 0.65s ease-out',
          }}
        >
          <Typography variant="overline">Secure Entry</Typography>
          <Typography variant="h4" sx={{ mb: 0.75 }}>
            Access the workspace
          </Typography>
          <Typography color="text.secondary" sx={{ mb: 2.5 }}>
            Start a standalone Epic login.
          </Typography>
          <Button
            variant="contained"
            fullWidth
            size="large"
            startIcon={loading ? undefined : <LockOpenRoundedIcon />}
            onClick={handleStandaloneLogin}
            disabled={loading}
          >
            {loading ? <CircularProgress size={24} color="inherit" /> : 'Launch Epic Login'}
          </Button>

          {error && (
            <Typography color="error" sx={{ mt: 2.5 }}>
              {error}
            </Typography>
          )}

          <Box
            sx={{
              mt: 2.5,
              pt: 2,
              borderTop: `1px solid ${alpha('#14211f', 0.08)}`,
            }}
          >
            <Typography variant="body2" color="text.secondary">
              Epic sandbox data resets regularly.
            </Typography>
          </Box>
        </Paper>
      </Grid>
    </Grid>
  );
};

export default LoginPage;
