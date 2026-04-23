import React, { useCallback, useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
  Fab,
  Grid,
  LinearProgress,
  List,
  ListItem,
  ListItemText,
  Paper,
  Tab,
  Tabs,
  Typography,
  useMediaQuery,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import MicRoundedIcon from '@mui/icons-material/MicRounded';
import StopRoundedIcon from '@mui/icons-material/StopRounded';
import AutoAwesomeRoundedIcon from '@mui/icons-material/AutoAwesomeRounded';
import CalendarMonthRoundedIcon from '@mui/icons-material/CalendarMonthRounded';
import BadgeRoundedIcon from '@mui/icons-material/BadgeRounded';
import ChatInterface from '../components/ChatInterface';
import ScopeWarningBanner from '../components/ScopeWarningBanner';
import MedicationList from '../components/MedicationList';
import ConditionList from '../components/ConditionList';
import VitalSignsList from '../components/VitalSignsList';
import LabResultsList from '../components/LabResultsList';
import { SOAPNote, SOAPNotesEditor } from '../components/SOAPNotesEditor';
import { useAuth } from '../context/AuthContext';
import { patientApi, aiApi, voiceApi } from '../services/api';
import {
  calculateAge,
  formatDate,
  formatGender,
  getDisplayedMrn,
  getPatientName,
} from '../utils/patientDisplay';

interface PatientSummary {
  patient: any;
  conditions: any;
  medications: any;
  observations: any;
  vitalSigns: any;
}

interface SuggestedQuestion {
  question: string;
  reason: string;
}

type QuestionItem = string | SuggestedQuestion;

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

function TabPanel(props: TabPanelProps) {
  const { children, value, index, ...other } = props;

  return (
    <div
      role="tabpanel"
      hidden={value !== index}
      id={`patient-tabpanel-${index}`}
      aria-labelledby={`patient-tab-${index}`}
      {...other}
    >
      {value === index && <Box sx={{ pt: 3 }}>{children}</Box>}
    </div>
  );
}

const getCount = (bundle: any) => bundle?.entry?.length || 0;

const EmptyPanel: React.FC<{ message: string }> = ({ message }) => (
  <Paper
    variant="outlined"
    sx={{
      p: 3,
      borderRadius: 5,
      borderStyle: 'dashed',
      bgcolor: alpha('#fffaf2', 0.5),
    }}
  >
    <Typography color="text.secondary">{message}</Typography>
  </Paper>
);

const PatientDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const theme = useTheme();
  const isSmallScreen = useMediaQuery(theme.breakpoints.down('md'));
  const { patientId } = useAuth();
  const [patientSummary, setPatientSummary] = useState<PatientSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [suggestedQuestions, setSuggestedQuestions] = useState<QuestionItem[]>([]);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [missingScopes, setMissingScopes] = useState<string[]>([]);
  const [tabValue, setTabValue] = useState(0);
  const [soapNotes, setSoapNotes] = useState<SOAPNote[]>([]);
  const [loadingSOAP, setLoadingSOAP] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [mediaRecorder, setMediaRecorder] = useState<MediaRecorder | null>(null);
  const [recordingTime, setRecordingTime] = useState(0);

  const effectivePatientId = id || patientId;

  const loadPatientData = useCallback(async () => {
    if (!effectivePatientId) {
      setError('No patient ID provided. Please select a patient from the search results.');
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const response = await patientApi.getPatientSummary(effectivePatientId);
      setPatientSummary(response.data);

      const responseMissingScopes = response.headers['x-missing-scopes'];
      if (responseMissingScopes) {
        try {
          setMissingScopes(JSON.parse(responseMissingScopes));
        } catch (_e) {
          setMissingScopes([]);
        }
      } else {
        setMissingScopes([]);
      }
    } catch (_fetchError) {
      setError('Failed to load patient data. Please try again later.');
    } finally {
      setLoading(false);
    }
  }, [effectivePatientId]);

  useEffect(() => {
    void loadPatientData();
  }, [loadPatientData, patientId]);

  useEffect(() => {
    let interval: NodeJS.Timeout;

    if (isRecording) {
      interval = setInterval(() => {
        setRecordingTime((previousTime) => previousTime + 1);
      }, 1000);
    } else {
      setRecordingTime(0);
    }

    return () => clearInterval(interval);
  }, [isRecording]);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });

      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunks.push(event.data);
        }
      };

      recorder.onstop = async () => {
        const audioBlob = new Blob(chunks, { type: 'audio/webm' });
        await handleRecordingComplete(audioBlob);
        stream.getTracks().forEach((track) => track.stop());
      };

      recorder.start();
      setMediaRecorder(recorder);
      setIsRecording(true);
    } catch (_recordError) {
      setError('Failed to start recording. Please check microphone permissions.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorder && isRecording) {
      mediaRecorder.stop();
      setIsRecording(false);
      setMediaRecorder(null);
    }
  };

  const handleRecordingComplete = async (audioBlob: Blob) => {
    if (!effectivePatientId) {
      return;
    }

    try {
      setLoadingSOAP(true);
      setError(null);

      const response = await voiceApi.generateSOAP(effectivePatientId, audioBlob);

      const newNote = {
        id: Date.now(),
        timestamp: new Date().toISOString(),
        soapNotes: response.data.soapNotes,
        transcript: response.data.transcript,
        status: 'draft' as const,
      };

      setSoapNotes((previousNotes) => [newNote, ...previousNotes]);
      setTabValue(3);
    } catch (_soapError) {
      setError('Failed to generate SOAP notes. Please try again.');
    } finally {
      setLoadingSOAP(false);
    }
  };

  const generateSuggestedQuestions = async () => {
    if (!patientSummary || !effectivePatientId) {
      setSuggestedQuestions(['No patient selected. Please select a patient first.']);
      return;
    }

    try {
      setLoadingQuestions(true);
      const response = await aiApi.suggestQuestions(effectivePatientId, patientSummary);
      setSuggestedQuestions(response.data.suggestedQuestions || []);
    } catch (_questionError) {
      setSuggestedQuestions(['Failed to generate questions. Please try again later.']);
    } finally {
      setLoadingQuestions(false);
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  if (loading) {
    return (
      <Box sx={{ minHeight: '60vh', display: 'grid', placeItems: 'center' }}>
        <Paper sx={{ p: 4, borderRadius: 8, textAlign: 'center', width: 'min(460px, 100%)' }}>
          <Typography variant="overline" sx={{ display: 'block', mb: 1 }}>
            Patient Workspace
          </Typography>
          <Typography variant="h4" sx={{ mb: 2 }}>
            Loading chart context
          </Typography>
          <CircularProgress />
        </Paper>
      </Box>
    );
  }

  if (error) {
    return (
      <Paper sx={{ p: 3, borderRadius: 7 }}>
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
        <Button variant="contained" startIcon={<ArrowBackRoundedIcon />} onClick={() => navigate('/patients')}>
          Back to Patient Search
        </Button>
      </Paper>
    );
  }

  if (!patientSummary) {
    return (
      <Paper sx={{ p: 3, borderRadius: 7 }}>
        <Alert severity="warning" sx={{ mb: 2 }}>
          Patient information not found.
        </Alert>
        <Button variant="contained" startIcon={<ArrowBackRoundedIcon />} onClick={() => navigate('/patients')}>
          Back to Patient Search
        </Button>
      </Paper>
    );
  }

  const { patient } = patientSummary;
  const patientName = getPatientName(patient);
  const patientAge = calculateAge(patient.birthDate);
  const patientMrn = getDisplayedMrn(patient);
  const normalizedQuestions = suggestedQuestions
    .map((item) =>
      typeof item === 'string'
        ? { question: item, reason: '' }
        : { question: item.question, reason: item.reason || '' }
    )
    .filter((item) => item.question);

  return (
    <Box sx={{ display: 'grid', gap: 2.25, maxWidth: 1400, mx: 'auto', width: '100%' }}>
      <ScopeWarningBanner missingScopes={missingScopes} />

      <Grid container spacing={2.25} alignItems="start">
        <Grid item xs={12} xl={8}>
          <Box sx={{ display: 'grid', gap: 2.25 }}>
            <Paper
              sx={{
                p: { xs: 1.75, md: 2 },
                borderRadius: 4,
                background: `linear-gradient(135deg, ${alpha('#fffaf2', 0.92)}, ${alpha('#f2e4d2', 0.68)})`,
                animation: 'riseIn 0.65s ease-out',
              }}
            >
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                <Box
                  sx={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 2,
                  }}
                >
                  <Box>
                    <Typography variant="overline">Active Chart Workspace</Typography>
                    <Typography variant="h3" sx={{ mb: 0.75 }}>
                      {patientName}
                    </Typography>
                    <Typography variant="body1" color="text.secondary">
                      Review the chart, record the visit, and edit the note.
                    </Typography>
                  </Box>
                </Box>

                <Grid container spacing={1.25} alignItems="stretch">
                  <Grid item xs={12} lg={8}>
                    <Box
                      sx={{
                        display: 'flex',
                        gap: 1,
                        flexWrap: 'wrap',
                        alignItems: 'center',
                      }}
                    >
                      <Chip label={formatGender(patient.gender)} color="primary" variant="outlined" />
                      <Chip
                        icon={<CalendarMonthRoundedIcon />}
                        label={`${formatDate(patient.birthDate)}${patientAge !== null ? ` • Age ${patientAge}` : ''}`}
                        variant="outlined"
                      />
                      <Chip icon={<BadgeRoundedIcon />} label={`MRN ${patientMrn}`} variant="outlined" />
                      {missingScopes.length > 0 && <Chip label="Limited sandbox scopes" color="warning" />}
                    </Box>
                  </Grid>

                  <Grid item xs={12} lg={4}>
                    <Paper
                      sx={{
                        p: 1.1,
                        borderRadius: 3,
                        bgcolor: alpha('#195c5a', 0.06),
                        border: `1px solid ${alpha('#14211f', 0.08)}`,
                        boxShadow: 'none',
                        height: '100%',
                      }}
                    >
                      <Box
                        sx={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 1,
                        }}
                      >
                        <Box sx={{ minWidth: 0 }}>
                          <Typography variant="subtitle2" color="text.secondary">
                            Voice to SOAP
                          </Typography>
                          <Typography variant="body2" color="text.secondary">
                            {loadingSOAP
                              ? 'Generating draft...'
                              : isRecording
                                ? `Recording ${formatTime(recordingTime)}`
                                : soapNotes.length > 0
                                  ? `${soapNotes.length} SOAP draft${soapNotes.length === 1 ? '' : 's'} available`
                                  : 'Quick capture'}
                          </Typography>
                        </Box>

                        <Fab
                          onClick={isRecording ? stopRecording : startRecording}
                          disabled={loadingSOAP}
                          size="small"
                          sx={{
                            width: 46,
                            height: 46,
                            minHeight: 46,
                            bgcolor: isRecording ? 'secondary.main' : 'primary.main',
                            color: 'primary.contrastText',
                            animation: isRecording ? 'pulseRing 1.8s infinite' : 'none',
                            '&:hover': {
                              bgcolor: isRecording ? 'secondary.dark' : 'primary.dark',
                            },
                          }}
                        >
                          {isRecording ? <StopRoundedIcon sx={{ fontSize: 22 }} /> : <MicRoundedIcon sx={{ fontSize: 22 }} />}
                        </Fab>
                      </Box>

                      {loadingSOAP && (
                        <Box sx={{ mt: 1 }}>
                          <LinearProgress color="secondary" sx={{ borderRadius: 999 }} />
                        </Box>
                      )}
                    </Paper>
                  </Grid>
                </Grid>

                <Box
                  sx={{
                    display: 'flex',
                    flexDirection: { xs: 'column', md: 'row' },
                    alignItems: { xs: 'flex-start', md: 'center' },
                    justifyContent: 'space-between',
                    gap: 1.25,
                  }}
                >
                  <Box
                    sx={{
                      display: 'flex',
                      alignItems: 'baseline',
                      gap: 1,
                      flexWrap: 'wrap',
                    }}
                  >
                    <Typography variant="subtitle2" color="text.secondary">
                      Latest Vitals
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Snapshot from the chart.
                    </Typography>
                  </Box>
                <Typography variant="body2" color="text.secondary">
                  {soapNotes.length > 0
                    ? `${soapNotes.length} SOAP draft${soapNotes.length === 1 ? '' : 's'} available`
                    : 'No SOAP drafts yet'}
                </Typography>
              </Box>

                <Box>
                  {getCount(patientSummary.vitalSigns) > 0 ? (
                    <VitalSignsList vitalSigns={patientSummary.vitalSigns} />
                  ) : (
                    <EmptyPanel message="No recent vitals were returned for this patient." />
                  )}
                </Box>
              </Box>
            </Paper>

            <Paper sx={{ p: { xs: 2, md: 2.25 }, borderRadius: 4, animation: 'riseIn 0.8s ease-out' }}>
              <Box sx={{ borderBottom: `1px solid ${alpha('#14211f', 0.08)}` }}>
                <Tabs
                  value={tabValue}
                  onChange={(_, newValue) => setTabValue(newValue)}
                  variant={isSmallScreen ? 'scrollable' : 'fullWidth'}
                  scrollButtons="auto"
                  aria-label="patient data tabs"
                >
                  <Tab label="Conditions" />
                  <Tab label="Medications" />
                  <Tab label="Labs" />
                  <Tab label={`SOAP ${soapNotes.length > 0 ? `(${soapNotes.length})` : ''}`} />
                  <Tab label="AI Chat" />
                </Tabs>
              </Box>

              <TabPanel value={tabValue} index={0}>
                {getCount(patientSummary.conditions) > 0 ? (
                  <ConditionList conditions={patientSummary.conditions} />
                ) : (
                  <EmptyPanel message="No conditions were returned for this patient." />
                )}
              </TabPanel>

              <TabPanel value={tabValue} index={1}>
                {getCount(patientSummary.medications) > 0 ? (
                  <MedicationList medications={patientSummary.medications} />
                ) : (
                  <EmptyPanel message="No medications were returned for this patient." />
                )}
              </TabPanel>

              <TabPanel value={tabValue} index={2}>
                {getCount(patientSummary.observations) > 0 ? (
                  <LabResultsList observations={patientSummary.observations} />
                ) : (
                  <EmptyPanel message="No lab results were returned for this patient." />
                )}
              </TabPanel>

              <TabPanel value={tabValue} index={3}>
                <SOAPNotesEditor
                  soapNotes={soapNotes}
                  patientName={patientName}
                  onNotesUpdate={setSoapNotes}
                />
              </TabPanel>

              <TabPanel value={tabValue} index={4}>
                <ChatInterface patientId={effectivePatientId || undefined} />
              </TabPanel>
            </Paper>
          </Box>
        </Grid>

        <Grid item xs={12} xl={4}>
          <Paper
            sx={{
              p: { xs: 1.75, md: 2 },
              borderRadius: 4,
              position: { xl: 'sticky' },
              top: { xl: 112 },
              maxHeight: { xs: 'none', xl: 'calc(100vh - 132px)' },
              display: 'flex',
              flexDirection: 'column',
              gap: 2,
              animation: 'riseIn 0.8s ease-out',
              overflow: 'hidden',
            }}
          >
            <Box
              sx={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 2,
              }}
            >
              <Box>
                <Typography variant="overline">AI Prompt Deck</Typography>
                <Typography variant="h5">Suggested questions</Typography>
              </Box>
              <Button
                variant="contained"
                size="small"
                startIcon={loadingQuestions ? undefined : <AutoAwesomeRoundedIcon />}
                onClick={generateSuggestedQuestions}
                disabled={loadingQuestions}
              >
                {loadingQuestions ? <CircularProgress size={20} color="inherit" /> : 'Generate'}
              </Button>
            </Box>

            <Typography color="text.secondary" variant="body2">
              Generate chart-aware follow-up questions without leaving the current chart view.
            </Typography>

            <Divider />

            {normalizedQuestions.length > 0 ? (
              <List
                disablePadding
                sx={{
                  overflow: 'auto',
                  pr: 0.5,
                  minHeight: 0,
                }}
              >
                {normalizedQuestions.map((item, index) => (
                  <ListItem
                    key={`${item.question}-${index}`}
                    disableGutters
                    sx={{
                      display: 'block',
                      py: 1.25,
                      borderBottom:
                        index < normalizedQuestions.length - 1
                          ? `1px solid ${alpha('#14211f', 0.08)}`
                          : 'none',
                    }}
                  >
                    <ListItemText
                      primary={
                        <Typography variant="body1" sx={{ fontWeight: 700, mb: item.reason ? 0.6 : 0 }}>
                          {item.question}
                        </Typography>
                      }
                      secondary={
                        item.reason ? (
                          <Typography variant="body2" color="text.secondary">
                            Clinical reasoning: {item.reason}
                          </Typography>
                        ) : null
                      }
                    />
                  </ListItem>
                ))}
              </List>
            ) : (
              <EmptyPanel message='Select "Generate" to create chart-aware questions for this encounter.' />
            )}
          </Paper>
        </Grid>
      </Grid>

    </Box>
  );
};

export default PatientDetailPage;
