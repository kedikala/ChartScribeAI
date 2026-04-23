import React, { useMemo, useState } from 'react';
import {
  Box,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Chip,
  Tabs,
  Tab,
} from '@mui/material';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import WarningIcon from '@mui/icons-material/Warning';
import { getCodeableConceptDisplay } from '../utils/fhirHelpers';

interface LabResultsListProps {
  observations: any;
}

interface LabTest {
  id: string;
  name: string;
  value: string | number;
  unit: string;
  date: string;
  referenceRange?: string;
  interpretation?: 'normal' | 'high' | 'low' | 'critical' | 'unknown';
  category: string;
  observedAt: number;
}

const getObservationCategory = (observation: any) =>
  getCodeableConceptDisplay(observation?.category?.[0], 'Other');

const getObservationName = (code: any, fallback = 'Unknown Test') =>
  getCodeableConceptDisplay(code, fallback);

const formatObservationDate = (observation: any) => {
  const rawDate =
    observation?.effectiveDateTime ||
    observation?.effectivePeriod?.start ||
    observation?.issued;

  if (!rawDate) {
    return {
      label: 'Unknown date',
      sortValue: 0,
    };
  }

  const parsedDate = new Date(rawDate);
  if (Number.isNaN(parsedDate.getTime())) {
    return {
      label: String(rawDate),
      sortValue: 0,
    };
  }

  return {
    label: parsedDate.toLocaleDateString(),
    sortValue: parsedDate.getTime(),
  };
};

const extractReferenceRange = (referenceRange: any) => {
  if (!Array.isArray(referenceRange) || referenceRange.length === 0) {
    return '';
  }

  const range = referenceRange[0];
  if (range?.text) {
    return range.text;
  }

  const low = range?.low?.value;
  const high = range?.high?.value;
  const unit = range?.low?.unit || range?.high?.unit || '';

  if (low !== undefined && high !== undefined) {
    return `${low}-${high}${unit ? ` ${unit}` : ''}`;
  }

  if (low !== undefined) {
    return `>= ${low}${unit ? ` ${unit}` : ''}`;
  }

  if (high !== undefined) {
    return `<= ${high}${unit ? ` ${unit}` : ''}`;
  }

  return '';
};

const extractInterpretation = (interpretation: any): LabTest['interpretation'] => {
  if (!Array.isArray(interpretation) || interpretation.length === 0) {
    return 'unknown';
  }

  const code = interpretation[0]?.coding?.[0]?.code;
  if (code === 'N') return 'normal';
  if (code === 'H' || code === 'HH') return 'high';
  if (code === 'L' || code === 'LL') return 'low';
  if (code === 'A' || code === 'AA') return 'critical';
  return 'unknown';
};

const extractObservationValue = (source: any) => {
  if (source?.valueQuantity) {
    return {
      value: source.valueQuantity.value,
      unit: source.valueQuantity.unit || '',
    };
  }

  if (source?.valueCodeableConcept) {
    return {
      value: getCodeableConceptDisplay(source.valueCodeableConcept, 'Coded value'),
      unit: '',
    };
  }

  if (source?.valueString) {
    return {
      value: source.valueString,
      unit: '',
    };
  }

  if (typeof source?.valueBoolean === 'boolean') {
    return {
      value: source.valueBoolean ? 'Positive' : 'Negative',
      unit: '',
    };
  }

  if (typeof source?.valueInteger === 'number') {
    return {
      value: source.valueInteger,
      unit: '',
    };
  }

  if (source?.dataAbsentReason) {
    return {
      value: getCodeableConceptDisplay(source.dataAbsentReason, 'No result available'),
      unit: '',
    };
  }

  return null;
};

