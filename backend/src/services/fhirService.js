const axios = require('axios');
const logger = require('../lib/logger');
const { hasGrantedScope } = require('../utils/scopeUtils');

const CONDITION_CATEGORY_ALLOWLIST = new Set([
  'problem-list-item',
  'encounter-diagnosis',
  'health-concern',
]);

class FhirService {
  constructor({ baseUrl, accessToken, scope, patientMrnSystem }) {
    this.baseUrl = baseUrl;
    this.accessToken = accessToken;
    this.scope = scope || '';
    this.patientMrnSystem = patientMrnSystem ||
      'urn:oid:1.2.840.114350.1.13.0.1.7.5.737384.14';
    this.requiredScopes = {
      Patient: 'user/Patient.read',
      PatientSearch: 'user/Patient.search',
      Condition: 'user/Condition.read',
      MedicationRequest: 'user/MedicationRequest.read',
      Observation: 'user/Observation.read',
      AllergyIntolerance: 'user/AllergyIntolerance.read',
      Immunization: 'user/Immunization.read',
    };
  }

  extractOperationOutcome(error) {
    const issues = Array.isArray(error?.response?.data?.issue) ? error.response.data.issue : [];
    if (issues.length === 0) {
      return null;
    }

    return issues.map((issue) => ({
      severity: issue.severity,
      code: issue.code,
      diagnostics: issue.diagnostics,
      details: issue.details?.text,
    }));
  }

  createEpicWriteError(error, fallbackMessage) {
    const wrappedError = new Error(fallbackMessage);
    wrappedError.statusCode = error?.response?.status || 502;
    wrappedError.originalError = error;
    return wrappedError;
  }
  
  /**
   * Set the access token for API calls
   */
  setAccessToken(token, scope) {
    this.accessToken = token;
    this.scope = scope;
  }
  
  /**
   * Check if we have the required scope for a resource
   */
  hasRequiredScope(resourceType) {
    const requiredScope = this.requiredScopes[resourceType];
    if (!requiredScope) {
      return true;
    }

    return this.hasScope(requiredScope);
  }

  hasScope(scopeName) {
    return hasGrantedScope(this.scope, scopeName);
  }
  
  /**
   * Get an Axios instance with the proper headers
   */
  getAxiosInstance() {
    return axios.create({
      baseURL: this.baseUrl,
      headers: {
        'Authorization': `Bearer ${this.accessToken}`,
        'Accept': 'application/json',
        'Content-Type': 'application/json',
      },
    });
  }

  /**
   * Handle API errors consistently
   */
  handleApiError(error, resourceType, patientId) {
    if (error.response) {
      const operationOutcome = this.extractOperationOutcome(error);
      logger.error(`FHIR request failed for ${resourceType}`, {
        patientId,
        status: error.response.status,
        statusText: error.response.statusText,
        resourceType,
        operationOutcome,
      });

      if (error.response.status === 403) {
        logger.warn(`FHIR scope missing for ${resourceType}`, {
          patientId,
          requiredScope: this.requiredScopes[resourceType],
        });
      }
    } else if (error.request) {
      logger.error(`FHIR request returned no response for ${resourceType}`, {
        patientId,
      });
    } else {
      logger.error(`FHIR client setup failed for ${resourceType}`, {
        patientId,
        error: error.message,
      });
    }

  }

  getPatientMrn(resource) {
    if (!Array.isArray(resource?.identifier)) {
      return null;
    }

    const exactSystemMatch = resource.identifier.find(
      (identifier) => identifier?.system === this.patientMrnSystem && identifier?.value
    );
    if (exactSystemMatch?.value) {
      return exactSystemMatch.value;
    }

    const mrnLikeIdentifier = resource.identifier.find((identifier) => {
      const typeText = String(identifier?.type?.text || '').toLowerCase();
      const typeCoding = Array.isArray(identifier?.type?.coding)
        ? identifier.type.coding.some((coding) =>
            ['mr', 'mrn', 'medical record number'].includes(
              String(coding?.code || coding?.display || '').toLowerCase()
            )
          )
        : false;

      return Boolean(identifier?.value) && (typeText.includes('mrn') || typeCoding);
    });

    return mrnLikeIdentifier?.value || null;
  }

