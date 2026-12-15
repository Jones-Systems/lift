import React from 'react';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo } from 'react-native';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react-native';
import type { AppMode, Exercise, PerformedSet, WorkoutSession } from '../../src/api/domain';
import type { FormResources } from '../../src/api/resources';
import { ApiError } from '../../src/api/transport';
import { AthleteEdition, studioAthlete } from '../../src/coreLab/athlete';
import type { Direction } from '../../src/coreLab/contract';
import { dawn } from '../../src/coreLab/dawn';
import { grove } from '../../src/coreLab/grove';
import { LiveDesign } from '../../src/coreLab/live/context';
import { SetMarks } from '../../src/coreLab/live/workout/SetMarks';
import { pace } from '../../src/coreLab/pace';
import { IllustrationProvider } from '../../src/features/shared/illustration';
import * as motion from '../../src/features/shared/motion';
import { MotionProvider } from '../../src/features/shared/motionProvider';
import { TC } from '../../src/features/training/copy';
import { useSetBeats } from '../../src/features/training/useSetBeats';
import { useWorkout } from '../../src/features/training/useWorkout';
import { WorkoutScreen } from '../../src/features/training/WorkoutScreen';
import { TextScaleOverride } from '../../src/variants/a/theme';

jest.mock('expo-crypto', () => ({
  ...jest.requireActual<typeof import('expo-crypto')>('expo-crypto'),
  randomUUID: () => require('node:crypto').randomUUID(),
}));

const at = '2026-01-01T12:00:00.000Z';
const exercise: Exercise = {
  id: 'goblet-squat', name: 'Goblet squat', loadLabel: 'kg', retired: false, provenance: {}, cues: [],
  requiredConstraints: [{ id: 'constraint', required: true, text: 'Synthetic constraint' }],
};
const target = { id: 'item', exerciseId: exercise.id, setTarget: 3, repMin: 8, repMax: 10, targetKg: 24 };
const saved: PerformedSet = {
  id: 'confirmed', occurrenceId: 'move', setNumber: 1, reps: 10, weightKg: 24, status: 'confirmed',
  revision: 1, createdAt: at, updatedAt: at,
};
const initial: WorkoutSession = {
  id: 'session', planId: 'plan', planRevision: 1, status: 'active', revision: 1, sets: [], startedAt: at, completedAt: null,
  planSnapshot: { name: 'Synthetic strength', minutes: 20, items: [target] },
  occurrences: [{ id: 'move', itemId: target.id, exerciseId: exercise.id, position: 0, target }],
};
const timing = { now: () => 1000, wallNow: () => 1000, subscribe: () => () => undefined };
const noop = () => undefined;

function Host({ resources, mode }: { resources: FormResources; mode: AppMode }) {
  const { beat, onAcknowledged } = useSetBeats({ initial, presented: true });
  const workout = useWorkout({ initial, resources, onAcknowledged, onChanged: noop, onCompleted: noop, onUnauthenticated: noop });
  return (
    <WorkoutScreen resources={resources} appMode={mode} workout={workout} exercises={{ [exercise.id]: exercise }}
      loadUnit="kg" stats={null} onLeave={noop} onOpenCues={noop} presented beat={beat} restTiming={timing} />
  );
}

async function mount(design: Direction, addSet: FormResources['addSet'], reduced = false, mode: AppMode = 'basic') {
  const readback = jest.fn<FormResources['workout']>().mockResolvedValue({ ...initial, sets: [saved], revision: 2 });
  const resources: Pick<FormResources, 'addSet' | 'workout' | 'cues'> = {
    addSet, workout: readback,
    cues: async (exerciseId: string) => ({
      revision: 1, exerciseId, kept: [], rejected: [], order: [], replacementRequested: [], requiredConstraints: [], availableCues: [],
    }),
  };
  const timingConfig = jest.spyOn(motion, 'timingConfig');
  await render(
    <LiveDesign.Provider value={design}>
      <AthleteEdition.Provider value={design.theme.id}>
        <MotionProvider reduceMotion={reduced}>
          <IllustrationProvider renderers={[studioAthlete]}>
            <TextScaleOverride fontScale={1}><Host resources={resources as FormResources} mode={mode} /></TextScaleOverride>
          </IllustrationProvider>
        </MotionProvider>
      </AthleteEdition.Provider>
    </LiveDesign.Provider>,
  );
  expect(screen.getByTestId(`live-workout-${design.theme.id}`)).toBeTruthy();
  expect(screen.getByTestId('a-workout-figure-studio-athlete')).toBeTruthy();
  expect(screen.getByText('Synthetic constraint')).toBeTruthy();
  expect(screen.getByTestId('a-workout-target')).toHaveTextContent('3 sets · 8–10 reps · 24 kg');
  return { readback, confirmations: () => timingConfig.mock.calls.filter(([ms]) => ms === motion.motionDuration.confirm) };
}

beforeEach(() => {
  jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(noop);
  jest.spyOn(motion, 'haptic').mockImplementation(noop);
});
afterEach(async () => { await cleanup(); });

const press = (id: string) => fireEvent.press(screen.getByTestId(id));

