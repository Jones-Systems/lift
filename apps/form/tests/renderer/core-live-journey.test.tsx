import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo } from 'react-native';
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react-native';
import type { LegacyWorkoutSessionWire, PerformedSet } from '../../src/api/domain';
import { AthleteEdition, studioAthlete } from '../../src/coreLab/athlete';
import type { Direction } from '../../src/coreLab/contract';
import { dawn } from '../../src/coreLab/dawn';
import { grove } from '../../src/coreLab/grove';
import { LiveDesign } from '../../src/coreLab/live/context';
import { pace } from '../../src/coreLab/pace';
import { IllustrationProvider } from '../../src/features/shared/illustration';
import * as preferences from '../../src/features/shared/motionProvider';
import * as motion from '../../src/features/shared/motion';
import { TrainingSlot } from '../../src/features/training';
import { emptyWeek, flush, json, mountShellV3, planWire, reset, TODAY, type ShellOptions } from './shell-v3-harness';

jest.mock('expo-crypto', () => ({
  ...jest.requireActual<typeof import('expo-crypto')>('expo-crypto'),
  randomUUID: () => require('node:crypto').randomUUID(),
}));

beforeEach(() => {
  jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
  jest.spyOn(preferences, 'useReduceMotion').mockReturnValue(true);
  jest.spyOn(motion, 'haptic').mockImplementation(() => undefined);
});
afterEach(async () => { await cleanup(); reset(); });

const plan = planWire('wednesday', 'Wednesday strength');
const target = { ...plan.items[0], targetKg: 15 };
const snapshot = { ...plan, name: 'Saved squat session', items: [target] };
const scheduled = { ...plan, revision: 2, minutes: 32 };
const startedAt = `${TODAY}T13:00:00.000Z`;
const completedAt = `${TODAY}T13:17:00.000Z`;
const first: PerformedSet = {
  id: 'one', occurrenceId: 'occ', setNumber: 1, revision: 1, status: 'confirmed', reps: 7, weightKg: 17.5,
  createdAt: startedAt, updatedAt: startedAt,
};
const draft: PerformedSet = { ...first, id: 'two', setNumber: 2, status: 'draft', reps: 43, weightKg: 80 };
const voided: PerformedSet = { ...first, id: 'three', setNumber: 3, status: 'voided', reps: 39, weightKg: 90 };
const active: LegacyWorkoutSessionWire = {
  id: 'session-17', status: 'active', revision: 5, planId: snapshot.id, planRevision: snapshot.revision,
  planSnapshot: snapshot, startedAt, completedAt: null, sets: [first, draft, voided],
  occurrences: [{ id: 'occ', itemId: target.id, exerciseId: target.exerciseId, position: 0, target }],
};
const resumed = { ...active, revision: 6, sets: [{ ...first, revision: 2, reps: 9 }, draft, voided] };
const receipt: LegacyWorkoutSessionWire = { ...resumed, status: 'completed', revision: 7, completedAt };
const sessions = '/v1/workout-sessions';
const detail = `${sessions}/${active.id}`;
const tap = async (id: string) => { await fireEvent.press(screen.getByTestId(id)); await flush(); };

async function mount(design: Direction | null, route: NonNullable<ShellOptions['route']>, openCommunity?: () => void) {
  const shell = await mountShellV3({
    plans: [[scheduled]],
    renderHome: ctx => {
      const home = <TrainingSlot {...ctx} openCommunity={openCommunity} />;
      return design ? (
        <LiveDesign.Provider value={design}>
          <AthleteEdition.Provider value={design.theme.id}>
            <IllustrationProvider renderers={[studioAthlete]}>{home}</IllustrationProvider>
          </AthleteEdition.Provider>
        </LiveDesign.Provider>
      ) : home;
    },
    route(path, init, url) {
      if (path === '/v1/schedule') return json({
        ...emptyWeek(), template: [{ weekday: 3, planId: scheduled.id }],
        days: [{ date: TODAY, planId: scheduled.id, planName: scheduled.name, status: 'planned' }],
      });
      if (path === '/v1/exercises/squat/cue-preferences') return json({
        revision: 1, exerciseId: 'squat', kept: [], rejected: [], order: [], replacementRequested: [],
        requiredConstraints: [], availableCues: [],
      });
      return route(path, init, url);
    },
  });
  await screen.findByTestId('a-today-week-progress');
  await flush();
  expect(screen.getByTestId('a-today-title')).toHaveTextContent('Hello, Rowan.');
  return () => shell.calls.filter(call => call.includes(sessions));
}

