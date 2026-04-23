const FhirService = require('../services/fhirService');

describe('FhirService', () => {
  it('creates request-scoped axios clients', () => {
    const service = new FhirService({
      baseUrl: 'https://example.com/fhir',
      accessToken: 'token-one',
      scope: 'user/Patient.read',
    });

    const firstClient = service.getAxiosInstance();

    service.setAccessToken('token-two', 'user/Observation.read');
    const secondClient = service.getAxiosInstance();

    expect(firstClient).not.toBe(secondClient);
    expect(firstClient.defaults.baseURL).toBe('https://example.com/fhir');
    expect(firstClient.defaults.headers.Authorization).toBe('Bearer token-one');
    expect(secondClient.defaults.headers.Authorization).toBe('Bearer token-two');
    expect(service.hasRequiredScope('Observation')).toBe(true);
  });

  it('accepts SMART v2 shorthand scopes from Epic', () => {
    const service = new FhirService({
      baseUrl: 'https://example.com/fhir',
      accessToken: 'token-one',
      scope: 'user/Patient.r user/Patient.s user/Observation.r?category=http://terminology.hl7.org/CodeSystem/observation-category|laboratory',
    });

    expect(service.hasRequiredScope('Patient')).toBe(true);
    expect(service.hasRequiredScope('PatientSearch')).toBe(true);
    expect(service.hasRequiredScope('Observation')).toBe(true);
  });

  it('qualifies MRN searches with the configured identifier system', () => {
    const service = new FhirService({
      baseUrl: 'https://example.com/fhir',
      accessToken: 'token-one',
      scope: 'user/Patient.s',
      patientMrnSystem: 'urn:oid:test-mrn',
    });

    expect(service.qualifyIdentifierSearch('203710')).toBe('urn:oid:test-mrn|203710');
    expect(service.qualifyIdentifierSearch('urn:oid:other|203710')).toBe('urn:oid:other|203710');
  });

  it('prefers the configured MRN identifier over unrelated identifiers', () => {
    const service = new FhirService({
      baseUrl: 'https://example.com/fhir',
      accessToken: 'token-one',
      scope: 'user/Patient.s',
      patientMrnSystem: 'urn:oid:test-mrn',
    });

    expect(
      service.getPatientMrn({
        identifier: [
          { system: 'urn:oid:other', value: 'FHR4G7L03F6Z3F8' },
          { system: 'urn:oid:test-mrn', value: '203710' },
        ],
      })
    ).toBe('203710');
  });
});
