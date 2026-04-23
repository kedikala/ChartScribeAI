jest.mock('openai', () => {
  return jest.fn().mockImplementation(() => ({
    audio: {
      transcriptions: {
        create: jest.fn(),
      },
    },
  }));
});

jest.mock('../lib/logger', () => ({
  warn: jest.fn(),
  error: jest.fn(),
}));

const OpenAI = require('openai');
const {
  transcribeAudio,
  extractSoapSectionsFromText,
  parseSOAPResponse,
} = require('../services/voiceService');

describe('transcribeAudio', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  it('fails closed when transcription cannot be started', async () => {
    OpenAI.mockImplementation(() => {
      throw new Error('Missing API key');
    });

    await expect(
      transcribeAudio(Buffer.from('audio-bytes'), 'audio/webm')
    ).rejects.toMatchObject({
      message:
        'Audio transcription unavailable. Please retry after verifying the audio file and AI configuration.',
      statusCode: 502,
    });
  });
});

describe('SOAP parsing helpers', () => {
  it('extracts SOAP sections directly from headed transcript text', () => {
    const sections = extractSoapSectionsFromText(
      'Subjective: dizziness for two days. Objective: blood pressure 138 over 84. Assessment: likely dehydration. Plan: oral fluids and follow-up.'
    );

    expect(sections).toEqual(
      expect.objectContaining({
        subjective: 'dizziness for two days.',
        objective: 'blood pressure 138 over 84.',
        assessment: 'likely dehydration.',
        plan: 'oral fluids and follow-up.',
      })
    );
  });

  it('parses strict JSON SOAP responses from the model', () => {
    const sections = parseSOAPResponse(
      JSON.stringify({
        subjective: 'Headache for three days.',
        objective: 'Afebrile. Neuro exam nonfocal.',
        assessment: 'Tension headache.',
        plan: 'Hydration and acetaminophen as needed.',
        billingCodes: 'CPT: 99213 - Office visit (Reason)',
      })
    );

    expect(sections).toEqual(
      expect.objectContaining({
        subjective: 'Headache for three days.',
        objective: 'Afebrile. Neuro exam nonfocal.',
        assessment: 'Tension headache.',
        plan: 'Hydration and acetaminophen as needed.',
      })
    );
  });
});