const extractLabTests = (observations: any): LabTest[] => {
  const entries = observations?.entry || [];

  return entries.flatMap((entry: any) => {
    const observation = entry?.resource;
    if (!observation) {
      return [];
    }

    const category = getObservationCategory(observation);
    const date = formatObservationDate(observation);
    const observationInterpretation = extractInterpretation(observation.interpretation);

    const directValue = extractObservationValue(observation);
    if (directValue) {
      return [
        {
          id: observation.id,
          name: getObservationName(observation.code),
          value: directValue.value,
          unit: directValue.unit,
          date: date.label,
          referenceRange: extractReferenceRange(observation.referenceRange),
          interpretation: observationInterpretation,
          category,
          observedAt: date.sortValue,
        },
      ];
    }

    if (Array.isArray(observation.component) && observation.component.length > 0) {
      return observation.component
        .map((component: any, index: number) => {
          const componentValue = extractObservationValue(component);
          if (!componentValue) {
            return null;
          }

          return {
            id: `${observation.id}-component-${index}`,
            name: getObservationName(component.code),
            value: componentValue.value,
            unit: componentValue.unit,
            date: date.label,
            referenceRange: extractReferenceRange(component.referenceRange || observation.referenceRange),
            interpretation: extractInterpretation(component.interpretation || observation.interpretation),
            category,
            observedAt: date.sortValue,
          };
        })
        .filter(Boolean) as LabTest[];
    }

    // Skip pure panel/group observations with hasMember and no direct/component value.
    return [];
  });
};

const LabResultsList: React.FC<LabResultsListProps> = ({ observations }) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  const { labTests, categories } = useMemo(() => {
    const extractedTests = extractLabTests(observations).sort(
      (a, b) => b.observedAt - a.observedAt || a.name.localeCompare(b.name)
    );

    return {
      labTests: extractedTests,
      categories: Array.from(new Set(extractedTests.map((test) => test.category))),
    };
  }, [observations]);

  const handleCategoryChange = (_event: React.SyntheticEvent, newValue: string) => {
    setSelectedCategory(newValue);
  };

  const getStatusChip = (interpretation: string | undefined) => {
    switch (interpretation) {
      case 'normal':
        return <Chip icon={<CheckCircleIcon />} label="Normal" size="small" color="success" variant="outlined" />;
      case 'high':
        return <Chip icon={<TrendingUpIcon />} label="High" size="small" color="warning" variant="outlined" />;
      case 'low':
        return <Chip icon={<TrendingDownIcon />} label="Low" size="small" color="warning" variant="outlined" />;
      case 'critical':
        return <Chip icon={<WarningIcon />} label="Critical" size="small" color="error" variant="outlined" />;
      default:
        return null;
    }
  };

  const filteredTests =
    selectedCategory === 'all'
      ? labTests
      : labTests.filter((test) => test.category === selectedCategory);

  return (
    <Box>
      {categories.length > 1 && (
        <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 2 }}>
          <Tabs value={selectedCategory} onChange={handleCategoryChange} variant="scrollable" scrollButtons="auto">
            <Tab label="All Results" value="all" />
            {categories.map((category) => (
              <Tab key={category} label={category} value={category} />
            ))}
          </Tabs>
        </Box>
      )}

      {filteredTests.length > 0 ? (
        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell><Typography variant="subtitle2">Test</Typography></TableCell>
                <TableCell><Typography variant="subtitle2">Result</Typography></TableCell>
                <TableCell><Typography variant="subtitle2">Reference Range</Typography></TableCell>
                <TableCell><Typography variant="subtitle2">Status</Typography></TableCell>
                <TableCell><Typography variant="subtitle2">Date</Typography></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filteredTests.map((test) => (
                <TableRow
                  key={test.id}
                  sx={{
                    '&:last-child td, &:last-child th': { border: 0 },
                    backgroundColor:
                      test.interpretation === 'critical' ? 'rgba(255, 0, 0, 0.05)' : 'inherit',
                  }}
                >
                  <TableCell>
                    <Typography variant="body2">{test.name}</Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2" fontWeight={test.interpretation !== 'normal' ? 'bold' : 'normal'}>
                      {typeof test.value === 'number' ? test.value.toLocaleString() : test.value}
                      {test.unit && ` ${test.unit}`}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2" color="text.secondary">
                      {test.referenceRange || 'Not specified'}
                    </Typography>
                  </TableCell>
                  <TableCell>{getStatusChip(test.interpretation)}</TableCell>
                  <TableCell>
                    <Typography variant="body2" color="text.secondary">
                      {test.date}
                    </Typography>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      ) : (
        <Typography variant="body2" color="text.secondary">
          No lab results found in this category.
        </Typography>
      )}
    </Box>
  );
};

export default LabResultsList;