  qualifyIdentifierSearch(identifier) {
    if (!identifier) {
      return null;
    }

    if (identifier.includes('|')) {
      return identifier;
    }

    return `${this.patientMrnSystem}|${identifier}`;
  }

  getConditionCategoryCodes(condition) {
    if (!Array.isArray(condition?.category)) {
      return [];
    }

    return condition.category.flatMap((category) =>
      Array.isArray(category?.coding)
        ? category.coding
            .map((coding) => coding?.code)
            .filter(Boolean)
        : []
    );
  }

  filterConditionEntries(entries = []) {
    return entries.filter((entry) => {
      const categoryCodes = this.getConditionCategoryCodes(entry?.resource);
      if (categoryCodes.length === 0) {
        return true;
      }

      return categoryCodes.some((code) => CONDITION_CATEGORY_ALLOWLIST.has(code));
    });
  }

  /**
   * Search for patients by name, identifier, or birthdate
   */
  async searchPatients(params = {}) {
    const http = this.getAxiosInstance();
    const queryParams = new URLSearchParams();
    const exactIdentifierSearch = params.identifier?.trim() || '';

    if (!this.hasRequiredScope('PatientSearch')) {
      logger.warn('Searching patients without the required Patient.search scope');
      return {
        resourceType: "Bundle",
        type: "searchset",
        total: 0,
        entry: [],
      };
    }

    if (params.name) queryParams.append('name', params.name);
    if (params.identifier) {
      queryParams.append('identifier', this.qualifyIdentifierSearch(params.identifier));
    }
    if (params.birthdate) queryParams.append('birthdate', params.birthdate);

    try {
      const response = await http.get(`/Patient?${queryParams.toString()}`);
      if (!exactIdentifierSearch) {
        return response.data;
      }

      const filteredEntries = (response.data.entry || []).filter((entry) => {
        const mrn = this.getPatientMrn(entry.resource);
        return mrn === exactIdentifierSearch;
      });

      return {
        ...response.data,
        total: filteredEntries.length,
        entry: filteredEntries,
      };
    } catch (error) {
      this.handleApiError(error, 'Patient', 'search');
      
      // Return empty bundle on error
      return {
        resourceType: "Bundle",
        type: "searchset",
        total: 0,
        entry: [],
      };
    }
  }
  
  /**
   * Get patient by ID
   */
  async getPatientById(patientId) {
    const http = this.getAxiosInstance();

    if (!this.hasRequiredScope('Patient')) {
      logger.warn('Fetching patient without the required Patient scope', {
        patientId,
      });
    }

    try {
      const response = await http.get(`/Patient/${patientId}`);
      return response.data;
    } catch (error) {
      this.handleApiError(error, 'Patient', patientId);
      throw error;
    }
  }
  
  /**
   * Get patient conditions
   */
  async getPatientConditions(patientId) {
    const http = this.getAxiosInstance();

    if (!this.hasRequiredScope('Condition')) {
      logger.warn('Fetching conditions without the required Condition scope', {
        patientId,
      });
    }

    try {
      const response = await http.get(`/Condition?patient=${patientId}`);
      const filteredEntries = this.filterConditionEntries(response.data.entry || []);

      return {
        ...response.data,
        total: filteredEntries.length,
        entry: filteredEntries,
      };
    } catch (error) {
      this.handleApiError(error, 'Condition', patientId);
      
      // Return empty bundle on error
      return {
        resourceType: "Bundle",
        type: "searchset",
        total: 0,
        entry: [],
      };
    }
  }
  
