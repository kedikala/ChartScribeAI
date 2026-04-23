import React, { useState } from 'react';
import {
  Alert,
  Box,
  Typography,
  Paper,
  TextField,
  Button,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  IconButton,
  Divider,
  Tooltip,
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import EditIcon from '@mui/icons-material/Edit';
import SaveIcon from '@mui/icons-material/Save';
import DeleteIcon from '@mui/icons-material/Delete';
import VisibilityIcon from '@mui/icons-material/Visibility';
import type { SOAPSections } from '../types/clinical';

export interface SOAPNote {
  id: number;
  timestamp: string;
  soapNotes: SOAPSections;
  transcript: string;
  status: 'draft' | 'final';
}

interface SOAPNotesEditorProps {
  soapNotes: SOAPNote[];
  patientName: string;
  onNotesUpdate: (notes: SOAPNote[]) => void;
}

export const SOAPNotesEditor: React.FC<SOAPNotesEditorProps> = ({
  soapNotes,
  patientName,
  onNotesUpdate,
}) => {
  const [editingNote, setEditingNote] = useState<SOAPNote | null>(null);
  const [viewingTranscript, setViewingTranscript] = useState<string | null>(null);
  const [editedContent, setEditedContent] = useState<SOAPNote['soapNotes'] | null>(null);

  const handleEdit = (note: SOAPNote) => {
    setEditingNote(note);
    setEditedContent({ ...note.soapNotes });
  };

  const handleSave = () => {
    if (!editingNote || !editedContent) return;

    const updatedNotes = soapNotes.map((note) =>
      note.id === editingNote.id
        ? {
            ...note,
            soapNotes: editedContent,
            status: 'final' as const,
          }
        : note
    );

    onNotesUpdate(updatedNotes);
    setEditingNote(null);
    setEditedContent(null);
  };

  const handleDelete = (noteId: number) => {
    const updatedNotes = soapNotes.filter((note) => note.id !== noteId);
    onNotesUpdate(updatedNotes);
  };

  const handleCancel = () => {
    setEditingNote(null);
    setEditedContent(null);
  };

  const formatTimestamp = (timestamp: string) => {
    return new Date(timestamp).toLocaleString();
  };

  const parseBillingCodes = (billingCodesText: string) => {
    const codePattern = /- (CPT:|ICD-10:)\s*([A-Z0-9.]+)\s*-\s*([^(]+)\s*\(([^)]+)\)/g;
    const codes = [];
    let match;

    while ((match = codePattern.exec(billingCodesText)) !== null) {
      const [, prefix, code, description, reason] = match;
      codes.push({
        id: codes.length,
        code: code.trim(),
        description: description.trim(),
        reason: reason.trim(),
        prefix: prefix.trim(),
      });
    }

    if (codes.length === 0) {
      const lines = billingCodesText.split(/[-•]/).filter((line) => line.trim());
      return lines.map((line, index) => {
        const trimmed = line.trim();
        const codeMatch = trimmed.match(/([A-Z0-9.]+)/);
        return {
          id: index,
          code: codeMatch ? codeMatch[1] : `Code ${index + 1}`,
          description: trimmed,
          reason: 'Based on clinical documentation',
          prefix: '',
        };
      });
    }

    return codes;
  };

  if (soapNotes.length === 0) {
    return (
      <Box sx={{ p: 3, textAlign: 'center' }}>
        <Typography variant="body1" color="text.secondary">
          No SOAP notes generated yet.
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          Use the microphone button in the patient card to record a conversation and generate SOAP notes.
        </Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ p: 2 }}>
      <Typography variant="h6" gutterBottom>
        SOAP Notes for {patientName}
      </Typography>

      {soapNotes.map((note, index) => {
        return (
          <Accordion key={note.id} defaultExpanded={index === 0}>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, width: '100%', flexWrap: 'wrap' }}>
                <Typography variant="subtitle1">
                  Note #{soapNotes.length - index} - {formatTimestamp(note.timestamp)}
                </Typography>
                <Chip
                  label={note.status}
                  color={note.status === 'final' ? 'success' : 'warning'}
                  size="small"
                />
              </Box>
            </AccordionSummary>

            <AccordionDetails>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, mb: 2, flexWrap: 'wrap' }}>
                <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                  <Button
                    startIcon={<VisibilityIcon />}
                    size="small"
                    onClick={() => setViewingTranscript(note.transcript)}
                  >
                    View Transcript
                  </Button>
                  <Button
                    startIcon={<EditIcon />}
                    size="small"
                    onClick={() => handleEdit(note)}
                    disabled={editingNote?.id === note.id}
                  >
                    Edit
                  </Button>
                </Box>
                <IconButton size="small" color="error" onClick={() => handleDelete(note.id)}>
                  <DeleteIcon />
                </IconButton>
              </Box>

              {note.status !== 'final' && (
                <Alert severity="info" sx={{ mb: 2 }}>
                  Finalize this note after reviewing the generated SOAP sections.
                </Alert>
              )}

              {editingNote?.id === note.id && editedContent ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                  <TextField
                    label="Subjective"
                    multiline
                    rows={3}
                    fullWidth
                    value={editedContent.subjective}
                    onChange={(e) =>
                      setEditedContent({
                        ...editedContent,
                        subjective: e.target.value,
                      })
                    }
                  />

                  <TextField
                    label="Objective"
                    multiline
                    rows={3}
                    fullWidth
                    value={editedContent.objective}
                    onChange={(e) =>
                      setEditedContent({
                        ...editedContent,
                        objective: e.target.value,
                      })
                    }
                  />

                  <TextField
                    label="Assessment"
                    multiline
                    rows={3}
                    fullWidth
                    value={editedContent.assessment}
                    onChange={(e) =>
                      setEditedContent({
                        ...editedContent,
                        assessment: e.target.value,
                      })
                    }
                  />

                  <TextField
                    label="Plan"
                    multiline
                    rows={3}
                    fullWidth
                    value={editedContent.plan}
                    onChange={(e) =>
                      setEditedContent({
                        ...editedContent,
                        plan: e.target.value,
                      })
                    }
                  />

                  <TextField
                    label="Billing Codes"
                    fullWidth
                    value={editedContent.billingCodes}
                    onChange={(e) =>
                      setEditedContent({
                        ...editedContent,
                        billingCodes: e.target.value,
                      })
                    }
                  />

                  <Box sx={{ display: 'flex', gap: 2, justifyContent: 'flex-end' }}>
                    <Button variant="outlined" onClick={handleCancel}>
                      Cancel
                    </Button>
                    <Button variant="contained" startIcon={<SaveIcon />} onClick={handleSave}>
                      Save Changes
                    </Button>
                  </Box>
                </Box>
              ) : (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <Paper elevation={1} sx={{ p: 2 }}>
                    <Typography variant="h6" color="primary" gutterBottom>
                      S - Subjective
                    </Typography>
                    <Typography variant="body1">{note.soapNotes.subjective}</Typography>
                  </Paper>

                  <Paper elevation={1} sx={{ p: 2 }}>
                    <Typography variant="h6" color="primary" gutterBottom>
                      O - Objective
                    </Typography>
                    <Typography variant="body1">{note.soapNotes.objective}</Typography>
                  </Paper>

                  <Paper elevation={1} sx={{ p: 2 }}>
                    <Typography variant="h6" color="primary" gutterBottom>
                      A - Assessment
                    </Typography>
                    <Typography variant="body1">{note.soapNotes.assessment}</Typography>
                  </Paper>

                  <Paper elevation={1} sx={{ p: 2 }}>
                    <Typography variant="h6" color="primary" gutterBottom>
                      P - Plan
                    </Typography>
                    <Typography variant="body1">{note.soapNotes.plan}</Typography>
                  </Paper>

                  <Paper elevation={1} sx={{ p: 2, bgcolor: 'success.50' }}>
                    <Typography variant="h6" color="success.main" gutterBottom>
                      Billing Codes
                    </Typography>
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                      {parseBillingCodes(note.soapNotes.billingCodes).map((codeInfo) => (
                        <Tooltip
                          key={codeInfo.id}
                          title={
                            <Box>
                              <Typography variant="subtitle2" sx={{ fontWeight: 'bold' }}>
                                {codeInfo.prefix} {codeInfo.code}
                              </Typography>
                              <Typography variant="body2" sx={{ mb: 1 }}>
                                {codeInfo.description}
                              </Typography>
                              <Typography variant="caption" sx={{ fontStyle: 'italic' }}>
                                Reason: {codeInfo.reason}
                              </Typography>
                            </Box>
                          }
                          arrow
                          placement="top"
                        >
                          <Chip
                            label={`${codeInfo.prefix} ${codeInfo.code}`.trim()}
                            color="success"
                            variant="outlined"
                            size="small"
                            sx={{ cursor: 'help' }}
                          />
                        </Tooltip>
                      ))}
                    </Box>
                  </Paper>
                </Box>
              )}

              <Divider sx={{ my: 2 }} />
              <Typography variant="caption" color="text.secondary">
                Generated on {formatTimestamp(note.timestamp)} • Status:{' '}
                {note.status === 'final' ? 'Finalized' : 'Draft'} • Review for accuracy before use
              </Typography>
            </AccordionDetails>
          </Accordion>
        );
      })}

      <Dialog open={!!viewingTranscript} onClose={() => setViewingTranscript(null)} maxWidth="md" fullWidth>
        <DialogTitle>Conversation Transcript</DialogTitle>
        <DialogContent>
          <Paper elevation={1} sx={{ p: 2, bgcolor: 'grey.50' }}>
            <Typography variant="body2" sx={{ fontStyle: 'italic', whiteSpace: 'pre-wrap' }}>
              {viewingTranscript}
            </Typography>
          </Paper>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setViewingTranscript(null)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};
