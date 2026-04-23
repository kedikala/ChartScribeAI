const { BedrockRuntimeClient, InvokeModelCommand } = require('@aws-sdk/client-bedrock-runtime');
const { getConfig } = require('../config/env');
const logger = require('../lib/logger');

class AiService {
  constructor() {
    this.bedrockClient = null;
    this.modelId = null;
  }

  getBedrockClient() {
    const { ai } = getConfig();
    const missingFields = [
      ['AWS_REGION', ai.awsRegion],
      ['AWS_ACCESS_KEY_ID', ai.awsAccessKeyId],
      ['AWS_SECRET_ACCESS_KEY', ai.awsSecretAccessKey],
      ['AWS_BEDROCK_MODEL_ID', ai.awsBedrockModelId],
    ]
      .filter(([, value]) => !value)
      .map(([name]) => name);

    if (missingFields.length > 0) {
      throw new Error(
        `Missing AI configuration for question generation: ${missingFields.join(', ')}`
      );
    }

    if (!this.bedrockClient || this.modelId !== ai.awsBedrockModelId) {
      this.bedrockClient = new BedrockRuntimeClient({
        region: ai.awsRegion,
        credentials: {
          accessKeyId: ai.awsAccessKeyId,
          secretAccessKey: ai.awsSecretAccessKey,
        },
      });
      this.modelId = ai.awsBedrockModelId;
    }

    return this.bedrockClient;
  }

  /**
   * Extract relevant patient information for AI context
   */
  extractPatientContext(patientData) {
    const context = {
      demographics: {},
      conditions: [],
      medications: [],
      labResults: [],
      vitalSigns: [],
      allergies: [],
      abnormalities: []
    };

    // Extract demographics
    if (patientData.patient) {
      const patient = patientData.patient;
      context.demographics = {
        age: this.calculateAge(patient.birthDate),
        gender: patient.gender,
        birthDate: patient.birthDate
      };
    }

    // Extract conditions
    if (patientData.conditions?.entry) {
      context.conditions = patientData.conditions.entry.map(entry => {
        const condition = entry.resource;
        return {
          name: condition.code?.text || condition.code?.coding?.[0]?.display || 'Unknown condition',
          status: condition.clinicalStatus?.coding?.[0]?.code,
          onsetDate: condition.onsetDateTime,
          category: condition.category?.[0]?.coding?.[0]?.display
        };
      });
    }

    // Extract medications
    if (patientData.medications?.entry) {
      context.medications = patientData.medications.entry.map(entry => {
        const med = entry.resource;
        return {
          name: this.getMedicationDisplay(med),
          status: med.status,
          dosage: med.dosageInstruction?.[0]?.text,
          authoredOn: med.authoredOn
        };
      });
    }

    // Extract lab results (observations)
    if (patientData.observations?.entry) {
      context.labResults = patientData.observations.entry.map(entry => {
        const obs = entry.resource;
        const result = {
          name: obs.code?.text || obs.code?.coding?.[0]?.display || 'Unknown test',
          value: this.extractObservationValue(obs),
          date: obs.effectiveDateTime,
          status: obs.status,
          category: obs.category?.[0]?.coding?.[0]?.display
        };

        // Check for abnormalities
        if (obs.interpretation) {
          const interpretation = obs.interpretation[0]?.coding?.[0]?.code;
          if (['H', 'HH', 'L', 'LL', 'A', 'AA'].includes(interpretation)) {
            context.abnormalities.push(`${result.name}: ${result.value} (${interpretation})`);
          }
        }

        return result;
      });
    }

    // Extract vital signs
    if (patientData.vitalSigns?.entry) {
      context.vitalSigns = patientData.vitalSigns.entry.map(entry => {
        const vital = entry.resource;
        const result = {
          name: vital.code?.text || vital.code?.coding?.[0]?.display || 'Unknown vital',
          value: this.extractObservationValue(vital),
          date: vital.effectiveDateTime,
          category: vital.category?.[0]?.coding?.[0]?.display
        };

        // Check for vital sign abnormalities
        if (vital.interpretation) {
          const interpretation = vital.interpretation[0]?.coding?.[0]?.code;
          if (['H', 'HH', 'L', 'LL', 'A', 'AA'].includes(interpretation)) {
            context.abnormalities.push(`${result.name}: ${result.value} (${interpretation})`);
          }
        }

        return result;
      });
    }

    // Extract allergies
    if (patientData.allergies?.entry) {
      context.allergies = patientData.allergies.entry.map(entry => {
        const allergy = entry.resource;
        return {
          substance: allergy.code?.text || allergy.code?.coding?.[0]?.display || 'Unknown allergen',
          criticality: allergy.criticality,
          type: allergy.type,
          category: allergy.category?.[0],
          reactions: allergy.reaction?.map(r => r.manifestation?.[0]?.text || r.manifestation?.[0]?.coding?.[0]?.display)
        };
      });
    }

    return context;
  }

