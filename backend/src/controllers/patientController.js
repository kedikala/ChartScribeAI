const { requireString } = require('../utils/requestValidation');
const logger = require('../lib/logger');

/**
 * Search for patients based on query parameters
 */
exports.searchPatients = async (req, res, next) => {
  try {
    const { name, identifier, birthdate } = req.query;
    if (!req.fhirService.hasRequiredScope('PatientSearch')) {
      return res.status(403).json({
        error: 'Missing required Epic scope for patient search',
        missingScope: 'user/Patient.search',
      });
    }

    const patients = await req.fhirService.searchPatients({ name, identifier, birthdate });
    res.json(patients);
  } catch (error) {
    logger.error('Patient search failed', { error: error.message });
    next(error);
  }
};

/**
 * Get patient by ID
 */
exports.getPatientById = async (req, res, next) => {
  try {
    const id = requireString(req.params.id, 'Patient ID');
    const patient = await req.fhirService.getPatientById(id);
    res.json(patient);
  } catch (error) {
    logger.error('Fetching patient by id failed', { error: error.message });
    next(error);
  }
};

/**
 * Get patient conditions
 */
exports.getPatientConditions = async (req, res, next) => {
  try {
    const id = requireString(req.params.id, 'Patient ID');
    const conditions = await req.fhirService.getPatientConditions(id);
    res.json(conditions);
  } catch (error) {
    logger.error('Fetching patient conditions failed', { error: error.message });
    next(error);
  }
};

/**
 * Get patient medications
 */
exports.getPatientMedications = async (req, res, next) => {
  try {
    const id = requireString(req.params.id, 'Patient ID');
    const medications = await req.fhirService.getPatientMedications(id);
    res.json(medications);
  } catch (error) {
    logger.error('Fetching patient medications failed', { error: error.message });
    next(error);
  }
};

/**
 * Get patient observations (lab results)
 */
exports.getPatientObservations = async (req, res, next) => {
  try {
    const id = requireString(req.params.id, 'Patient ID');
    const { category, code, date } = req.query;
    const observations = await req.fhirService.getPatientObservations(id, { category, code, date });
    res.json(observations);
  } catch (error) {
    logger.error('Fetching patient observations failed', { error: error.message });
    next(error);
  }
};

/**
 * Get patient allergies
 */
exports.getPatientAllergies = async (req, res, next) => {
  try {
    const id = requireString(req.params.id, 'Patient ID');
    const allergies = await req.fhirService.getPatientAllergies(id);
    res.json(allergies);
  } catch (error) {
    logger.error('Fetching patient allergies failed', { error: error.message });
    next(error);
  }
};

/**
 * Get patient immunizations
 */
exports.getPatientImmunizations = async (req, res, next) => {
  try {
    const id = requireString(req.params.id, 'Patient ID');
    const immunizations = await req.fhirService.getPatientImmunizations(id);
    res.json(immunizations);
  } catch (error) {
    logger.error('Fetching patient immunizations failed', { error: error.message });
    next(error);
  }
};

/**
 * Get comprehensive patient summary
 */
exports.getPatientSummary = async (req, res, next) => {
  try {
    const id = requireString(req.params.id, 'Patient ID');
    const missingScopes = [];

    try {
      const [
        patient, 
        conditions, 
        medications, 
        observations, 
        allergies, 
        immunizations,
        vitalSigns
      ] = await Promise.all([
        req.fhirService.getPatientById(id),
        req.fhirService.getPatientConditions(id).catch(err => {
          if (err.response?.status === 403) {
            missingScopes.push('user/Condition.read');
          }
          logger.warn('Unable to fetch patient conditions', { patientId: id, error: err.message });
          return { resourceType: "Bundle", type: "searchset", total: 0, entry: [] };
        }),
        req.fhirService.getPatientMedications(id).catch(err => {
          if (err.response?.status === 403) {
            missingScopes.push('user/MedicationRequest.read');
          }
          logger.warn('Unable to fetch patient medications', { patientId: id, error: err.message });
          return { resourceType: "Bundle", type: "searchset", total: 0, entry: [] };
        }),
        req.fhirService.getPatientObservations(id, { category: 'laboratory' }).catch(err => {
          if (err.response?.status === 403) {
            missingScopes.push('user/Observation.read');
          }
          logger.warn('Unable to fetch patient observations', { patientId: id, error: err.message });
          return { resourceType: "Bundle", type: "searchset", total: 0, entry: [] };
        }),
        req.fhirService.getPatientAllergies(id).catch(err => {
          if (err.response?.status === 403) {
            missingScopes.push('user/AllergyIntolerance.read');
          }
          logger.warn('Unable to fetch patient allergies', { patientId: id, error: err.message });
          return { resourceType: "Bundle", type: "searchset", total: 0, entry: [] };
        }),
        req.fhirService.getPatientImmunizations(id).catch(err => {
          if (err.response?.status === 403) {
            missingScopes.push('user/Immunization.read');
          }
          logger.warn('Unable to fetch patient immunizations', { patientId: id, error: err.message });
          return { resourceType: "Bundle", type: "searchset", total: 0, entry: [] };
        }),
        req.fhirService.getPatientVitalSigns(id).catch(err => {
          if (err.response?.status === 403) {
            missingScopes.push('user/Observation.read');
          }
          logger.warn('Unable to fetch patient vital signs', { patientId: id, error: err.message });
          return { resourceType: "Bundle", type: "searchset", total: 0, entry: [] };
        })
      ]);
      
      // Combine into a single summary object
      const summary = {
        patient,
        conditions,
        medications,
        observations,
        allergies,
        immunizations,
        vitalSigns
      };
      
      if (missingScopes.length > 0) {
        res.set('X-Missing-Scopes', JSON.stringify(missingScopes));
      }
      
      res.json(summary);
    } catch (error) {
      logger.error('Fetching patient summary failed', { error: error.message });
      next(error);
    }
  } catch (error) {
    logger.error('Patient summary request failed', { error: error.message });
    next(error);
  }
};
