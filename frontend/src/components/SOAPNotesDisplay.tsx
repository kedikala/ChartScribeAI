import React from 'react';
import {
  Box,
  Typography,
  Paper,
  Divider,
  Chip,
  Alert
} from '@mui/material';

interface SOAPNotes {
  subjective?: string;
  objective?: string;
  assessment?: string;
  plan?: string;
  billingCodes?: string;
  raw?: string;
}

interface SOAPNotesDisplayProps {
  soapNotes: SOAPNotes;
  transcript: string;
  patientName?: string;
}

export const SOAPNotesDisplay: React.FC<SOAPNotesDisplayProps> = ({
  soapNotes,
  transcript,
  patientName
}) => {
  const hasStructuredNotes = soapNotes.subjective || soapNotes.objective || soapNotes.assessment || soapNotes.plan;

  return (
    <Box sx={{ mt: 3 }}>
      <Typography variant="h5" gutterBottom>
        Generated SOAP Notes
        {patientName && (
          <Typography variant="subtitle1" color="text.secondary" component="span" sx={{ ml: 2 }}>
            for {patientName}
          </Typography>
        )}
      </Typography>

      {/* Transcript Section */}
      <Paper elevation={1} sx={{ p: 2, mb: 3, bgcolor: 'grey.50' }}>
        <Typography variant="h6" gutterBottom>
          📝 Transcript
        </Typography>
        <Typography variant="body2" sx={{ fontStyle: 'italic' }}>
          {transcript}
        </Typography>
      </Paper>

      {/* SOAP Notes */}
      {hasStructuredNotes ? (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {/* Subjective */}
          {soapNotes.subjective && (
            <Paper elevation={2} sx={{ p: 3 }}>
              <Typography variant="h6" color="primary" gutterBottom>
                S - Subjective
              </Typography>
              <Typography variant="body1">
                {soapNotes.subjective}
              </Typography>
            </Paper>
          )}

          {/* Objective */}
          {soapNotes.objective && (
            <Paper elevation={2} sx={{ p: 3 }}>
              <Typography variant="h6" color="primary" gutterBottom>
                O - Objective
              </Typography>
              <Typography variant="body1">
                {soapNotes.objective}
              </Typography>
            </Paper>
          )}

          {/* Assessment */}
          {soapNotes.assessment && (
            <Paper elevation={2} sx={{ p: 3 }}>
              <Typography variant="h6" color="primary" gutterBottom>
                A - Assessment
              </Typography>
              <Typography variant="body1">
                {soapNotes.assessment}
              </Typography>
            </Paper>
          )}

          {/* Plan */}
          {soapNotes.plan && (
            <Paper elevation={2} sx={{ p: 3 }}>
              <Typography variant="h6" color="primary" gutterBottom>
                P - Plan
              </Typography>
              <Typography variant="body1">
                {soapNotes.plan}
              </Typography>
            </Paper>
          )}

          {/* Billing Codes */}
          {soapNotes.billingCodes && (
            <Paper elevation={2} sx={{ p: 3, bgcolor: 'success.50' }}>
              <Typography variant="h6" color="success.main" gutterBottom>
                💰 Suggested Billing Codes
              </Typography>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                {soapNotes.billingCodes
                  .split(/[-•]\s*/)
                  .filter(code => code.trim() && /^(CPT|ICD-10)/.test(code.trim()))
                  .map((code, index) => (
                    <Chip
                      key={index}
                      label={code.trim().split(':')[0]}
                      color="success"
                      variant="outlined"
                      size="small"
                    />
                  ))}
              </Box>
            </Paper>
          )}
        </Box>
      ) : (
        <Alert severity="info">
          <Typography variant="body1">
            {soapNotes.raw || 'SOAP notes could not be structured. Please review the transcript above.'}
          </Typography>
        </Alert>
      )}

      <Divider sx={{ my: 3 }} />
      
      <Typography variant="caption" color="text.secondary">
        Generated on {new Date().toLocaleString()} • Review for accuracy before use
      </Typography>
    </Box>
  );
};
