import React from 'react';
import {
  List,
  ListItem,
  ListItemText,
  Chip,
  Typography,
  Box,
  Divider,
  Paper,
  useTheme
} from '@mui/material';
import MedicationIcon from '@mui/icons-material/Medication';
import EventIcon from '@mui/icons-material/Event';
import LocalHospitalIcon from '@mui/icons-material/LocalHospital';
import AccessTimeIcon from '@mui/icons-material/AccessTime';

import {
  getMedicationDisplay,
  getMedicationDosage,
  getMedicationStatus,
  getMedicationReason,
  formatAuthoredDate,
  isPRNMedication,
  sortMedicationsByStatus,
  getMedicationStatusColor
} from '../utils/fhirHelpers';

interface MedicationListProps {
  medications: any;
}

const MedicationList: React.FC<MedicationListProps> = ({ medications }) => {
  const theme = useTheme();
  
  if (!medications.entry || medications.entry.length === 0) {
    return (
      <Typography variant="body2" color="text.secondary">
        No medications recorded for this patient.
      </Typography>
    );
  }
  
  // Sort medications by status (active first)
  const sortedMedications = sortMedicationsByStatus(medications.entry);
  
  // Helper function to get border color based on status
  const getBorderColor = (status: string): string => {
    const statusColor = getMedicationStatusColor(status);
    
    // Use type assertion to access the palette color
    return theme.palette[statusColor].main;
  };
  
  return (
    <List disablePadding>
      {sortedMedications.map((entry: any, index: number) => {
        const medication = entry.resource;
        
        // Extract medication information using helper functions
        const display = getMedicationDisplay(medication);
        const dosage = getMedicationDosage(medication);
        const status = getMedicationStatus(medication);
        const reason = getMedicationReason(medication);
        const authoredDate = formatAuthoredDate(medication);
        const isPRN = isPRNMedication(medication);
        const statusColor = getMedicationStatusColor(status);
        
        return (
          <React.Fragment key={index}>
            {index > 0 && <Divider />}
            <Paper 
              elevation={0} 
              sx={{ 
                mb: 1, 
                p: 1, 
                backgroundColor: status === 'active' ? 'rgba(76, 175, 80, 0.08)' : 'transparent',
                borderLeft: `4px solid ${getBorderColor(status)}`
              }}
            >
              <ListItem alignItems="flex-start" sx={{ px: 1 }}>
                <ListItemText
                  primary={
                    <Box sx={{ display: 'flex', alignItems: 'center', mb: 0.5 }}>
                      <MedicationIcon sx={{ mr: 1, color: theme.palette.primary.main }} />
                      <Typography variant="subtitle1" component="span" fontWeight="medium">
                        {display}
                      </Typography>
                      {isPRN && (
                        <Chip 
                          label="PRN" 
                          size="small" 
                          color="info" 
                          sx={{ ml: 1, height: 20 }} 
                        />
                      )}
                    </Box>
                  }
                  secondary={
                    <Box sx={{ ml: 4 }}>
                      <Typography variant="body2" component="div" sx={{ display: 'flex', alignItems: 'center', mb: 0.5 }}>
                        <AccessTimeIcon fontSize="small" sx={{ mr: 1, color: theme.palette.text.secondary, fontSize: '1rem' }} />
                        {dosage}
                      </Typography>
                      
                      {reason && (
                        <Typography variant="body2" component="div" sx={{ display: 'flex', alignItems: 'center', mb: 0.5 }}>
                          <LocalHospitalIcon fontSize="small" sx={{ mr: 1, color: theme.palette.text.secondary, fontSize: '1rem' }} />
                          For: {reason}
                        </Typography>
                      )}
                      
                      {authoredDate && (
                        <Typography variant="body2" component="div" sx={{ display: 'flex', alignItems: 'center', mb: 0.5 }}>
                          <EventIcon fontSize="small" sx={{ mr: 1, color: theme.palette.text.secondary, fontSize: '1rem' }} />
                          Prescribed: {authoredDate}
                        </Typography>
                      )}
                    </Box>
                  }
                />
                <Chip 
                  label={status.charAt(0).toUpperCase() + status.slice(1)} 
                  color={statusColor}
                  size="small" 
                  sx={{ alignSelf: 'flex-start', mt: 1 }}
                />
              </ListItem>
            </Paper>
          </React.Fragment>
        );
      })}
    </List>
  );
};

export default MedicationList;