  /**
   * Get patient medications
   */
  async getPatientMedications(patientId) {
    const http = this.getAxiosInstance();

    if (!this.hasRequiredScope('MedicationRequest')) {
      logger.warn('Fetching medications without the required MedicationRequest scope', {
        patientId,
      });
    }

    try {
      const response = await http.get(`/MedicationRequest?patient=${patientId}`);
      return response.data;
    } catch (error) {
      this.handleApiError(error, 'MedicationRequest', patientId);
      
      // Return empty bundle on error
      return {
        resourceType: "Bundle",
        type: "searchset",
        total: 0,
        entry: [],
      };
    }
  }
  
  /**
   * Get patient observations (lab results)
   */
  async getPatientObservations(patientId, params = {}) {
    const http = this.getAxiosInstance();
    const queryParams = new URLSearchParams();

    if (!this.hasRequiredScope('Observation')) {
      logger.warn('Fetching observations without the required Observation scope', {
        patientId,
      });
    }

    queryParams.append('patient', patientId);

    if (params.category) queryParams.append('category', params.category);
    if (params.code) queryParams.append('code', params.code);
    if (params.date) queryParams.append('date', params.date);

    try {
      const response = await http.get(`/Observation?${queryParams.toString()}`);
      return response.data;
    } catch (error) {
      this.handleApiError(error, 'Observation', patientId);
      
      // Return empty bundle on error
      return {
        resourceType: "Bundle",
        type: "searchset",
        total: 0,
        entry: [],
      };
    }
  }
  
  /**
   * Get patient vital signs including height and weight
   */
  async getPatientVitalSigns(patientId) {
    const http = this.getAxiosInstance();

    if (!this.hasRequiredScope('Observation')) {
      logger.warn('Fetching vital signs without the required Observation scope', {
        patientId,
      });
    }

    try {
      const vitalSignsResponse = await http.get(`/Observation?patient=${patientId}&category=vital-signs`);

      const isOperationOutcome = vitalSignsResponse.data.resourceType === 'OperationOutcome';

      if (isOperationOutcome) {
        logger.warn('Received OperationOutcome instead of vital signs bundle', {
          patientId,
        });

        return {
          resourceType: "Bundle",
          type: "searchset",
          total: 0,
          entry: [],
        };
      }

      return vitalSignsResponse.data;
    } catch (error) {
      this.handleApiError(error, 'Observation (Vital Signs)', patientId);

      return {
        resourceType: "Bundle",
        type: "searchset",
        total: 0,
        entry: [],
      };
    }
  }
  
  /**
   * Get patient allergies
   */
  async getPatientAllergies(patientId) {
    const http = this.getAxiosInstance();

    if (!this.hasRequiredScope('AllergyIntolerance')) {
      logger.warn('Fetching allergies without the required AllergyIntolerance scope', {
        patientId,
      });
    }

    try {
      const response = await http.get(`/AllergyIntolerance?patient=${patientId}`);
      return response.data;
    } catch (error) {
      this.handleApiError(error, 'AllergyIntolerance', patientId);
      
      // Return empty bundle on error
      return {
        resourceType: "Bundle",
        type: "searchset",
        total: 0,
        entry: [],
      };
    }
  }
  
  /**
   * Get patient immunizations
   */
  async getPatientImmunizations(patientId) {
    const http = this.getAxiosInstance();

    if (!this.hasRequiredScope('Immunization')) {
      logger.warn('Fetching immunizations without the required Immunization scope', {
        patientId,
      });
    }

    try {
      const response = await http.get(`/Immunization?patient=${patientId}`);
      return response.data;
    } catch (error) {
      this.handleApiError(error, 'Immunization', patientId);
      
      // Return empty bundle on error
      return {
        resourceType: "Bundle",
        type: "searchset",
        total: 0,
        entry: [],
      };
    }
  }
}

module.exports = FhirService;
