import { afterEach, expect, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react-native';
import { MC } from '../../../src/features/movement/copy';
import { FormCheck } from '../../../src/features/movement/MovementCaptureFlow';
import { SAVED_PROPORTIONS, bodyScans, fakeStore, ports } from './harness';

afterEach(async () => { await cleanup(); });

const press = (id: string) => fireEvent.press(screen.getByTestId(id));

test('unavailable hardware explains the limit and the sample set shows a full review that cannot be saved', async () => {
  const { store } = fakeStore();
  await render(<FormCheck target={{ exerciseKind: 'squat', workoutSessionId: 'session-1' }}
    ports={ports({ fake: null, assessments: store, bodyScans: bodyScans(null) })} onClose={() => {}} />);
  expect(screen.getByTestId('movement-unavailable')).toBeTruthy();
  expect(screen.getByText(`${MC.unavailableTitle}. ${MC.unavailable.module}`)).toBeTruthy();
  expect(screen.queryByTestId('movement-choose-video')).toBeNull();

  await press('movement-sample');
  expect(screen.getByTestId('movement-review')).toBeTruthy();
  expect(screen.getByTestId('movement-badge-sample')).toBeTruthy();
  expect(screen.getByText(MC.sampleNote)).toBeTruthy();
  // The full replay, rep table and critique are there.
  expect(screen.getByTestId('movement-overlay-path-r1-eccentric')).toBeTruthy();
  expect(screen.getByTestId('movement-row-5')).toBeTruthy();
  expect(screen.getByTestId('movement-critique')).toBeTruthy();
  // Personal saving is blocked: no Save action, a clear reason, and the store is never called.
  expect(screen.queryByTestId('movement-save')).toBeNull();
  expect(screen.getByTestId('movement-save-blocked').props.children).toBe(MC.saveSampleBlocked);
  expect(store.saveMovementAssessment).not.toHaveBeenCalled();
  expect(screen.queryByTestId('movement-badge-bodyscan')).toBeNull();
  // A 450 mm plate is assumed for the sample's scale, so speed is shown.
  expect(within(screen.getByTestId('movement-badge-calibration')).getByText(MC.calibrated(450))).toBeTruthy();
  expect(screen.getByTestId('movement-row-1-speed').props.children).toMatch(/m\/s$/);
});

test('sample set with a saved Body Scan shows the Body Scan adjusted chip; Path only withholds speed everywhere', async () => {
  await render(<FormCheck target={{ exerciseKind: 'squat' }} ports={ports({ fake: null, bodyScans: bodyScans(SAVED_PROPORTIONS) })} onClose={() => {}} />);
  expect(screen.getByTestId('movement-bodyscan-status').props.children).toBe(MC.bodyScan.found);
  await press('movement-plate-none');
  await press('movement-sample');
  expect(screen.getByTestId('movement-badge-bodyscan')).toBeTruthy();
  expect(within(screen.getByTestId('movement-badge-calibration')).getByText(MC.uncalibrated)).toBeTruthy();
  for (const row of [1, 2, 3, 4, 5]) expect(screen.getByTestId(`movement-row-${row}-speed`).props.children).toBe(MC.uncalibrated);
  expect(screen.getByTestId('movement-readout-speed').props.children).toBe(MC.uncalibrated);
  expect(screen.getByTestId('movement-readout-drift').props.children).toMatch(/^\d+%$/);
  // Retake returns to setup.
  await press('movement-retake');
  expect(screen.getByTestId('movement-setup')).toBeTruthy();
});

test('a failing Body Scan load falls back to reference proportions without blocking the check', async () => {
  const scans = { latestProportions: async () => { throw new Error('synthetic'); } };
  await render(<FormCheck target={{ exerciseKind: 'rdl' }} ports={ports({ fake: null, bodyScans: scans })} onClose={() => {}} />);
  expect(screen.getByTestId('movement-bodyscan-status').props.children).toBe(MC.bodyScan.failed);
  await press('movement-sample');
  expect(screen.getByTestId('movement-review-title').props.children).toBe('Romanian deadlift');
  expect(screen.queryByTestId('movement-badge-bodyscan')).toBeNull();
});

test.each(['hack_squat', 'deadlift', 'bench_press', 'overhead_press'] as const)('%s sample renders a review', async exercise => {
  await render(<FormCheck target={{ exerciseKind: exercise }} ports={ports({ fake: null })} onClose={() => {}} />);
  await press('movement-sample');
  expect(screen.getByTestId('movement-review')).toBeTruthy();
  expect(screen.getByTestId('movement-scores-overall')).toBeTruthy();
  expect(screen.queryByTestId('movement-abstained')).toBeNull();
});
