import React, { useState } from 'react';
import { Alert, AlertTitle, Box, Chip, Collapse, IconButton, Stack, Typography } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';

interface ScopeWarningBannerProps {
  missingScopes?: string[];
}

const ScopeWarningBanner: React.FC<ScopeWarningBannerProps> = ({ missingScopes = [] }) => {
  const [open, setOpen] = useState(true);

  if (missingScopes.length === 0) {
    return null;
  }

  const resourceMap: Record<string, string> = {
    'user/Patient.read': 'Patient Demographics',
    'user/Condition.read': 'Medical Conditions',
    'user/MedicationRequest.read': 'Medications',
    'user/Observation.read': 'Lab Results',
    'user/AllergyIntolerance.read': 'Allergies',
    'user/Immunization.read': 'Immunizations'
  };

  return (
    <Collapse in={open}>
      <Alert
        severity="warning"
        action={
          <IconButton
            aria-label="close"
            color="inherit"
            size="small"
            onClick={() => setOpen(false)}
          >
            <CloseIcon fontSize="inherit" />
          </IconButton>
        }
        sx={{ mb: 2 }}
      >
        <AlertTitle>Limited Data Access</AlertTitle>
        <Box>
          <Typography variant="body2" sx={{ mb: 1.5 }}>
            Your current session has limited access to patient data. The following chart areas may not be available.
          </Typography>
          <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', gap: 1, mb: 1.5 }}>
            {missingScopes.map((scope, index) => (
              <Chip key={index} label={resourceMap[scope] || scope} size="small" variant="outlined" />
            ))}
          </Stack>
          <Typography variant="body2">
            This usually comes from Epic sandbox permission restrictions rather than a front-end issue.
          </Typography>
        </Box>
      </Alert>
    </Collapse>
  );
};

export default ScopeWarningBanner;
