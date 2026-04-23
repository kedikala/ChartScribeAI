/**
 * Helper functions for working with FHIR resources
 */

export const getCodeableConceptDisplay = (concept: any, fallback = ''): string => {
  if (!concept) {
    return fallback;
  }

  const codingDisplay = Array.isArray(concept.coding)
    ? concept.coding.find((coding: any) => coding?.display)?.display ||
      concept.coding.find((coding: any) => coding?.code)?.code
    : '';

  return codingDisplay || concept.text || fallback;
};

/**
 * Extract the display name from a medication resource
 * Handles different ways medications can be represented in FHIR
 */
export const getMedicationDisplay = (medication: any): string => {
  if (!medication) return 'Unknown Medication';
  
  // Try medicationCodeableConcept first
  if (medication.medicationCodeableConcept) {
    return getCodeableConceptDisplay(medication.medicationCodeableConcept, 'Unknown Medication');
  }
  
  // Try medicationReference next
  if (medication.medicationReference) {
    return medication.medicationReference.display || 'Unknown Medication';
  }
  
  // Check for contained medication
  if (medication.contained && medication.contained.length > 0) {
    const containedMed = medication.contained.find((item: any) => item.resourceType === 'Medication');
    if (containedMed && containedMed.code) {
      return getCodeableConceptDisplay(containedMed.code, 'Unknown Medication');
    }
  }
  
  // Try direct code field (sometimes used in older FHIR versions)
  if (medication.code) {
    return getCodeableConceptDisplay(medication.code, 'Unknown Medication');
  }
  
  return 'Unknown Medication';
};

/**
 * Extract dosage instructions from a medication resource
 */
export const getMedicationDosage = (medication: any): string => {
  if (!medication) return 'No dosage information';
  
  // Check for dosageInstruction
  if (medication.dosageInstruction && medication.dosageInstruction.length > 0) {
    // Try text representation first
    if (medication.dosageInstruction[0].text) {
      return medication.dosageInstruction[0].text;
    }
    
    // Try to build from components
    const dosage = medication.dosageInstruction[0];
    let dosageStr = '';
    
    // Add dose
    if (dosage.doseAndRate && dosage.doseAndRate.length > 0) {
      const doseQuantity = dosage.doseAndRate[0].doseQuantity;
      if (doseQuantity) {
        dosageStr += `${doseQuantity.value} ${doseQuantity.unit || ''} `;
      }
    }
    
    // Add route
    if (dosage.route && dosage.route.coding && dosage.route.coding.length > 0) {
      dosageStr += `${dosage.route.coding[0].display || ''} `;
    }
    
    // Add timing
    if (dosage.timing && dosage.timing.repeat) {
      const repeat = dosage.timing.repeat;
      if (repeat.frequency && repeat.period) {
        dosageStr += `${repeat.frequency} time(s) every ${repeat.period} ${repeat.periodUnit || 'day(s)'} `;
      }
    }
    
    return dosageStr || 'No dosage information';
  }
  
  return 'No dosage information';
};

/**
 * Extract status information from a medication resource
 */
export const getMedicationStatus = (medication: any): string => {
  if (!medication) return 'unknown';
  
  return medication.status || 'unknown';
};

/**
 * Determine if a medication is active
 */
export const isMedicationActive = (medication: any): boolean => {
  if (!medication) return false;
  
  return medication.status === 'active';
};

/**
 * Extract reason for medication
 */
export const getMedicationReason = (medication: any): string => {
  if (!medication || !medication.reasonCode || medication.reasonCode.length === 0) {
    return '';
  }
  
  return getCodeableConceptDisplay(medication.reasonCode[0], '');
};

/**
 * Format the authored date in a user-friendly way
 */
export const formatAuthoredDate = (medication: any): string => {
  if (!medication || !medication.authoredOn) {
    return '';
  }
  
  try {
    const date = new Date(medication.authoredOn);
    return date.toLocaleDateString(undefined, { 
      year: 'numeric', 
      month: 'short', 
      day: 'numeric' 
    });
  } catch (_e) {
    return medication.authoredOn;
  }
};

/**
 * Check if medication is PRN (as needed)
 */
export const isPRNMedication = (medication: any): boolean => {
  if (!medication || !medication.dosageInstruction || medication.dosageInstruction.length === 0) {
    return false;
  }
  
  return !!medication.dosageInstruction[0].asNeededBoolean;
};

/**
 * Sort medications by status (active first, then others)
 */
export const sortMedicationsByStatus = (medications: any[]): any[] => {
  if (!medications) return [];
  
  return [...medications]
    .filter((entry) => !['entered-in-error', 'draft'].includes(entry?.resource?.status))
    .sort((a, b) => {
    const resourceA = a.resource;
    const resourceB = b.resource;
    
    // Active medications first
    if (resourceA.status === 'active' && resourceB.status !== 'active') {
      return -1;
    }
    if (resourceA.status !== 'active' && resourceB.status === 'active') {
      return 1;
    }
    
    // Then sort by authored date (newest first)
    if (resourceA.authoredOn && resourceB.authoredOn) {
      return new Date(resourceB.authoredOn).getTime() - new Date(resourceA.authoredOn).getTime();
    }
    
      return 0;
    });
};

/**
 * Get status color for medication
 * Returns a valid Material-UI color that exists in the theme palette
 */
export const getMedicationStatusColor = (status: string): 'primary' | 'secondary' | 'error' | 'warning' | 'info' | 'success' => {
  switch (status) {
    case 'active':
      return 'success';
    case 'stopped':
      return 'error';
    case 'completed':
      return 'warning';
    case 'on-hold':
      return 'info';
    case 'cancelled':
      return 'error';
    case 'entered-in-error':
      return 'error';
    case 'draft':
      return 'info';
    case 'unknown':
      return 'secondary';
    default:
      return 'primary';
  }
};
