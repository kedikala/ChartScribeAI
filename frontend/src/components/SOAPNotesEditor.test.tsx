import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SOAPNote, SOAPNotesEditor } from './SOAPNotesEditor';

const baseNote: SOAPNote = {
  id: 1,
  timestamp: '2026-04-21T15:00:00.000Z',
  transcript: 'Transcript',
  status: 'final',
  soapNotes: {
    subjective: 'Subjective',
    objective: 'Objective',
    assessment: 'Assessment',
    plan: 'Plan',
    billingCodes: '99213 - Office visit',
  },
};

describe('SOAPNotesEditor', () => {
  it('shows generated SOAP content and transcript controls', async () => {
    render(
      <SOAPNotesEditor
        soapNotes={[baseNote]}
        patientName="Ada Lovelace"
        onNotesUpdate={jest.fn()}
      />
    );

    expect(screen.getByText(/s - subjective/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /view transcript/i })).toBeInTheDocument();
  });

  it('shows the draft-state review message', () => {
    render(
      <SOAPNotesEditor
        soapNotes={[{ ...baseNote, status: 'draft' }]}
        patientName="Ada Lovelace"
        onNotesUpdate={jest.fn()}
      />
    );

    expect(
      screen.getByText(/finalize this note after reviewing the generated soap sections/i)
    ).toBeInTheDocument();
  });
});
