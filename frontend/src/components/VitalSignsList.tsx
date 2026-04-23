import React, { useEffect, useState } from 'react';
import {
  Box,
  Typography,
  Grid
} from '@mui/material';
import FavoriteBorderIcon from '@mui/icons-material/FavoriteBorder';
import DeviceThermostatIcon from '@mui/icons-material/DeviceThermostat';
import MonitorWeightIcon from '@mui/icons-material/MonitorWeight';
import HeightIcon from '@mui/icons-material/Height';
import AccessTimeIcon from '@mui/icons-material/AccessTime';

interface VitalSignsListProps {
  vitalSigns: any;
}

interface VitalSign {
  id: string;
  name: string;
  value: string | number;
  unit: string;
  date: string;
  time: string;
  code: string;
  effectiveDateTime?: string;
}

const VitalSignsList: React.FC<VitalSignsListProps> = ({ vitalSigns }) => {
  const [height, setHeight] = useState<VitalSign | null>(null);
  const [weight, setWeight] = useState<VitalSign | null>(null);
  const [bloodPressure, setBloodPressure] = useState<VitalSign | null>(null);
  const [heartRate, setHeartRate] = useState<VitalSign | null>(null);
  const [temperature, setTemperature] = useState<VitalSign | null>(null);

  useEffect(() => {
    if (vitalSigns?.entry?.length > 0) {
      // Group vitals by type
      const heightVitals: VitalSign[] = [];
      const weightVitals: VitalSign[] = [];
      const bpVitals: VitalSign[] = [];
      const hrVitals: VitalSign[] = [];
      const tempVitals: VitalSign[] = [];
      
      vitalSigns.entry.forEach((entry: any) => {
        const obs = entry.resource;
        
        // Extract vital sign name
        const name = obs.code?.coding?.[0]?.display || obs.code?.text || 'Unknown Vital';
        const code = obs.code?.coding?.[0]?.code || '';
        
        // Extract value and unit
        let value: string | number = 'No value';
        let unit = '';
        
        if (obs.valueQuantity) {
          value = obs.valueQuantity.value;
          unit = obs.valueQuantity.unit || '';
        } else if (obs.valueString) {
          value = obs.valueString;
        } else if (obs.valueCodeableConcept) {
          value = obs.valueCodeableConcept.coding?.[0]?.display || 
                 obs.valueCodeableConcept.text || 
                 'Coded value';
        } else if (obs.component && obs.component.length > 0) {
          // Handle blood pressure which has systolic and diastolic components
          const systolic = obs.component.find((c: any) => 
            c.code?.coding?.some((coding: any) => coding.code === '8480-6')
          );
          
          const diastolic = obs.component.find((c: any) => 
            c.code?.coding?.some((coding: any) => coding.code === '8462-4')
          );
          
          if (systolic && diastolic && systolic.valueQuantity && diastolic.valueQuantity) {
            value = `${systolic.valueQuantity.value || '?'}/${diastolic.valueQuantity.value || '?'}`;
            unit = systolic.valueQuantity.unit || 'mmHg';
          }
        }
        
        // Extract date and time
        let date = 'Unknown date';
        let time = '';
        if (obs.effectiveDateTime) {
          const dateObj = new Date(obs.effectiveDateTime);
          date = dateObj.toLocaleDateString();
          time = dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        }
        
        const vitalSign: VitalSign = {
          id: obs.id,
          name,
          value,
          unit,
          date,
          time,
          code,
          effectiveDateTime: obs.effectiveDateTime
        };
        
        // Special handling for blood pressure
        if (code === '85354-9' || code === '55284-4' || name.toLowerCase().includes('blood pressure')) {
          bpVitals.push(vitalSign);
        }
        // Check for BP components
        else if (obs.component && obs.component.length > 0) {
          const hasSystolic = obs.component.some((c: any) => 
            c.code?.coding?.some((coding: any) => coding.code === '8480-6')
          );
          
          const hasDiastolic = obs.component.some((c: any) => 
            c.code?.coding?.some((coding: any) => coding.code === '8462-4')
          );
          
          if (hasSystolic && hasDiastolic) {
            bpVitals.push(vitalSign);
          }
        }
        // Temperature - check multiple codes and name patterns
        else if (
          code === '8310-5' || 
          code === '8331-1' || // Oral temperature
          code === '8320-4' || // Axillary temperature
          code === '8327-9' || // Rectal temperature
          code === '8328-7' || // Tympanic temperature
          name.toLowerCase().includes('temperature') || 
          name.toLowerCase().includes('temp')
        ) {
          tempVitals.push(vitalSign);
        }
        // Other vital signs
        else if (code === '8302-2' || name.toLowerCase().includes('height')) {
          heightVitals.push(vitalSign);
        } else if (code === '29463-7' || name.toLowerCase().includes('weight')) {
          weightVitals.push(vitalSign);
        } else if (code === '8867-4' || name.toLowerCase().includes('heart rate') || name.toLowerCase().includes('pulse')) {
          hrVitals.push(vitalSign);
        }
      });
      
      // Sort each category by date (newest first) and take the most recent
      const sortByDate = (a: VitalSign, b: VitalSign) => {
        if (!a.effectiveDateTime) return 1;
        if (!b.effectiveDateTime) return -1;
        return new Date(b.effectiveDateTime).getTime() - new Date(a.effectiveDateTime).getTime();
      };
      
      // Set the most recent vital of each type
      setHeight(heightVitals.sort(sortByDate)[0] || null);
      setWeight(weightVitals.sort(sortByDate)[0] || null);
      setBloodPressure(bpVitals.sort(sortByDate)[0] || null);
      setHeartRate(hrVitals.sort(sortByDate)[0] || null);
      setTemperature(tempVitals.sort(sortByDate)[0] || null);
    }
  }, [vitalSigns]);

  const renderVitalSign = (
    title: string, 
    vital: VitalSign | null, 
    icon: React.ReactNode,
    bgColor: string,
    iconColor: string
  ) => {
    return (
      <Grid item xs={4} sm={2} md="auto">
        <Box 
          sx={{ 
            display: 'flex',
            alignItems: 'center',
            p: 0.75,
            borderRadius: 1,
            border: '1px solid #e0e0e0',
            height: '100%',
            minWidth: '100px'
          }}
        >
          {/* Icon */}
          <Box 
            sx={{ 
              bgcolor: bgColor,
              color: iconColor,
              borderRadius: '50%',
              width: 24,
              height: 24,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              mr: 1
            }}
          >
            {icon}
          </Box>
          
          {/* Value and label */}
          <Box>
            <Typography variant="body2" fontWeight="medium" sx={{ lineHeight: 1.2 }}>
              {title}
            </Typography>
            <Typography variant="body1" fontWeight="bold" sx={{ lineHeight: 1.2 }}>
              {vital ? (
                <>
                  {typeof vital.value === 'number' ? vital.value.toLocaleString() : vital.value}
                  <Typography component="span" variant="caption" color="text.secondary" sx={{ ml: 0.5 }}>
                    {vital.unit}
                  </Typography>
                </>
              ) : 'N/A'}
            </Typography>
            {vital && vital.time && (
              <Typography variant="caption" color="text.secondary" sx={{ display: 'flex', alignItems: 'center' }}>
                <AccessTimeIcon sx={{ fontSize: '0.7rem', mr: 0.25 }} />
                {vital.time}
              </Typography>
            )}
          </Box>
        </Box>
      </Grid>
    );
  };

  return (
    <Grid container spacing={1}>
      {renderVitalSign(
        "Height", 
        height, 
        <HeightIcon sx={{ fontSize: 14 }} />,
        '#1976d2', // darker blue
        'white'
      )}
      
      {renderVitalSign(
        "Weight", 
        weight, 
        <MonitorWeightIcon sx={{ fontSize: 14 }} />,
        '#388e3c', // darker green
        'white'
      )}
      
      {renderVitalSign(
        "BP", 
        bloodPressure, 
        <Box sx={{ fontSize: 10, fontWeight: 'bold' }}>BP</Box>,
        '#d32f2f', // darker red
        'white'
      )}
      
      {renderVitalSign(
        "Pulse", 
        heartRate, 
        <FavoriteBorderIcon sx={{ fontSize: 14 }} />,
        '#c2185b', // darker pink
        'white'
      )}
      
      {renderVitalSign(
        "Temp", 
        temperature, 
        <DeviceThermostatIcon sx={{ fontSize: 14 }} />,
        '#7b1fa2', // darker purple
        'white'
      )}
    </Grid>
  );
};

export default VitalSignsList;