  /**
   * Extract value from FHIR observation
   */
  extractObservationValue(observation) {
    if (observation.valueQuantity) {
      return `${observation.valueQuantity.value} ${observation.valueQuantity.unit || ''}`;
    }
    if (observation.valueString) {
      return observation.valueString;
    }
    if (observation.valueCodeableConcept) {
      return observation.valueCodeableConcept.text || observation.valueCodeableConcept.coding?.[0]?.display;
    }
    if (observation.component) {
      return observation.component.map(comp => {
        const name = comp.code?.text || comp.code?.coding?.[0]?.display;
        const value = comp.valueQuantity ? `${comp.valueQuantity.value} ${comp.valueQuantity.unit || ''}` : comp.valueString;
        return `${name}: ${value}`;
      }).join(', ');
    }
    return 'No value recorded';
  }

  /**
   * Calculate age from birth date
   */
  calculateAge(birthDate) {
    if (!birthDate) return null;
    const birth = new Date(birthDate);
    const today = new Date();
    let age = today.getFullYear() - birth.getFullYear();
    const monthDiff = today.getMonth() - birth.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
      age--;
    }
    return age;
  }

  /**
   * Extract medication display name (matches frontend logic)
   * Handles different ways medications can be represented in FHIR
   */
  getMedicationDisplay(medication) {
    if (!medication) return 'Unknown Medication';

    // Try medicationCodeableConcept first (most common in Epic)
    if (medication.medicationCodeableConcept) {
      return medication.medicationCodeableConcept.coding?.[0]?.display ||
             medication.medicationCodeableConcept.text || 'Unknown Medication';
    }

    // Try medicationReference next
    if (medication.medicationReference) {
      return medication.medicationReference.display || 'Unknown Medication';
    }

    // Check for contained medication
    if (medication.contained && medication.contained.length > 0) {
      const containedMed = medication.contained.find(item => item.resourceType === 'Medication');
      if (containedMed && containedMed.code) {
        return containedMed.code.coding?.[0]?.display ||
               containedMed.code.text || 'Unknown Medication';
      }
    }

    // Try direct code field (sometimes used in older FHIR versions)
    if (medication.code) {
      return medication.code.coding?.[0]?.display ||
             medication.code.text || 'Unknown Medication';
    }

    return 'Unknown Medication';
  }

  /**
   * Get fallback questions when no patient data is available
   */
  getFallbackQuestions() {
    return [
      "How have you been feeling since your last visit?",
      "Are you taking your medications as prescribed?",
      "Have you noticed any new symptoms or changes?",
      "How would you rate your overall pain or discomfort?",
      "Are there any concerns you'd like to discuss today?"
    ];
  }

  /**
   * Generate AI prompt for question generation
   */
  generatePrompt(patientContext) {
    const {
      demographics,
      conditions,
      medications,
      labResults,
      vitalSigns,
      allergies,
      abnormalities
    } = patientContext;

    let prompt = `You are an AI assistant helping healthcare providers generate relevant clinical questions for patient encounters. Based on the following patient data, generate exactly 5 specific, clinically relevant questions that a provider should ask during the visit.

PATIENT INFORMATION:
`;

    // Add demographics
    if (demographics.age || demographics.gender) {
      prompt += `Demographics: ${demographics.age ? `${demographics.age} years old` : ''} ${demographics.gender || ''}`;
    }

    // Prioritize abnormalities
    if (abnormalities.length > 0) {
      prompt += `\n\nABNORMAL FINDINGS (PRIORITY):\n${abnormalities.join('\n')}`;
    }

    // Add conditions
    if (conditions.length > 0) {
      prompt += `\n\nACTIVE CONDITIONS:\n${conditions.map(c => `- ${c.name} (${c.status || 'unknown status'})`).join('\n')}`;
    }

    // Add medications
    if (medications.length > 0) {
      prompt += `\n\nCURRENT MEDICATIONS:\n${medications.map(m => `- ${m.name} (${m.status || 'unknown status'})`).join('\n')}`;
    }

    // Add recent lab results
    if (labResults.length > 0) {
      const recentLabs = labResults.slice(0, 10); // Limit to most recent
      prompt += `\n\nRECENT LAB RESULTS:\n${recentLabs.map(lab => `- ${lab.name}: ${lab.value}`).join('\n')}`;
    }

    // Add vital signs
    if (vitalSigns.length > 0) {
      const recentVitals = vitalSigns.slice(0, 8); // Limit to most recent
      prompt += `\n\nVITAL SIGNS:\n${recentVitals.map(vital => `- ${vital.name}: ${vital.value}`).join('\n')}`;
    }

    // Add allergies
    if (allergies.length > 0) {
      prompt += `\n\nKNOWN ALLERGIES:\n${allergies.map(a => `- ${a.substance} (${a.criticality || 'unknown severity'})`).join('\n')}`;
    }

    prompt += `\n\nINSTRUCTIONS:
1. Prioritize questions about any abnormal findings or concerning patterns in the data
2. Focus on medication adherence, side effects, and effectiveness if medications are present
3. Ask about symptom changes related to existing conditions
4. Include questions about lifestyle factors that might affect the patient's conditions
5. Make questions specific to this patient's data, not generic

Generate exactly 5 questions with explanations. For each question, provide:
- The question itself
- A brief explanation of why this question is clinically important based on the patient's data

Format each entry as:
1. [QUESTION]: "Your question here"
   [REASON]: Why this question is important based on the patient's specific conditions, medications, or abnormal findings.

2. [QUESTION]: "Your next question here"
   [REASON]: Clinical reasoning for this question.

Continue for all 5 questions.`;

    return prompt;
  }

  /**
   * Call AWS Bedrock to generate questions
   */
  async callBedrock(prompt) {
    try {
      const bedrockClient = this.getBedrockClient();
      const requestBody = {
        anthropic_version: "bedrock-2023-05-31",
        max_tokens: 500,
        temperature: 0.7,
        messages: [
          {
            role: "user",
            content: prompt
          }
        ]
      };

      const command = new InvokeModelCommand({
        modelId: this.modelId,
        body: JSON.stringify(requestBody),
        contentType: 'application/json',
        accept: 'application/json',
      });

      const response = await bedrockClient.send(command);

      const responseBody = JSON.parse(new TextDecoder().decode(response.body));
      return responseBody.content?.[0]?.text || 'No response generated';
    } catch (error) {
      logger.error('AWS Bedrock call failed', { error: error.message });
      throw new Error(`AWS Bedrock API call failed: ${error.message}`);
    }
  }

  /**
   * Parse AI response into questions array with reasoning
   */
  parseQuestions(aiResponse) {
    const questions = [];
    const lines = aiResponse.split('\n');

    let currentQuestion = null;
    let currentReason = null;

    for (const line of lines) {
      const trimmedLine = line.trim();

      // Look for [QUESTION]: pattern
      const questionMatch = trimmedLine.match(/^\d+\.\s*\[QUESTION\]:\s*"?([^"]+)"?/);
      if (questionMatch) {
        // If we have a previous complete question, add it
        if (currentQuestion && currentReason) {
          questions.push({
            question: currentQuestion,
            reason: currentReason
          });
        }
        currentQuestion = questionMatch[1].trim();
        currentReason = null;
        continue;
      }

      // Look for [REASON]: pattern
      const reasonMatch = trimmedLine.match(/^\[REASON\]:\s*(.+)/);
      if (reasonMatch && currentQuestion) {
        currentReason = reasonMatch[1].trim();
        continue;
      }

      // Handle multi-line reasons
      if (currentQuestion && !currentReason && trimmedLine && !trimmedLine.includes('[')) {
        currentReason = trimmedLine;
        continue;
      }

      // Handle continuation of reasons
      if (currentQuestion && currentReason && trimmedLine && !trimmedLine.includes('[') && !questionMatch) {
        currentReason += ' ' + trimmedLine;
      }
    }

    // Add the last question if complete
    if (currentQuestion && currentReason) {
      questions.push({
        question: currentQuestion,
        reason: currentReason
      });
    }

    // Fallback to simple parsing if structured parsing failed
    if (questions.length === 0) {
      logger.warn('Structured AI question parsing failed; using fallback parser');
      return this.parseSimpleQuestions(aiResponse);
    }

    // Ensure we have exactly 5 questions
    while (questions.length < 5) {
      const fallbackQuestions = [
        { question: "How have you been feeling since your last visit?", reason: "General health assessment" },
        { question: "Are you taking your medications as prescribed?", reason: "Medication adherence check" },
        { question: "Have you noticed any new symptoms or changes?", reason: "Symptom monitoring" },
        { question: "How would you rate your overall pain or discomfort?", reason: "Pain assessment" },
        { question: "Are there any concerns you'd like to discuss today?", reason: "Open-ended patient concerns" }
      ];

      if (fallbackQuestions.length > 0) {
        questions.push(fallbackQuestions.shift());
      } else {
        break;
      }
    }

    return questions.slice(0, 5); // Ensure exactly 5 questions
  }

  /**
   * Simple fallback question parsing (for backward compatibility)
   */
  parseSimpleQuestions(aiResponse) {
    const lines = aiResponse.split('\n').filter(line => line.trim());
    const questions = [];

    for (const line of lines) {
      // Look for numbered questions
      const match = line.match(/^\d+\.\s*(.+)$/);
      if (match) {
        questions.push({
          question: match[1].trim(),
          reason: "Clinical assessment"
        });
      }
    }

    // Ensure we have exactly 5 questions
    if (questions.length < 5) {
      const fallbackQuestions = [
        { question: "How have you been feeling since your last visit?", reason: "General health assessment" },
        { question: "Are you taking your medications as prescribed?", reason: "Medication adherence check" },
        { question: "Have you noticed any new symptoms or changes?", reason: "Symptom monitoring" },
        { question: "How would you rate your overall pain or discomfort?", reason: "Pain assessment" },
        { question: "Are there any concerns you'd like to discuss today?", reason: "Open-ended patient concerns" }
      ];

      while (questions.length < 5 && fallbackQuestions.length > 0) {
        questions.push(fallbackQuestions.shift());
      }
    }

    return questions.slice(0, 5);
  }

  /**
   * Generate suggested questions using provided patient data (no API calls)
   */
  async generateSuggestedQuestionsFromData(patientId, patientData) {
    try {
      if (!patientData) {
        logger.warn('Question generation invoked without patient data', { patientId });
        return this.getFallbackQuestions();
      }

      const patientContext = this.extractPatientContext(patientData);

      const prompt = this.generatePrompt(patientContext);

      const aiResponse = await this.callBedrock(prompt);

      const questions = this.parseQuestions(aiResponse);
      return questions;

    } catch (error) {
      logger.error('Generating AI questions from data failed', {
        patientId,
        error: error.message,
      });
      throw error;
    }
  }

  /**
   * Generate suggested questions based on comprehensive patient data (legacy method)
   */
  async generateSuggestedQuestions(patientId, fhirService) {
    try {
      const patientData = await this.getComprehensivePatientData(patientId, fhirService);
      return this.generateSuggestedQuestionsFromData(patientId, patientData);

    } catch (error) {
      logger.error('Generating AI questions failed', {
        patientId,
        error: error.message,
      });
      throw error;
    }
  }

  /**
   * Get comprehensive patient data from FHIR service
   */
  async getComprehensivePatientData(patientId, fhirService) {
    try {
      const [patient, conditions, medications, observations, allergies, vitalSigns] = await Promise.all([
        fhirService.getPatientById(patientId).catch(err => {
          logger.warn('Unable to fetch patient demographics for AI context', {
            patientId,
            error: err.message,
          });
          return null;
        }),
        fhirService.getPatientConditions(patientId).catch(err => {
          logger.warn('Unable to fetch patient conditions for AI context', {
            patientId,
            error: err.message,
          });
          return { entry: [] };
        }),
        fhirService.getPatientMedications(patientId).catch(err => {
          logger.warn('Unable to fetch patient medications for AI context', {
            patientId,
            error: err.message,
          });
          return { entry: [] };
        }),
        fhirService.getPatientObservations(patientId, { category: 'laboratory' }).catch(err => {
          logger.warn('Unable to fetch patient observations for AI context', {
            patientId,
            error: err.message,
          });
          return { entry: [] };
        }),
        fhirService.getPatientAllergies(patientId).catch(err => {
          logger.warn('Unable to fetch patient allergies for AI context', {
            patientId,
            error: err.message,
          });
          return { entry: [] };
        }),
        fhirService.getPatientVitalSigns(patientId).catch(err => {
          logger.warn('Unable to fetch patient vitals for AI context', {
            patientId,
            error: err.message,
          });
          return { entry: [] };
        })
      ]);

      return {
        patient,
        conditions,
        medications,
        observations,
        allergies,
        vitalSigns
      };
    } catch (error) {
      logger.error('Fetching comprehensive patient data failed', {
        patientId,
        error: error.message,
      });
      throw error;
    }
  }
}

module.exports = new AiService();
