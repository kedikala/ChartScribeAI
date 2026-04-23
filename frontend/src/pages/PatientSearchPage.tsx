import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Grid,
  InputAdornment,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import CalendarMonthRoundedIcon from '@mui/icons-material/CalendarMonthRounded';
import ArrowOutwardRoundedIcon from '@mui/icons-material/ArrowOutwardRounded';
import PersonSearchRoundedIcon from '@mui/icons-material/PersonSearchRounded';
import BadgeRoundedIcon from '@mui/icons-material/BadgeRounded';
import MonitorHeartRoundedIcon from '@mui/icons-material/MonitorHeartRounded';
import CreditCardRoundedIcon from '@mui/icons-material/CreditCardRounded';
import { patientApi } from '../services/api';
import {
  calculateAge,
  formatDate as formatBirthDate,
  formatGender,
  getDisplayedMrn,
  getPatientName as safePatientName,
} from '../utils/patientDisplay';

interface Patient {
  id: string;
  name: string;
  gender: string;
  birthDate: string;
  identifier: string;
}

interface SearchFormErrors {
  name?: string;
  birthDate?: string;
  mrn?: string;
}

const isValidDateInput = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value);

const PatientSearchPage: React.FC = () => {
  const navigate = useNavigate();
  const [nameSearch, setNameSearch] = useState('');
  const [birthDateStr, setBirthDateStr] = useState('');
  const [mrnSearch, setMrnSearch] = useState('');
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searched, setSearched] = useState(false);
  const [formErrors, setFormErrors] = useState<SearchFormErrors>({});

  const trimmedName = nameSearch.trim();
  const trimmedMrn = mrnSearch.trim();

  const searchHint = useMemo(() => {
    if (trimmedMrn) {
      return 'Search by MRN alone, or add DOB to narrow the match.';
    }

    return 'Use name with DOB, or search by MRN.';
  }, [trimmedMrn]);

  const validateForm = () => {
    const nextErrors: SearchFormErrors = {};

    if (!trimmedName && !trimmedMrn && !birthDateStr) {
      nextErrors.name = 'Enter an MRN, or enter a patient name with DOB.';
    }

    if (trimmedName && !birthDateStr && !trimmedMrn) {
      nextErrors.birthDate = 'DOB is required when searching by name.';
    }

    if (birthDateStr && !isValidDateInput(birthDateStr)) {
      nextErrors.birthDate = 'DOB must be in YYYY-MM-DD format.';
    }

    if (birthDateStr && !trimmedName && !trimmedMrn) {
      nextErrors.birthDate = 'DOB cannot be searched by itself.';
    }

    if (trimmedMrn && !/^[A-Za-z0-9-]+$/.test(trimmedMrn)) {
      nextErrors.mrn = 'MRN can only contain letters, numbers, and hyphens.';
    }

    if (trimmedName && trimmedName.length < 2) {
      nextErrors.name = 'Enter at least 2 characters for the patient name.';
    }

    setFormErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSearch = async () => {
    if (!validateForm()) {
      setError(null);
      return;
    }

    try {
      setLoading(true);
      setError(null);
      setSearched(true);

      const response = await patientApi.searchPatients({
        name: trimmedName || undefined,
        identifier: trimmedMrn || undefined,
        birthdate: birthDateStr || undefined,
      });

      const patientList =
        response.data.entry?.map((entry: any) => {
          const resource = entry.resource;
          return {
            id: resource.id,
            name: safePatientName(resource),
            gender: resource.gender || 'Unknown',
            birthDate: resource.birthDate || 'Unknown',
            identifier: getDisplayedMrn(resource, trimmedMrn),
          };
        }) || [];

      setPatients(patientList);
    } catch (err: any) {
      const missingScope = err?.response?.data?.missingScope;
      if (missingScope) {
        setError(`Your Epic session is missing ${missingScope}. Sign in again with patient search scope enabled.`);
      } else {
        setError('Failed to search patients. Please try again.');
      }
      setPatients([]);
    } finally {
      setLoading(false);
    }
  };

  const handlePatientSelect = (patientId: string) => {
    navigate(`/patients/${patientId}`);
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Enter') {
      handleSearch();
    }
  };

  const handleFieldChange = (field: 'name' | 'birthDate' | 'mrn', value: string) => {
    setFormErrors((current) => ({ ...current, [field]: undefined }));

    if (field === 'name') {
      setNameSearch(value);
    } else if (field === 'birthDate') {
      setBirthDateStr(value);
    } else {
      setMrnSearch(value);
    }
  };

  return (
    <Box sx={{ display: 'grid', gap: 2.25, maxWidth: 1120, mx: 'auto', width: '100%' }}>
      <Paper
        sx={{
          p: { xs: 2.25, md: 2.75 },
          borderRadius: 4,
          background: `linear-gradient(135deg, ${alpha('#fffaf2', 0.9)}, ${alpha('#f0e3cf', 0.66)})`,
          animation: 'riseIn 0.5s ease-out',
        }}
      >
        <Typography variant="overline">Patient Search</Typography>
        <Typography variant="h3" sx={{ mb: 0.75 }}>
          Find a patient.
        </Typography>
        <Typography color="text.secondary">{searchHint}</Typography>
      </Paper>

      <Paper sx={{ p: { xs: 1.75, md: 2.25 }, borderRadius: 4, animation: 'riseIn 0.65s ease-out' }}>
        <Grid container spacing={2} alignItems="flex-start">
          <Grid item xs={12} md={4}>
            <TextField
              fullWidth
              label="Patient Name"
              placeholder="First or last name"
              value={nameSearch}
              onChange={(event) => handleFieldChange('name', event.target.value)}
              onKeyDown={handleKeyDown}
              error={Boolean(formErrors.name)}
              helperText={formErrors.name || 'Use with DOB unless you have MRN.'}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <PersonSearchRoundedIcon color="primary" />
                  </InputAdornment>
                ),
              }}
            />
          </Grid>
          <Grid item xs={12} md={3}>
            <TextField
              fullWidth
              label="Date of Birth"
              type="date"
              value={birthDateStr}
              onChange={(event) => handleFieldChange('birthDate', event.target.value)}
              onKeyDown={handleKeyDown}
              InputLabelProps={{ shrink: true }}
              error={Boolean(formErrors.birthDate)}
              helperText={formErrors.birthDate || 'Required for name-only search.'}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <CalendarMonthRoundedIcon color="primary" />
                  </InputAdornment>
                ),
              }}
            />
          </Grid>
          <Grid item xs={12} md={3}>
            <TextField
              fullWidth
              label="MRN"
              placeholder="Medical record number"
              value={mrnSearch}
              onChange={(event) => handleFieldChange('mrn', event.target.value)}
              onKeyDown={handleKeyDown}
              error={Boolean(formErrors.mrn)}
              helperText={formErrors.mrn || 'MRN can be searched by itself.'}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <CreditCardRoundedIcon color="primary" />
                  </InputAdornment>
                ),
              }}
            />
          </Grid>
          <Grid item xs={12} md={2}>
            <Button
              fullWidth
              variant="contained"
              size="large"
              startIcon={loading ? undefined : <SearchRoundedIcon />}
              onClick={handleSearch}
              disabled={loading}
              sx={{ height: 56 }}
            >
              {loading ? <CircularProgress size={24} color="inherit" /> : 'Search'}
            </Button>
          </Grid>
        </Grid>
      </Paper>

      {error && <Alert severity="error">{error}</Alert>}

      {searched && !loading && patients.length === 0 && !error && (
        <Alert severity="info">
          No patients matched this search. Try a different MRN, or use a tighter name and DOB combination.
        </Alert>
      )}

      {patients.length > 0 && (
        <Box sx={{ display: 'grid', gap: 1.5 }}>
          <Box>
            <Typography variant="overline">Search Results</Typography>
            <Typography variant="h4">{patients.length} patient match{patients.length === 1 ? '' : 'es'}</Typography>
          </Box>

          <Box sx={{ display: 'grid', gap: 1.5, maxWidth: 760 }}>
            {patients.map((patient, index) => {
              const age = calculateAge(patient.birthDate);

              return (
                <Paper
                  key={patient.id}
                  sx={{
                    p: 1.75,
                    borderRadius: 3.5,
                    minHeight: 0,
                    display: 'grid',
                    gap: 1,
                    alignContent: 'start',
                    border: `1px solid ${alpha('#14211f', 0.08)}`,
                    boxShadow: `0 12px 24px ${alpha('#14211f', 0.05)}`,
                    animation: 'riseIn 0.55s ease-out',
                    animationDelay: `${index * 0.05}s`,
                  }}
                >
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1.5, alignItems: 'flex-start' }}>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="h5" sx={{ mb: 0.2 }}>
                        {patient.name}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        {formatGender(patient.gender)}
                      </Typography>
                    </Box>
                    <Box
                      sx={{
                        width: 32,
                        height: 32,
                        borderRadius: 2,
                        display: 'grid',
                        placeItems: 'center',
                        bgcolor: alpha('#195c5a', 0.08),
                        color: 'primary.main',
                        flexShrink: 0,
                      }}
                    >
                      <MonitorHeartRoundedIcon sx={{ fontSize: 18 }} />
                    </Box>
                  </Box>

                  <Stack spacing={0.75}>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <CalendarMonthRoundedIcon sx={{ fontSize: 18, color: 'text.secondary' }} />
                      <Typography variant="body2" color="text.secondary">
                        DOB
                      </Typography>
                      <Typography variant="body1">
                        {formatBirthDate(patient.birthDate)}
                        {age !== null ? ` • Age ${age}` : ''}
                      </Typography>
                    </Stack>
                    <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0 }}>
                      <BadgeRoundedIcon sx={{ fontSize: 18, color: 'text.secondary' }} />
                      <Typography variant="body2" color="text.secondary">
                        MRN
                      </Typography>
                      <Typography variant="body1" sx={{ wordBreak: 'break-word' }}>
                        {patient.identifier}
                      </Typography>
                    </Stack>
                  </Stack>

                  <Button
                    variant="contained"
                    endIcon={<ArrowOutwardRoundedIcon />}
                    onClick={() => handlePatientSelect(patient.id)}
                    sx={{ mt: 0.25, justifySelf: 'start' }}
                  >
                    Open Workspace
                  </Button>
                </Paper>
              );
            })}
          </Box>
        </Box>
      )}
    </Box>
  );
};

export default PatientSearchPage;
