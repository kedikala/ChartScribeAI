import React from 'react';
import { alpha } from '@mui/material/styles';
import { Chip } from '@mui/material';
import { 
  LocalHospital, 
  Science, 
  Search, 
  Memory,
  Http 
} from '@mui/icons-material';

interface ToolIndicatorProps {
  toolName: string;
}

const ToolIndicator: React.FC<ToolIndicatorProps> = ({ toolName }) => {
  const getToolInfo = (tool: string) => {
    if (tool.includes('patient_medications')) return { icon: <LocalHospital />, label: 'Medications', color: 'primary' };
    if (tool.includes('patient_conditions')) return { icon: <LocalHospital />, label: 'Conditions', color: 'primary' };
    if (tool.includes('patient_observations')) return { icon: <LocalHospital />, label: 'Lab Results', color: 'primary' };
    if (tool.includes('patient_demographics')) return { icon: <LocalHospital />, label: 'Demographics', color: 'primary' };
    if (tool.includes('pubmed')) return { icon: <Science />, label: 'PubMed', color: 'info' };
    if (tool.includes('search') || tool.includes('tavily')) return { icon: <Search />, label: 'Web Search', color: 'secondary' };
    if (tool.includes('memory')) return { icon: <Memory />, label: 'Memory', color: 'default' };
    return { icon: <Http />, label: tool, color: 'default' };
  };

  const { icon, label, color } = getToolInfo(toolName);

  return (
    <Chip
      icon={icon}
      label={label}
      size="small"
      color={color as any}
      variant="outlined"
      sx={{
        mr: 0.5,
        mb: 0.5,
        bgcolor: alpha('#fffaf2', 0.28),
      }}
    />
  );
};

export default ToolIndicator;
