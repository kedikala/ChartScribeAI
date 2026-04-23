const { BedrockRuntimeClient, InvokeModelCommand } = require('@aws-sdk/client-bedrock-runtime');
const OpenAI = require('openai');
const { getConfig } = require('../config/env');
const logger = require('../lib/logger');

const SOAP_SECTION_ORDER = [
  'subjective',
  'objective',
  'assessment',
  'plan',
  'billingCodes',
];

function createServiceError(message, statusCode = 503) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function createBedrockClient() {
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
    throw createServiceError(
      `Missing AI configuration for SOAP generation: ${missingFields.join(', ')}`
    );
  }

  return new BedrockRuntimeClient({
    region: ai.awsRegion,
    credentials: {
      accessKeyId: ai.awsAccessKeyId,
      secretAccessKey: ai.awsSecretAccessKey,
    },
  });
}

function createOpenAiClient() {
  const { ai } = getConfig();
  if (!ai.openAiApiKey) {
    throw createServiceError('Missing AI configuration for audio transcription: OPENAI_API_KEY');
  }

  return new OpenAI({
    apiKey: ai.openAiApiKey,
  });
}

function createEmptySoapSections() {
  return {
    subjective: '',
    objective: '',
    assessment: '',
    plan: '',
    billingCodes: '',
  };
}

