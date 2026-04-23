const EPIC_SANDBOX_MRN_SYSTEM = 'urn:oid:1.2.840.114350.1.13.0.1.7.5.737384.14';

export const getPatientName = (patient: any) => {
  const given = patient?.name?.[0]?.given?.join(' ') || '';
  const family = patient?.name?.[0]?.family || '';
  const fullName = `${given} ${family}`.trim();

  return fullName || 'Unknown';
};

export const formatGender = (gender?: string) => {
  if (!gender) {
    return 'Unknown';
  }

  if (gender === 'Unknown') {
    return 'Unknown';
  }

  return gender.charAt(0).toUpperCase() + gender.slice(1);
};

export const formatDate = (value?: string) => {
  if (!value || value === 'Unknown') {
    return 'Unknown';
  }

  const parsedDate = new Date(value);
  if (Number.isNaN(parsedDate.getTime())) {
    return value;
  }

  return parsedDate.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
};

export const calculateAge = (birthDate?: string) => {
  if (!birthDate || birthDate === 'Unknown') {
    return null;
  }

  const parsedDate = new Date(birthDate);
  if (Number.isNaN(parsedDate.getTime())) {
    return null;
  }

  const today = new Date();
  let age = today.getFullYear() - parsedDate.getFullYear();
  const monthDiff = today.getMonth() - parsedDate.getMonth();

  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < parsedDate.getDate())) {
    age -= 1;
  }

  return age;
};

export const getDisplayedMrn = (resource: any, searchedMrn?: string) => {
  const identifiers = Array.isArray(resource?.identifier) ? resource.identifier : [];
  const normalizedSearch = searchedMrn?.trim();

  if (normalizedSearch) {
    const exactMatch = identifiers.find((identifier: any) => identifier?.value === normalizedSearch);
    if (exactMatch?.value) {
      return exactMatch.value;
    }
  }

  const sandboxMrn = identifiers.find(
    (identifier: any) => identifier?.system === EPIC_SANDBOX_MRN_SYSTEM && identifier?.value
  );
  if (sandboxMrn?.value) {
    return sandboxMrn.value;
  }

  const mrnLikeIdentifier = identifiers.find((identifier: any) => {
    const typeText = String(identifier?.type?.text || '').toLowerCase();
    const hasMrnCoding = Array.isArray(identifier?.type?.coding)
      ? identifier.type.coding.some((coding: any) =>
          ['mr', 'mrn', 'medical record number'].includes(
            String(coding?.code || coding?.display || '').toLowerCase()
          )
        )
      : false;

    return Boolean(identifier?.value) && (typeText.includes('mrn') || hasMrnCoding);
  });

  return mrnLikeIdentifier?.value || 'Unknown';
};
