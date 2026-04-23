import React from 'react';
import {
  Box,
  Button,
  Chip,
  Stack,
  Typography,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import LogoutRoundedIcon from '@mui/icons-material/LogoutRounded';
import HubOutlinedIcon from '@mui/icons-material/HubOutlined';
import LoginRoundedIcon from '@mui/icons-material/LoginRounded';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const Header: React.FC = () => {
  const { isAuthenticated, logout, clearPatientContext } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isLoginRoute = location.pathname === '/login';

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };
  
  const handlePatientsClick = () => {
    // Clear the patient context to ensure we go to search page
    clearPatientContext();
    navigate('/patients');
  };

  return (
    <Box
      component="header"
      sx={{
        position: 'sticky',
        top: 0,
        zIndex: 20,
        px: { xs: 2, md: 3 },
        pt: { xs: 2, md: 3 },
      }}
    >
      <Box
        sx={{
          maxWidth: 1480,
          mx: 'auto',
          px: { xs: 2, md: 3 },
          py: 1.75,
          borderRadius: 5,
          border: `1px solid ${alpha('#14211f', 0.08)}`,
          background: `linear-gradient(135deg, ${alpha('#fffaf2', 0.9)}, ${alpha('#f2e7d5', 0.78)})`,
          backdropFilter: 'blur(24px)',
          boxShadow: `0 18px 40px ${alpha('#14211f', 0.08)}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 2,
          flexWrap: 'wrap',
        }}
      >
        <Stack
          direction="row"
          spacing={1.5}
          alignItems="center"
          sx={{ cursor: 'pointer' }}
          onClick={() => navigate(isAuthenticated ? '/patients' : '/login')}
        >
          <Box
            sx={{
              width: 44,
              height: 44,
              borderRadius: 2,
              display: 'grid',
              placeItems: 'center',
              background: 'linear-gradient(135deg, #195c5a, #113d4d)',
              color: 'primary.contrastText',
            }}
          >
            <HubOutlinedIcon />
          </Box>
          <Box>
            <Typography variant="subtitle2" color="text.secondary">
              Clinical Workspace
            </Typography>
            <Typography variant="h6" sx={{ lineHeight: 1.05 }}>
              ChartScribe AI
            </Typography>
          </Box>
          <Chip
            label={isAuthenticated ? 'SMART Session Active' : 'Epic Sandbox Ready'}
            size="small"
            color={isAuthenticated ? 'success' : 'secondary'}
            variant="outlined"
          />
        </Stack>

        <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap' }}>
          {isAuthenticated ? (
            <>
              <Button
                variant={location.pathname.startsWith('/patients') ? 'contained' : 'outlined'}
                startIcon={<SearchRoundedIcon />}
                onClick={handlePatientsClick}
              >
                Patient Search
              </Button>
              <Button
                variant="text"
                color="inherit"
                startIcon={<LogoutRoundedIcon />}
                onClick={handleLogout}
              >
                Logout
              </Button>
            </>
          ) : !isLoginRoute ? (
            <Button
              variant="contained"
              color="primary"
              startIcon={<LoginRoundedIcon />}
              onClick={() => navigate('/login')}
            >
              Login
            </Button>
          ) : null
          }
        </Stack>
      </Box>
    </Box>
  );
};

export default Header;
