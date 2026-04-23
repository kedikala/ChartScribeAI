import React, { useEffect, useRef, useState } from 'react';
import {
  Box,
  Button,
  CircularProgress,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import { Send as SendIcon } from '@mui/icons-material';
import MessageBubble from './MessageBubble';
import { ChatMessage } from '../types/chat';
import { aiApi } from '../services/api';

interface ChatInterfaceProps {
  patientId?: string;
}

const starterPrompts = [
  'Summarize the highest-risk chart findings for this patient.',
  'What follow-up questions should I ask based on the current medications?',
  'Are there any abnormal labs I should address during this visit?',
];

const ChatInterface: React.FC<ChatInterfaceProps> = ({ patientId }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const sessionId = useRef(`session-${Date.now()}`);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const sendMessage = async (messageOverride?: string) => {
    const outgoingMessage = (messageOverride || inputMessage).trim();
    if (!outgoingMessage || isLoading) {
      return;
    }

    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: outgoingMessage,
      timestamp: new Date(),
    };

    setMessages((previousMessages) => [...previousMessages, userMessage]);
    setInputMessage('');
    setIsLoading(true);

    try {
      const response = await aiApi.agentChat({
        message: outgoingMessage,
        patientId,
        sessionId: sessionId.current,
      });

      const data = response.data;
      const assistantMessage: ChatMessage = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: data.response || data.message,
        citations: data.citations,
        toolsUsed: data.toolsUsed,
        timestamp: new Date(),
      };

      setMessages((previousMessages) => [...previousMessages, assistantMessage]);
    } catch (error: any) {
      const backendMessage =
        error?.response?.data?.error ||
        error?.response?.data?.message ||
        error?.response?.data?.details ||
        error?.message;

      const errorMessage: ChatMessage = {
        id: `error-${Date.now()}`,
        role: 'assistant',
        content: backendMessage
          ? `Sorry, I encountered an error: ${backendMessage}`
          : 'Sorry, I encountered an error. Please try again.',
        timestamp: new Date(),
      };
      setMessages((previousMessages) => [...previousMessages, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      sendMessage();
    }
  };

  return (
    <Box sx={{ minHeight: 560, display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Paper
        sx={{
          flex: 1,
          p: { xs: 2, md: 2.5 },
          overflow: 'auto',
          borderRadius: 6,
          background: `linear-gradient(180deg, ${alpha('#fffaf2', 0.88)}, ${alpha('#f6ecdc', 0.64)})`,
        }}
      >
        {messages.length === 0 && (
          <Box sx={{ textAlign: 'center', py: 5 }}>
            <Typography variant="overline">Chart Copilot</Typography>
            <Typography variant="h4" sx={{ mb: 1 }}>
              Ask for chart interpretation or research support
            </Typography>
            <Typography color="text.secondary" sx={{ maxWidth: 620, mx: 'auto', mb: 3 }}>
              The assistant can use patient context and external medical sources when available.
            </Typography>
            <Stack direction="row" spacing={1} sx={{ justifyContent: 'center', flexWrap: 'wrap', gap: 1 }}>
              {starterPrompts.map((prompt) => (
                <Button
                  key={prompt}
                  variant="outlined"
                  onClick={() => sendMessage(prompt)}
                  sx={{ px: 2, py: 1.2 }}
                >
                  {prompt}
                </Button>
              ))}
            </Stack>
          </Box>
        )}

        {messages.map((message) => (
          <MessageBubble key={message.id} message={message} />
        ))}

        {isLoading && (
          <Box sx={{ display: 'flex', justifyContent: 'center', mt: 2 }}>
            <CircularProgress size={24} />
          </Box>
        )}

        <div ref={messagesEndRef} />
      </Paper>

      <Paper
        sx={{
          p: 1,
          borderRadius: 4,
          display: 'flex',
          gap: 1,
          alignItems: 'flex-end',
          backgroundColor: alpha('#fffaf2', 0.82),
        }}
      >
        <TextField
          fullWidth
          multiline
          maxRows={5}
          variant="outlined"
          placeholder="Ask about patient data, risks, next questions, or medical research..."
          value={inputMessage}
          onChange={(event) => setInputMessage(event.target.value)}
          onKeyDown={handleKeyDown}
          disabled={isLoading}
        />
        <Button
          variant="contained"
          onClick={() => sendMessage()}
          disabled={!inputMessage.trim() || isLoading}
          sx={{ minWidth: 56, px: 2 }}
        >
          <SendIcon />
        </Button>
      </Paper>
    </Box>
  );
};

export default ChatInterface;