test.each([dawn, pace, grove])('$theme.id resumes the saved session and replaces the partial receipt with verified detail', async design => {
  const openCommunity = jest.fn();
  let release!: (response: Response) => void;
  const readback = new Promise<Response>(resolve => { release = resolve; });
  let finished = false;
  let submitted: unknown;
  const calls = await mount(design, (path, init) => {
    if (path === '/v1/history') return json({ items: [finished ? receipt : active], nextBefore: null });
    if (path === detail) return finished ? readback : json(resumed);
    if (path === `${detail}/complete` && init?.method === 'POST') {
      submitted = JSON.parse(String(init.body));
      finished = true;
      return json(receipt);
    }
  }, openCommunity);

  const card = within(screen.getByTestId('a-today-card'));
  expect(card.getByText(snapshot.name)).toBeTruthy();
  expect(card.getByText('1 set logged')).toBeTruthy();
  expect(card.getByText('Resume workout')).toBeTruthy();
  expect(screen.queryByText(/Full-body strength|Morning Crew|Alex/)).toBeNull();
  expect(screen.getAllByTestId(/^(a-today-card|a-entry-community|a-today-week-progress)$/).map(node => node.props.testID))
    .toEqual(['a-today-card', 'a-entry-community', 'a-today-week-progress']);
  await tap('a-entry-community');
  expect(openCommunity).toHaveBeenCalledTimes(1);
  if (design.theme.id === 'dawn') expect(card.getByText('Next up · Squat')).toBeTruthy();
  if (design.theme.id === 'pace') expect(card.getByText('3 sets of 6–10 reps at 15 kg')).toBeTruthy();
  if (design.theme.id === 'grove') {
    await fireEvent.press(card.getByRole('button', { name: '1 set logged' }));
    expect(card.getByText(/^Set 1\s+7 reps at 17\.5 kg$/)).toBeTruthy();
    expect(card.queryByText(/^Set [23]\s/)).toBeNull();
  }

  await tap('a-today-primary');
  expect(calls()).toEqual([`GET ${detail}`]);
  expect(screen.getByTestId(`live-workout-${design.theme.id}`)).toBeTruthy();
  expect(screen.getByLabelText('Set 1, recorded')).toBeTruthy();
  expect(screen.getByLabelText('Set 2, current')).toBeTruthy();
  await tap('a-workout-finish');
  expect(screen.getByText(/You confirmed 1 of 3 planned sets/)).toBeTruthy();
  try {
    await tap('a-finish-confirm');
    expect(submitted).toEqual({ expectedRevision: resumed.revision });
    expect(calls()).toEqual([`GET ${detail}`, `POST ${detail}/complete`, `GET ${detail}`]);
    expect(screen.getByTestId('a-recap-title')).toHaveTextContent('Workout saved.');
    expect(screen.getByText(snapshot.name)).toBeTruthy();
    expect(screen.getByText('Partial workout')).toBeTruthy();
    expect(screen.getByLabelText('1 set confirmed · of 3 planned')).toBeTruthy();
    expect(screen.getByLabelText('9 reps')).toBeTruthy();
    expect(screen.getByLabelText('17 min')).toBeTruthy();
    await tap('a-recap-breakdown');
    if (design.theme.id === 'dawn') expect(screen.getByText(/Each colored ray is a confirmed set/)).toBeTruthy();
    if (design.theme.id === 'pace') expect(screen.getByText('Each bar is a set. A taller bar means more reps.')).toBeTruthy();
    if (design.theme.id === 'grove') expect(screen.getByText('View logged sets')).toBeTruthy();
    expect(screen.getByText('Squat')).toBeTruthy();
    expect(screen.getByText(/^Set 1\s+9 reps at 17\.5 kg$/)).toBeTruthy();
    expect(screen.queryByText(/^Set [23]\s/)).toBeNull();
  } finally {
    const second: PerformedSet = { ...draft, revision: 2, status: 'confirmed', reps: 6, weightKg: 19 };
    await act(async () => { release(json({ ...receipt, revision: 8, sets: [resumed.sets[0], second, voided] })); });
  }
  expect(await screen.findByLabelText('2 sets confirmed · of 3 planned')).toBeTruthy();
  expect(screen.getByLabelText('15 reps')).toBeTruthy();
  expect(screen.getByText(/^Set 2\s+6 reps at 19 kg$/)).toBeTruthy();
  expect(screen.queryByText(/^Set 3\s/)).toBeNull();
  expect(screen.queryByText('Resume workout')).toBeNull();
  await tap('a-recap-view');
  expect(await screen.findByTestId('a-session-title')).toHaveTextContent(snapshot.name);
  expect(within(screen.getByTestId('a-session-movement-squat')).getByText('2 sets logged')).toBeTruthy();
  expect(screen.queryByTestId('a-session-resume')).toBeNull();
});