test.each([dawn, pace, grove])('$theme.id keeps a rapid press from skipping rest or saving the next set', async design => {
  const add = jest.fn(async () => ({ set: saved, sessionRevision: 2 }));
  const now = jest.spyOn(Date, 'now').mockReturnValue(1000);
  try {
    await mount(design, add, true);
    await press('a-workout-primary');
    now.mockReturnValue(1080);
    await press('a-rest-skip');
    expect(screen.getByTestId('a-rest')).toBeTruthy();
    now.mockReturnValue(1700);
    await press('a-rest-skip');
    expect(screen.queryByTestId('a-rest')).toBeNull();
    now.mockReturnValue(1780);
    await press('a-workout-primary');
    expect(add).toHaveBeenCalledTimes(1);
  } finally { now.mockRestore(); }
});

test('Dawn waits for the matching write, then reveals one mark without restarting rest', async () => {
  let resolve!: (result: { set: PerformedSet; sessionRevision: number }) => void;
  const pending = new Promise<{ set: PerformedSet; sessionRevision: number }>(done => { resolve = done; });
  const add = jest.fn(() => pending);
  const { confirmations } = await mount(dawn, add);
  await press('a-workout-reps-increase');
  await press('a-workout-weight-decrease');
  await press('a-workout-primary');
  expect(add).toHaveBeenCalledWith(initial, expect.objectContaining({ occurrenceId: 'move', reps: 11, weightKg: 23.5 }), expect.any(String));
  expect(screen.getByLabelText('Set 1, saving')).toBeTruthy();
  expect(screen.queryByTestId('live-set-mark-1')).toBeNull();
  expect(confirmations()).toHaveLength(0);
  await press('a-rest-pause');
  await press('a-rest-add-30');
  await act(async () => { resolve({ set: { ...saved, reps: 11, weightKg: 23.5 }, sessionRevision: 2 }); });
  expect(screen.getByTestId('a-rest-status')).toHaveTextContent(TC.restSaved(1));
  expect(screen.getByTestId('a-rest-time')).toHaveTextContent('2:00');
  expect(within(screen.getByLabelText('Set 1, recorded')).getByTestId('live-set-mark-1')).toBeTruthy();
  expect(screen.getByLabelText('Set 2, current')).toBeTruthy();
  await press('a-rest-resume');
  const later = jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 1000);
  await press('a-rest-skip');
  later.mockRestore();
  expect(screen.queryByTestId('a-rest')).toBeNull();
  expect(confirmations()).toHaveLength(1);
});

test('Pace preserves the unknown-set recovery path and only marks a verified readback', async () => {
  const add = jest.fn(async () => { throw new ApiError(0, 'network_unavailable', 'lost', true); });
  const { confirmations, readback } = await mount(pace, add, false, 'advanced');
  await press('a-workout-primary');
  expect(screen.getByTestId('a-target-table')).toBeTruthy();
  expect(screen.getByLabelText('Set 1, not confirmed')).toBeTruthy();
  expect(screen.queryByTestId('live-set-mark-1')).toBeNull();
  expect(confirmations()).toHaveLength(0);
  await fireEvent.press(screen.getByText(TC.checkSaved));
  expect(readback).toHaveBeenCalledWith(initial.id);
  expect(add).toHaveBeenCalledTimes(1);
  expect(screen.getByTestId('live-set-mark-1')).toBeTruthy();
  expect(screen.queryByText(TC.checkSaved)).toBeNull();
  expect(confirmations()).toHaveLength(1);
});

test('Grove keeps invalid input guarded and shows the saved leaf without travel under Reduce Motion', async () => {
  const add = jest.fn(async () => ({ set: saved, sessionRevision: 2 }));
  const { confirmations } = await mount(grove, add, true);
  await press('a-workout-reps-value');
  await fireEvent.changeText(screen.getByTestId('a-workout-reps-input'), '101');
  expect(screen.getByTestId('a-workout-reps-error')).toBeTruthy();
  await press('a-workout-primary');
  expect(add).not.toHaveBeenCalled();
  await fireEvent.changeText(screen.getByTestId('a-workout-reps-input'), '10');
  await press('a-workout-primary');
  expect(screen.getByTestId('live-set-mark-1')).toBeTruthy();
  expect(screen.queryByTestId('a-workout-demo-replay')).toBeNull();
  expect(confirmations()).toHaveLength(0);
});

test('Restored marks, unrelated acknowledgments and covered saves never replay', async () => {
  const animate = jest.spyOn(motion, 'timingConfig');
  const row = (seq: number, setId: string, presented = true) => (
    <SetMarks theme={grove.theme} label="Set 2 of 3" chips={['done', 'current', 'not-started']} confirmed={[saved]}
      beat={{ kind: 'next', seq, setId, setNumber: saved.setNumber, occurrenceId: saved.occurrenceId }}
      presented={presented} reduceMotion={false} />
  );
  const view = await render(row(1, saved.id));
  expect(screen.getByLabelText('Set 1, recorded')).toBeTruthy();
  await view.rerender(row(2, 'other'));
  await view.rerender(row(3, saved.id, false));
  await view.rerender(row(3, saved.id));
  expect(animate).not.toHaveBeenCalled();
});
