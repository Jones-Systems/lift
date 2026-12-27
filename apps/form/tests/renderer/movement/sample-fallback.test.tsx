import { afterEach, expect, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { MC } from '../../../src/features/movement/copy';
import { FormCheck } from '../../../src/features/movement/MovementCaptureFlow';
import { SAVED_PROPORTIONS, bodyScans, fakeStore, ports } from './harness';

afterEach(async () => { await cleanup(); });

const press = (id: string) => fireEvent.press(screen.getByTestId(id));

test('unavailable hardware explains the limit and the sample set shows a full review that cannot be saved', async () => {
  const { store } = fakeStore();
  await render(<FormCheck target={{ exerciseKind: 'squat', exerciseLabel: 'Front squat', workoutSessionId: 'session-1' }}
    ports={ports({ fake: null, assessments: store, bodyScans: bodyScans(null) })} onClose={() => {}} />);
  expect(screen.getByTestId('movement-unavailable')).toBeTruthy();
  expect(screen.getByText(`${MC.unavailableTitle}. ${MC.unavailable.module}`)).toBeTruthy();
  expect(screen.queryByTestId('movement-choose-video')).toBeNull();

  await press('movement-sample');
  expect(screen.getByTestId('movement-review')).toBeTruthy();
  expect(screen.getByRole('header', { name: 'Front squat' })).toBeTruthy();
  expect(screen.getAllByText('Front squat')).toHaveLength(1);
  expect(screen.getByTestId('movement-badge-sample')).toBeTruthy();
  expect(screen.getAllByText(/Samples can’t be saved to Progress\./)).toHaveLength(1);
  expect(screen.getByText(MC.unscored)).toBeTruthy();
  expect(screen.queryByText(MC.reviewReps)).toBeNull();
  expect(screen.queryByLabelText(MC.countPrompt)).toBeNull();
  expect(screen.queryByTestId('movement-rep-count')).toBeNull();
  expect(screen.queryByTestId('movement-estimated-reps')).toBeNull();
  expect(screen.queryByTestId('movement-overlay')).toBeNull();
  expect(screen.queryByTestId('movement-critique')).toBeNull();
  expect(screen.queryByTestId('movement-save')).toBeNull();
  expect(screen.queryByTestId('movement-save-blocked')).toBeNull();
  expect(store.saveMovementAssessment).not.toHaveBeenCalled();
  expect(screen.queryByTestId('movement-badge-bodyscan')).toBeNull();
  expect(screen.queryByText(/m\/s|uncalibrated/i)).toBeNull();
});

test('saved Body Scan proportions are neither requested nor displayed for a sample review', async () => {
  const scans = bodyScans(SAVED_PROPORTIONS);
  await render(<FormCheck target={{ exerciseKind: 'squat' }} ports={ports({ fake: null, bodyScans: scans })} onClose={() => {}} />);
  await press('movement-plate-none');
  await press('movement-sample');
  expect(scans.latestProportions).not.toHaveBeenCalled();
  expect(screen.queryByText(/body scan|speed|drift/i)).toBeNull();
  expect(screen.queryByLabelText(/body scan|speed|drift/i)).toBeNull();
  await press('movement-retake');
  expect(screen.getByTestId('movement-setup')).toBeTruthy();
});

test.each(['hack_squat', 'deadlift', 'bench_press', 'overhead_press'] as const)('%s sample renders a review', async exercise => {
  await render(<FormCheck target={{ exerciseKind: exercise }} ports={ports({ fake: null })} onClose={() => {}} />);
  await press('movement-sample');
  expect(screen.getByTestId('movement-review')).toBeTruthy();
  expect(screen.getByText(MC.unscored)).toBeTruthy();
  expect(screen.queryByTestId('movement-scores-overall')).toBeNull();
});
