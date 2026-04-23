import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { alpha } from '@mui/material/styles';
import { Box, CircularProgress, Container, Typography } from '@mui/material';

// Components
import Header from './components/Header';
import ProtectedRoute from './components/ProtectedRoute';

// Pages
import LoginPage from './pages/LoginPage';
import PatientSearchPage from './pages/PatientSearchPage';
import PatientDetailPage from './pages/PatientDetailPage';
import AuthCallbackPage from './pages/AuthCallbackPage';

// Context
import { useAuth } from './context/AuthContext';

const App: React.FC = () => {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <Box
        sx={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          px: 3,
        }}
      >
        <Box
          sx={{
            width: 'min(520px, 100%)',
            p: { xs: 4, md: 5 },
            borderRadius: 8,
            background: `linear-gradient(135deg, ${alpha('#fffaf2', 0.92)}, ${alpha('#f4ead7', 0.78)})`,
            border: `1px solid ${alpha('#14211f', 0.1)}`,
            boxShadow: 'var(--app-shadow)',
            textAlign: 'center',
            animation: 'riseIn 0.7s ease-out',
          }}
        >
          <Typography variant="overline" sx={{ display: 'block', mb: 1 }}>
            ChartScribe AI
          </Typography>
          <Typography variant="h3" sx={{ mb: 1.5 }}>
            Preparing the clinical workspace
          </Typography>
          <Typography color="text.secondary" sx={{ mb: 3 }}>
            Verifying your SMART on FHIR session and loading patient context.
          </Typography>
          <CircularProgress />
        </Box>
      </Box>
    );
  }

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        minHeight: '100vh',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      <Box
        aria-hidden
        sx={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          '&::before, &::after': {
            content: '""',
            position: 'absolute',
            borderRadius: '50%',
            filter: 'blur(6px)',
            animation: 'floatField 12s ease-in-out infinite',
          },
          '&::before': {
            width: 280,
            height: 280,
            top: 96,
            right: -80,
            background: alpha('#d7a85d', 0.18),
          },
          '&::after': {
            width: 220,
            height: 220,
            left: -80,
            bottom: 140,
            background: alpha('#195c5a', 0.12),
            animationDelay: '1.5s',
          },
        }}
      />
      <Header />
      <Container
        component="main"
        maxWidth={false}
        sx={{
          flexGrow: 1,
          py: { xs: 2.5, md: 3.5 },
          px: { xs: 1.5, sm: 2.5, md: 3 },
          position: 'relative',
          zIndex: 1,
          width: '100%',
          maxWidth: 1480,
          mx: 'auto',
        }}
      >
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/auth/callback" element={<AuthCallbackPage />} />
          
          <Route 
            path="/patients" 
            element={
              <ProtectedRoute>
                <PatientSearchPage />
              </ProtectedRoute>
            } 
          />
          
          <Route 
            path="/patients/:id" 
            element={
              <ProtectedRoute>
                <PatientDetailPage />
              </ProtectedRoute>
            } 
          />
          
          <Route 
            path="/" 
            element={
              isAuthenticated ? 
                <Navigate to="/patients" replace /> : 
                <Navigate to="/login" replace />
            } 
          />
        </Routes>
      </Container>
    </Box>
  );
};

export default App;
