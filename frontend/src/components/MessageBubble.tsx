import React from 'react';
import { alpha } from '@mui/material/styles';
import { Avatar, Box, Paper, Typography } from '@mui/material';
import { Person, SmartToy } from '@mui/icons-material';
import { ChatMessage } from '../types/chat';
import CitationList from './CitationList';
import ToolIndicator from './ToolIndicator';

interface MessageBubbleProps {
  message: ChatMessage;
}

const MessageBubble: React.FC<MessageBubbleProps> = ({ message }) => {
  const isUser = message.role === 'user';

  return (
    <Box
      sx={{
        display: 'flex',
        justifyContent: isUser ? 'flex-end' : 'flex-start',
        mb: 2,
      }}
    >
      <Box sx={{ maxWidth: { xs: '100%', md: '82%' } }}>
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            mb: 1,
            justifyContent: isUser ? 'flex-end' : 'flex-start',
            gap: 1,
          }}
        >
          <Avatar
            sx={{
              width: 32,
              height: 32,
              bgcolor: isUser ? alpha('#195c5a', 0.14) : alpha('#bf623f', 0.14),
              color: isUser ? 'primary.main' : 'secondary.main',
            }}
          >
            {isUser ? <Person fontSize="small" /> : <SmartToy fontSize="small" />}
          </Avatar>
          <Typography variant="caption" color="text.secondary">
            {isUser ? 'Clinician' : 'AI Assistant'}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {message.timestamp.toLocaleTimeString()}
          </Typography>
        </Box>

        <Paper
          sx={{
            p: 2,
            borderRadius: 4,
            background: isUser
              ? 'linear-gradient(135deg, #195c5a, #113d4d)'
              : `linear-gradient(180deg, ${alpha('#fffaf2', 0.92)}, ${alpha('#efe3cf', 0.72)})`,
            color: isUser ? 'primary.contrastText' : 'text.primary',
            boxShadow: 'none',
          }}
        >
          <Typography variant="body1" sx={{ whiteSpace: 'pre-wrap' }}>
            {message.content}
          </Typography>

          {message.toolsUsed && message.toolsUsed.length > 0 && (
            <Box sx={{ mt: 1 }}>
              {message.toolsUsed.map((tool, index) => (
                <ToolIndicator key={index} toolName={tool} />
              ))}
            </Box>
          )}
        </Paper>

        {message.citations && message.citations.length > 0 && (
          <CitationList citations={message.citations} />
        )}
      </Box>
    </Box>
  );
};

export default MessageBubble;
