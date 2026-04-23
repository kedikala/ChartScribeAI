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
import MedicalInformationIcon from '@mui/icons-material/MedicalInformation';
import EventIcon from '@mui/icons-material/Event';
import HealthAndSafetyIcon from '@mui/icons-material/HealthAndSafety';
import { getCodeableConceptDisplay } from '../utils/fhirHelpers';

interface ConditionListProps {
  conditions: any;
}

const ConditionList: React.FC<ConditionListProps> = ({ conditions }) => {
  const theme = useTheme();
  
  if (!conditions.entry || conditions.entry.length === 0) {
    return (
      <Typography variant="body2" color="text.secondary">
        No conditions recorded for this patient.
      </Typography>
    );
  }
  
  // Sort conditions by clinical status (active first)
  const sortedConditions = [...conditions.entry].sort((a, b) => {
    const isActiveA = a.resource.clinicalStatus?.coding?.[0]?.code === 'active';
    const isActiveB = b.resource.clinicalStatus?.coding?.[0]?.code === 'active';
    const recordedA = new Date(a.resource.recordedDate || a.resource.onsetDateTime || 0).getTime();
    const recordedB = new Date(b.resource.recordedDate || b.resource.onsetDateTime || 0).getTime();
    
    if (isActiveA && !isActiveB) return -1;
    if (!isActiveA && isActiveB) return 1;
    return recordedB - recordedA;
  });
  
  // Helper function to get status color
  const getStatusColor = (condition: any): 'success' | 'error' | 'warning' | 'info' | 'primary' => {
    if (!condition.clinicalStatus?.coding?.[0]?.code) return 'primary';
    
    switch (condition.clinicalStatus.coding[0].code) {
      case 'active':
        return 'error';
      case 'resolved':
        return 'success';
      case 'remission':
        return 'warning';
      case 'inactive':
        return 'info';
      default:
        return 'primary';
    }
  };
  
  // Helper function to format date
  const formatDate = (dateString: string | undefined): string => {
    if (!dateString) return 'Unknown';
    
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString(undefined, { 
        year: 'numeric', 
        month: 'short', 
        day: 'numeric' 
      });
    } catch (_e) {
      return dateString;
    }
  };
  
  return (
    <List disablePadding>
      {sortedConditions.map((entry: any, index: number) => {
        const condition = entry.resource;
        
        // Extract condition information
        const display = getCodeableConceptDisplay(condition.code, 'Unknown Condition');
        const status = condition.clinicalStatus?.coding?.[0]?.code || 'unknown';
        const statusDisplay = status.charAt(0).toUpperCase() + status.slice(1);
        const onsetDate = condition.onsetDateTime || condition.onsetPeriod?.start;
        const recordedDate = condition.recordedDate;
        const category = getCodeableConceptDisplay(condition.category?.[0], '');
        const statusColor = getStatusColor(condition);
        
        // Get border color based on status
        const borderColor = theme.palette[statusColor].main;
        
        return (
          <React.Fragment key={index}>
            {index > 0 && <Divider />}
            <Paper 
              elevation={0} 
              sx={{ 
                mb: 1, 
                p: 1, 
                backgroundColor: status === 'active' ? 'rgba(211, 47, 47, 0.08)' : 'transparent',
                borderLeft: `4px solid ${borderColor}`
              }}
            >
              <ListItem alignItems="flex-start" sx={{ px: 1 }}>
                <ListItemText
                  primary={
                    <Box sx={{ display: 'flex', alignItems: 'center', mb: 0.5 }}>
                      <MedicalInformationIcon sx={{ mr: 1, color: theme.palette.primary.main }} />
                      <Typography variant="subtitle1" component="span" fontWeight="medium">
                        {display}
                      </Typography>
                      {category && (
                        <Chip 
                          label={category} 
                          size="small" 
                          color="default" 
                          sx={{ ml: 1, height: 20 }} 
                        />
                      )}
                    </Box>
                  }
                  secondary={
                    <Box sx={{ ml: 4 }}>
                      {onsetDate && (
                        <Typography variant="body2" component="div" sx={{ display: 'flex', alignItems: 'center', mb: 0.5 }}>
                          <EventIcon fontSize="small" sx={{ mr: 1, color: theme.palette.text.secondary, fontSize: '1rem' }} />
                          Onset: {formatDate(onsetDate)}
                        </Typography>
                      )}
                      
                      {recordedDate && (
                        <Typography variant="body2" component="div" sx={{ display: 'flex', alignItems: 'center', mb: 0.5 }}>
                          <HealthAndSafetyIcon fontSize="small" sx={{ mr: 1, color: theme.palette.text.secondary, fontSize: '1rem' }} />
                          Recorded: {formatDate(recordedDate)}
                        </Typography>
                      )}
                    </Box>
                  }
                />
                <Chip 
                  label={statusDisplay} 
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

export default ConditionList;
