const {
  transcribeAudio,
  generateSOAPNotes,
} = require('../services/voiceService');
const { requireString } = require('../utils/requestValidation');
const logger = require('../lib/logger');

const generateSOAPFromAudio = async (req, res) => {
  try {
    const patientId = requireString(req.params.patientId, 'Patient ID');
    const audioFile = req.file;

    if (!audioFile) {
      return res.status(400).json({ error: 'No audio file provided' });
    }

    const transcript = await transcribeAudio(audioFile.buffer, audioFile.mimetype);

    const patientData = {
      patient: null,
      conditions: [],
      medications: [],
      observations: []
    };

    try {
      const patient = await req.fhirService.getPatientById(patientId);
      patientData.patient = patient.entry?.[0]?.resource || patient;
    } catch (error) {
      logger.warn('Could not fetch patient demographics for SOAP generation', {
        patientId,
        error: error.message,
      });
    }

    try {
      const conditions = await req.fhirService.getPatientConditions(patientId);
      patientData.conditions = conditions.entry || [];
    } catch (error) {
      logger.warn('Could not fetch patient conditions for SOAP generation', {
        patientId,
        error: error.message,
      });
    }

    try {
      const medications = await req.fhirService.getPatientMedications(patientId);
      patientData.medications = medications.entry || [];
    } catch (error) {
      logger.warn('Could not fetch patient medications for SOAP generation', {
        patientId,
        error: error.message,
      });
    }

    try {
      const observations = await req.fhirService.getPatientObservations(patientId, {
        category: 'laboratory',
      });
      patientData.observations = observations.entry || [];
    } catch (error) {
      logger.warn('Could not fetch patient observations for SOAP generation', {
        patientId,
        error: error.message,
      });
    }

    const soapNotes = await generateSOAPNotes(transcript, patientData);
    res.json({
      success: true,
      transcript,
      soapNotes,
      patientId,
      dataAvailable: {
        patient: !!patientData.patient,
        conditions: patientData.conditions.length > 0,
        medications: patientData.medications.length > 0,
        observations: patientData.observations.length > 0
      }
    });

  } catch (error) {
    logger.error('Generating SOAP notes failed', { error: error.message });
    res.status(error.statusCode || 500).json({
      error: 'Failed to generate SOAP notes',
      details: error.message
    });
  }
};

module.exports = {
  generateSOAPFromAudio
};
