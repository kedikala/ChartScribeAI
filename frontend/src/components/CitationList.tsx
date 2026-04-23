import React from 'react';
import { alpha } from '@mui/material/styles';
import { Box, Typography, Link, Chip } from '@mui/material';
import { LocalHospital, Science, Language } from '@mui/icons-material';
import { Citation } from '../types/chat';

interface CitationListProps {
  citations: Citation[];
}

const CitationList: React.FC<CitationListProps> = ({ citations }) => {
  const getSourceIcon = (type: string) => {
    switch (type) {
      case 'fhir': return <LocalHospital sx={{ fontSize: 16 }} />;
      case 'pubmed': return <Science sx={{ fontSize: 16 }} />;
      case 'web': return <Language sx={{ fontSize: 16 }} />;
      default: return <Language sx={{ fontSize: 16 }} />;
    }
  };

  const getReliabilityColor = (reliability: string) => {
    switch (reliability) {
      case 'primary': return 'success';
      case 'peer_reviewed': return 'info';
      case 'web': return 'default';
      default: return 'default';
    }
  };

  return (
    <Box
      sx={{
        mt: 1.5,
        p: 1.5,
        backgroundColor: alpha('#fffaf2', 0.72),
        border: `1px solid ${alpha('#14211f', 0.08)}`,
        borderRadius: 3,
      }}
    >
      <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 'bold' }}>
        Sources:
      </Typography>
      {citations.map((citation, index) => (
        <Box key={index} sx={{ mt: 1, display: 'flex', alignItems: 'center', gap: 1 }}>
          <Typography variant="caption" sx={{ minWidth: '20px' }}>
            [{index + 1}]
          </Typography>
          {getSourceIcon(citation.type)}
          <Typography variant="caption" sx={{ flex: 1 }}>
            {citation.url ? (
              <Link href={citation.url} target="_blank" rel="noopener">
                {citation.source}
              </Link>
            ) : (
              citation.source
            )}
          </Typography>
          <Chip 
            label={citation.reliability} 
            size="small" 
            color={getReliabilityColor(citation.reliability) as any}
            sx={{ fontSize: '0.6rem', height: '16px' }}
          />
          <Typography variant="caption" color="text.secondary">
            {new Date(citation.timestamp).toLocaleString()}
          </Typography>
        </Box>
      ))}
    </Box>
  );
};

export default CitationList;