test('an uncertain finish waits for a completed readback and never fills an empty workout with sample sets', async () => {
  const empty: LegacyWorkoutSessionWire = {
    ...active, revision: 1, planRevision: scheduled.revision, planSnapshot: scheduled, sets: [],
    occurrences: [{ ...active.occurrences[0], target: scheduled.items[0] }],
  };
  let current: LegacyWorkoutSessionWire | null = null;
  let submitted: unknown;
  const calls = await mount(pace, (path, init) => {
    if (path === '/v1/history') return json({ items: current ? [current] : [], nextBefore: null });
    if (path === sessions && init?.method === 'POST') {
      submitted = JSON.parse(String(init.body));
      current = empty;
      return json(empty, 201);
    }
    if (path === `${detail}/complete`) return json({ error: { code: 'unavailable', message: 'Lost response' } }, 503);
    if (path === detail) return json(current);
  });
  expect(screen.getByText(scheduled.name)).toBeTruthy();
  expect(screen.getByLabelText('32 min')).toBeTruthy();
  expect(screen.getByText('3 sets')).toBeTruthy();
  expect(screen.getByText('Start workout')).toBeTruthy();
  expect(screen.queryByTestId('a-entry-community')).toBeNull();
  await tap('a-today-primary');
  expect(submitted).toEqual({ planId: scheduled.id, expectedPlanRevision: scheduled.revision });
  await tap('a-workout-finish');
  await tap('a-finish-confirm');
  expect(screen.queryByTestId('screen-recap')).toBeNull();
  await tap('a-finish-check');
  expect(screen.queryByTestId('screen-recap')).toBeNull();
  current = { ...empty, status: 'completed', completedAt, revision: 2 };
  await tap('a-finish-check');
  expect(screen.getByTestId('a-recap-title')).toHaveTextContent('Workout finished.');
  expect(screen.getByLabelText('0 sets confirmed · of 3 planned')).toBeTruthy();
  expect(screen.getByLabelText('0 reps')).toBeTruthy();
  expect(screen.queryByText('Partial workout')).toBeNull();
  expect(screen.queryByTestId('a-recap-breakdown')).toBeNull();
  expect(calls()).toEqual([`POST ${sessions}`, `POST ${detail}/complete`, `GET ${detail}`, `GET ${detail}`, `GET ${detail}`]);
});

test('without LiveDesign the original Today, workout and finish summary remain available', async () => {
  let finished = false;
  await mount(null, path => {
    if (path === '/v1/history') return json({ items: [finished ? receipt : active], nextBefore: null });
    if (path === detail) return json(finished ? receipt : resumed);
    if (path === `${detail}/complete`) { finished = true; return json(receipt); }
  }, jest.fn());
  expect(screen.getByTestId('a-entry-community')).toHaveTextContent('Community');
  expect(screen.getByText('Resume workout')).toBeTruthy();
  expect(screen.queryByText('Next up · Squat')).toBeNull();
  await tap('a-today-primary');
  expect(screen.getByTestId('screen-workout')).toBeTruthy();
  expect(screen.queryByTestId(/^live-workout-/)).toBeNull();
  await tap('a-workout-finish');
  await tap('a-finish-confirm');
  expect(screen.getByTestId('a-recap-title')).toHaveTextContent('Workout saved.');
  expect(within(screen.getByTestId('a-recap-panel')).getByText('set confirmed · of 3 planned')).toBeTruthy();
  expect(screen.queryByTestId('a-recap-breakdown')).toBeNull();
  expect(screen.queryByText('Partial workout')).toBeNull();
});