function normalizeSoapText(value) {
  return String(value || '')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractSoapSectionsFromText(sourceText) {
  const sections = createEmptySoapSections();
  const normalizedSource = String(sourceText || '').replace(/\*\*/g, '');
  const headingRegex = /\b(subjective|objective|assessment|plan|billing codes?|icd-10\/cpt)\b\s*:/gi;
  const matches = Array.from(normalizedSource.matchAll(headingRegex));

  if (matches.length === 0) {
    return sections;
  }

  matches.forEach((match, index) => {
    const rawHeading = String(match[1] || '').toLowerCase();
    const key =
      rawHeading === 'billing code' ||
      rawHeading === 'billing codes' ||
      rawHeading === 'icd-10/cpt'
        ? 'billingCodes'
        : rawHeading;
    const startIndex = match.index + match[0].length;
    const endIndex =
      index < matches.length - 1 ? matches[index + 1].index : normalizedSource.length;
    sections[key] = normalizeSoapText(normalizedSource.slice(startIndex, endIndex));
  });

  return sections;
}

function parseSoapJsonResponse(responseText) {
  const rawText = String(responseText || '').trim();
  if (!rawText) {
    return null;
  }

  const withoutCodeFence = rawText
    .replace(/^```(?:json)?/i, '')
    .replace(/```$/i, '')
    .trim();
  const candidateTexts = [withoutCodeFence];
  const firstBraceIndex = withoutCodeFence.indexOf('{');
  const lastBraceIndex = withoutCodeFence.lastIndexOf('}');

  if (firstBraceIndex !== -1 && lastBraceIndex > firstBraceIndex) {
    candidateTexts.push(withoutCodeFence.slice(firstBraceIndex, lastBraceIndex + 1));
  }

  for (const candidateText of candidateTexts) {
    try {
      const parsed = JSON.parse(candidateText);
      return {
        subjective: normalizeSoapText(parsed.subjective),
        objective: normalizeSoapText(parsed.objective),
        assessment: normalizeSoapText(parsed.assessment),
        plan: normalizeSoapText(parsed.plan),
        billingCodes: normalizeSoapText(parsed.billingCodes),
      };
    } catch (_error) {
      continue;
    }
  }

  return null;
}

function hasStructuredSoapContent(sections) {
  return ['subjective', 'objective', 'assessment', 'plan'].some((key) =>
    Boolean(normalizeSoapText(sections?.[key]))
  );
}

function mergeSoapSections(...sectionSets) {
  return SOAP_SECTION_ORDER.reduce((merged, key) => {
    merged[key] =
      sectionSets
        .map((sections) => normalizeSoapText(sections?.[key]))
        .find(Boolean) || '';
    return merged;
  }, createEmptySoapSections());
}

function buildDefaultSoapSections(transcript) {
  const normalizedTranscript = normalizeSoapText(transcript);
  const excerpt = normalizedTranscript.slice(0, 240);

  return {
    subjective: excerpt
      ? `Patient discussed the following during the visit: ${excerpt}${normalizedTranscript.length > 240 ? '...' : ''}`
      : 'Patient discussed their current health concerns during the visit.',
    objective: 'Objective findings were not clearly structured in the transcript and need clinician review.',
    assessment: 'Assessment needs clinician review before finalization.',
    plan: 'Plan needs clinician review before finalization.',
    billingCodes: '99213 - Office visit, established patient, low complexity',
  };
}

const transcribeAudio = async (audioBuffer, mimeType) => {
  try {
    const openai = createOpenAiClient();
    const audioBlob = new Blob([audioBuffer], { type: mimeType });
    const audioFile = new File([audioBlob], 'audio.webm', { type: mimeType });

    let attempts = 0;
    const maxAttempts = 3;
    
    while (attempts < maxAttempts) {
      try {
        const transcription = await openai.audio.transcriptions.create({
          file: audioFile,
          model: 'whisper-1',
          language: 'en'
        });
        
        return transcription.text;
      } catch (error) {
        attempts++;
        logger.warn('OpenAI transcription attempt failed', {
          attempt: attempts,
          error: error.message,
        });
        
        if (attempts >= maxAttempts) {
          throw error;
        }
        
        await new Promise(resolve => setTimeout(resolve, 1000 * attempts));
      }
    }
  } catch (error) {
    logger.error('Audio transcription failed', { error: error.message });
    throw createServiceError(
      'Audio transcription unavailable. Please retry after verifying the audio file and AI configuration.',
      error.statusCode || 502
    );
  }
};

const generateSOAPNotes = async (transcript, patientData) => {
  const transcriptSections = extractSoapSectionsFromText(transcript);

  try {
    const { ai } = getConfig();
    const bedrock = createBedrockClient();
    const prompt = createSOAPPrompt(transcript, patientData);
    
    const command = new InvokeModelCommand({
      modelId: ai.awsBedrockModelId,
      contentType: 'application/json',
      accept: 'application/json',
      body: JSON.stringify({
        anthropic_version: "bedrock-2023-05-31",
        max_tokens: 2000,
        temperature: 0.3,
        messages: [
          {
            role: "user",
            content: prompt
          }
        ]
      })
    });

    const response = await bedrock.send(command);
    const responseBody = JSON.parse(new TextDecoder().decode(response.body));
    const parsed = parseSOAPResponse(responseBody.content?.[0]?.text || '');
    const merged = mergeSoapSections(parsed, transcriptSections, buildDefaultSoapSections(transcript));

    return merged;

  } catch (error) {
    logger.error('SOAP generation failed', { error: error.message });
    return generateFallbackSOAP(transcript, patientData, transcriptSections);
  }
};

const createSOAPPrompt = (transcript, patientData) => {
  const { patient, conditions, medications, observations } = patientData;
  
  const conditionNames = conditions.map(entry => {
    const condition = entry.resource;
    return condition.code?.coding?.[0]?.display || condition.code?.text || 'Unknown condition';
  }).join(', ') || 'None documented';

  const medicationNames = medications.map(entry => {
    const medication = entry.resource;
    return extractMedicationName(medication);
  }).join(', ') || 'None documented';

  const labResults = observations
    .filter(entry => {
      const obs = entry.resource;
      return obs.category?.[0]?.coding?.[0]?.code === 'laboratory';
    })
    .slice(0, 3)
    .map(entry => {
      const obs = entry.resource;
      const name = obs.code?.coding?.[0]?.display || obs.code?.text || 'Unknown test';
      const value = obs.valueQuantity?.value || obs.valueString || 'No value';
      const unit = obs.valueQuantity?.unit || '';
      return `${name}: ${value} ${unit}`.trim();
    }).join(', ') || 'None recent';
  
  return `You are a medical AI assistant. Generate a structured SOAP note based on the conversation transcript and patient context.

PATIENT CONTEXT:
- Name: ${patient?.name?.[0]?.given?.join(' ')} ${patient?.name?.[0]?.family}
- Age: ${calculateAge(patient?.birthDate)}
- Gender: ${patient?.gender}
- Active Conditions: ${conditionNames}
- Current Medications: ${medicationNames}
- Recent Labs: ${labResults}

CONVERSATION TRANSCRIPT:
${transcript}

Return valid JSON only with this exact shape:
{
  "subjective": "string",
  "objective": "string",
  "assessment": "string",
  "plan": "string",
  "billingCodes": "string"
}

Rules:
- Do not return markdown.
- Do not wrap the JSON in backticks.
- If the transcript already contains explicit SOAP headings, preserve and refine them.
- Keep each field concise, professional, and clinically accurate.
- Put billing suggestions in one string with semicolon-separated entries.
- Example billing format inside the string: "CPT: 99213 - Office visit, established patient, moderate complexity (Reason); ICD-10: I10 - Essential hypertension (Reason)"`;
};

const parseSOAPResponse = (response) => {
  try {
    const jsonSections = parseSoapJsonResponse(response);
    if (jsonSections && hasStructuredSoapContent(jsonSections)) {
      return jsonSections;
    }

    const textSections = extractSoapSectionsFromText(response);
    if (hasStructuredSoapContent(textSections)) {
      return textSections;
    }

    return createEmptySoapSections();
  } catch (error) {
    logger.error('SOAP response parsing failed', { error: error.message });
    return createEmptySoapSections();
  }
};

const generateFallbackSOAP = (transcript, _patientData, transcriptSections = createEmptySoapSections()) => {
  return mergeSoapSections(
    transcriptSections,
    buildDefaultSoapSections(transcript)
  );
};

const extractMedicationName = (medication) => {
  if (medication.medicationCodeableConcept?.coding?.[0]?.display) {
    return medication.medicationCodeableConcept.coding[0].display;
  }
  if (medication.medicationCodeableConcept?.text) {
    return medication.medicationCodeableConcept.text;
  }
  return 'Unknown medication';
};

const calculateAge = (birthDate) => {
  if (!birthDate) return 'Unknown';
  const today = new Date();
  const birth = new Date(birthDate);
  let age = today.getFullYear() - birth.getFullYear();
  const monthDiff = today.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
    age--;
  }
  return age;
};

module.exports = {
  transcribeAudio,
  generateSOAPNotes,
  extractSoapSectionsFromText,
  parseSOAPResponse,
};
