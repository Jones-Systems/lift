import React, { useState } from 'react';
import { afterEach, expect, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import type { ExerciseSnapshot } from '../../../src/activity/contracts';
import { confirmStructuredReview, freezeCaptureContext, manualActivityDraft, type DraftResult } from '../../../src/activity/drafts/model';
import { draftToActivityWrite } from '../../../src/activity/drafts/validation';
import { ActivityEditor } from '../../../src/activity/presentation/ActivityEditor';
import type { ActivityActions, ActivitySnapshot } from '../../../src/activity/presentation/presentation';

// iOS shows the region's decimal mark on its number pad, so in much of the world the only one offered is a comma.

afterEach(async () => { await cleanup(); });

const exercise: ExerciseSnapshot = { ref: { source: 'global', id: 'press' }, name: 'Press', description: 'Synthetic exercise', movement: null,
  measurementType: 'repetitions', kind: 'resistance', loadApplicability: 'applicable', loadLabel: 'Weight',
  guidance: 'globalReference', cueStatus: 'globalReference', safetyAssessment: 'notEstablished' };
const context = freezeCaptureContext({ accountGeneration: 'synthetic-sign-in', draftId: 'synthetic-draft-0001',
  capturedAt: '2026-11-13T10:00:00Z', timeZone: 'America/New_York', selectedDate: '2026-11-10' });

/** The real editor over a draft that changes the way the app changes it. */
async function open() {
  let latest = manualActivityDraft(context, exercise);
  function Editor() {
    const [result, setResult] = useState(latest);
    const snapshot = { consumer: { draft: { phase: 'editing', result },
      catalog: { status: 'ready', value: { items: [exercise], selectionUses: ['manual'] } } } } as unknown as ActivitySnapshot;
    const actions = { edit: async (change: (current: DraftResult) => DraftResult) => { latest = change(latest); setResult(latest); } };
    return <ActivityEditor snapshot={snapshot} actions={actions as unknown as ActivityActions} advanced={false} loadUnit="kg" />;
  }
  await render(<Editor />);
  return () => draftToActivityWrite(confirmStructuredReview(latest)).items[0];
}
/** Types one character at a time, as a person does; a half-typed "62," must not be cleared or rewritten. */
async function type(label: string, text: string) {
  for (let end = 1; end <= text.length; end++) await fireEvent.changeText(screen.getByLabelText(label), text.slice(0, end));
}

test('a weight and distance typed with a decimal comma stay as typed and are recorded as decimals', async () => {
  const recorded = await open();
  await fireEvent.press(screen.getByText('Enter weight'));
  await type('Exercise 1 weight (kg)', '62,5');
  await fireEvent.press(screen.getByText('Add sets, time or distance'));
  await type('Exercise 1 distance', '5,25');
  expect(screen.getByLabelText('Exercise 1 weight (kg)').props.value).toBe('62,5');
  expect(screen.getByLabelText('Exercise 1 distance').props.value).toBe('5,25');
  expect(recorded()).toMatchObject({ load: { state: 'knownValue', value: 62.5, unit: 'kg' }, distance: { value: 5.25, unit: 'km' } });
});
