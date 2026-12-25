import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import type { Account, AppMode, CuePreferences, Exercise, Plan, WorkoutSession } from '../../src/api/domain';
import { FormResources } from '../../src/api/resources';
import { createSourceTrainingResources } from '../../src/api/sourceTrainingResources';
import { ApiError, FormTransport } from '../../src/api/transport';
import { CuesScreen } from '../../src/features/cues/CuesScreen';
import { COPY } from '../../src/features/shared/copy';
import { FoundationProvider } from '../../src/features/shared/foundation';
import { TrainingSlot } from '../../src/features/training/TrainingSlot';

afterEach(async () => { await cleanup(); });

const TEXT = { chest: 'Chest tall', knees: 'Knees out', brace: 'Brace first' };
const prefs = (over: Partial<CuePreferences> = {}): CuePreferences => ({
  exerciseId: 'goblet-squat', revision: 1, requiredConstraints: [{ id: 'range', text: 'Comfortable range', required: true }],
  availableCues: Object.entries(TEXT).map(([id, text]) => ({ id, text, required: false })),
  kept: ['chest', 'knees', 'brace'], rejected: [], order: ['chest', 'knees', 'brace'], replacementRequested: [], primary: [], ...over,
});
async function mount(appMode: AppMode, initial: CuePreferences | (() => CuePreferences) = prefs(), save?: (base: CuePreferences, changes: Partial<CuePreferences>) => Promise<CuePreferences>) {
  const saveCues = jest.fn(save ?? (async (base: CuePreferences, changes: Partial<CuePreferences>) => ({ ...base, ...changes, revision: base.revision + 1 })));
  const onBack = jest.fn(), onSaveAttempted = jest.fn();
  await render(<CuesScreen resources={{ cues: async () => (typeof initial === 'function' ? initial() : initial), saveCues } as unknown as FormResources} exerciseId="goblet-squat"
    exerciseName="Goblet squat" backLabel="Workout" appMode={appMode} onBack={onBack} onUnauthenticated={jest.fn()} onSaveAttempted={onSaveAttempted} />);
  await screen.findByTestId('a-cue-1');
  return { saveCues, onBack, onSaveAttempted };
}
const star = (text: string) => screen.getByRole('button', { name: `Star “${text}”` });
const selected = (text: string) => star(text).props.accessibilityState?.selected === true;
const done = async () => { await fireEvent.press(screen.getByTestId('a-cues-done')); await act(async () => { await new Promise(r => setImmediate(r)); }); };

for (const mode of ['basic', 'advanced'] as const) {
  test(`${mode}: two cues can be starred, a third is refused, and the order of starring is saved`, async () => {
    const f = await mount(mode);
    await fireEvent.press(star(TEXT.knees));
    await fireEvent.press(star(TEXT.chest));
    expect([selected(TEXT.chest), selected(TEXT.knees), selected(TEXT.brace)]).toEqual([true, true, false]);
    await fireEvent.press(star(TEXT.brace));
    expect(selected(TEXT.brace)).toBe(false);
    expect(screen.getByText(COPY.starLimit)).toBeTruthy();
    await fireEvent.press(star(TEXT.knees));
    expect(screen.queryByText(COPY.starLimit)).toBeNull();
    await fireEvent.press(star(TEXT.brace));
    await done();
    expect(f.saveCues.mock.calls[0]![1].primary).toEqual(['chest', 'brace']);
    expect(f.onSaveAttempted).toHaveBeenCalledTimes(1);
    expect(f.onBack).toHaveBeenCalledTimes(1);
  });
}

test('hiding a starred cue drops its star, and restoring it does not bring the star back', async () => {
  const f = await mount('advanced', prefs({ primary: ['chest'] }));
  await fireEvent(screen.getByTestId('a-cue-1'), 'accessibilityAction', { nativeEvent: { actionName: 'remove' } });
  await fireEvent.press(screen.getByLabelText('Restore “Chest tall”'));
  expect(selected(TEXT.chest)).toBe(false);
  await done();
  expect(f.saveCues.mock.calls[0]![1].primary).toEqual([]);
});

test('after a conflict the screen shows the saved cues, and the next Done keeps a star set on another device', async () => {
  let server = prefs();
  const f = await mount('advanced', () => server, async (base, changes) => {
    if (base.revision !== server.revision) throw new ApiError(409, 'stale_revision', 'Changed elsewhere');
    return (server = { ...server, ...changes, revision: server.revision + 1 });
  });
  server = prefs({ revision: 2, primary: ['brace'] });
  await fireEvent(screen.getByTestId('a-cue-1'), 'accessibilityAction', { nativeEvent: { actionName: 'moveDown' } });
  await done();
  expect(screen.getByText(COPY.stale)).toBeTruthy();
  expect(selected(TEXT.brace)).toBe(true);
  await fireEvent(screen.getByTestId('a-cue-1'), 'accessibilityAction', { nativeEvent: { actionName: 'moveDown' } });
  await done();
  expect(server).toMatchObject({ revision: 3, order: ['knees', 'chest', 'brace'], primary: ['brace'] });
  expect(f.onBack).toHaveBeenCalledTimes(1);
});

test('a save that did not touch the stars does not send them', async () => {
  const f = await mount('advanced', prefs({ primary: ['brace'] }));
  await fireEvent(screen.getByTestId('a-cue-1'), 'accessibilityAction', { nativeEvent: { actionName: 'moveDown' } });
  await done();
  expect(f.saveCues.mock.calls[0]![1]).not.toHaveProperty('primary');
});

test('a required cue has no star', async () => {
  await mount('advanced');
  expect(screen.getByText('Comfortable range')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Star “Comfortable range”' })).toBeNull();
});

test('an API that does not report stars disables them with a reason and is never sent the field', async () => {
  const f = await mount('advanced', prefs({ primary: undefined }));
  expect(star(TEXT.chest).props.accessibilityState).toMatchObject({ disabled: true, selected: false });
  expect(screen.getByText(COPY.starUnavailable)).toBeTruthy();
  await fireEvent(screen.getByTestId('a-cue-1'), 'accessibilityAction', { nativeEvent: { actionName: 'moveDown' } });
  await done();
  expect(f.saveCues.mock.calls[0]![1]).not.toHaveProperty('primary');
});

test('a save that could not be confirmed still tells the workout to read its cues again', async () => {
  const f = await mount('basic', prefs(), async () => { throw new ApiError(0, 'network_unavailable', 'Lost', true); });
  await fireEvent.press(star(TEXT.chest));
  await done();
  expect(f.onBack).not.toHaveBeenCalled();
  expect(f.onSaveAttempted).toHaveBeenCalledTimes(1);
  expect(selected(TEXT.chest)).toBe(true);
});

const at = '2026-01-02T12:00:00.000Z';
const exercises: Exercise[] = [{ id: 'goblet-squat', name: 'Goblet squat', loadLabel: 'kg', retired: false, provenance: {}, requiredConstraints: [], cues: [] }];
const plan: Plan = { id: 'plan', revision: 1, name: 'Morning session', minutes: 35, archived: false, createdAt: at, updatedAt: at,
  items: [{ id: 'item', exerciseId: 'goblet-squat', setTarget: 3, repMin: 6, repMax: 8, targetKg: 10 }] };
const account = (appMode: AppMode): Account => ({
  accountId: 'account', appAccountToken: 'synthetic-token',
  onboarding: { revision: 1, status: 'completed', completedAt: at, step: 'review', answers: {}, preferences: {} },
  profile: { revision: 1, name: 'Sam', age: null, heightCm: null, weightKg: null, trainingBackground: null, goals: ['stronger'], injuryHistory: '' },
  preferences: { revision: 1, appMode, mascot: 'none', animationStyle: 'short', loadUnit: 'kg', heightUnit: 'cm',
    coachVoice: 'calm', communication: 'concise', trainingDaysPerWeek: 3, sessionMinutes: 30, equipment: ['dumbbells'], remindersEnabled: false },
});
/** Opens the workout in progress on the real training screens; `served` is what the API says about cues now. */
async function openWorkout(appMode: AppMode, served: { primary?: string[] }) {
  const workout: WorkoutSession = { id: 'session', revision: 1, planId: plan.id, planRevision: 1, status: 'active', planSnapshot: plan, sets: [], startedAt: at, completedAt: null,
    occurrences: [{ id: 'occurrence', itemId: 'item', exerciseId: 'goblet-squat', position: 0, target: plan.items[0]! }] };
  const answers: Partial<Record<string, () => unknown>> = {
    '/v1/history': () => ({ items: [workout], nextBefore: null }), '/v1/workout-sessions/session': () => workout,
    '/v1/exercises/goblet-squat/cue-preferences': () => prefs({ primary: served.primary, requiredConstraints: [] }),
    '/v1/stats': () => ({ completedSessions: 0, confirmedSets: 0, repetitions: 0, volumeKg: 0, byExercise: [], units: { load: 'kg', volume: 'kg-repetitions' }, includesActiveConfirmedSets: true }),
  };
  const api = new FormTransport('https://form.renderer.invalid', { async load() { return null; }, async save() {}, async clear() {} }, (async (url: unknown) => {
    const answer = answers[new URL(String(url)).pathname], text = JSON.stringify(answer?.() ?? { error: { code: 'not_found', message: '' } });
    return Object.assign(new Response(text, { status: answer ? 200 : 404 }), { json: async () => JSON.parse(text) });
  }) as typeof fetch);
  const resources = new FormResources(api); resources.sourceTraining = async () => createSourceTrainingResources(api.request.bind(api), () => {});
  const element = (cueEdits: number) => <TrainingSlot account={account(appMode)} resources={resources} appMode={appMode} sessionGeneration="first"
    isCurrentSession={() => true} plans={[plan]} storedPlans={[plan]} activePlan={plan} exercises={exercises} entitlements={null} openAccount={() => {}} openPlans={() => {}}
    openPlan={() => {}} openCues={() => {}} cueEdits={cueEdits} openSettings={() => {}} savedFirstPlanDestination={() => null} reload={async () => {}} />;
  const view = await render(element(0), { wrapper: ({ children }: React.PropsWithChildren) => <FoundationProvider reduceMotion>{children}</FoundationProvider> });
  await fireEvent.press(await screen.findByRole('button', { name: 'Resume workout' }));
  await screen.findByText('Chest tall');
  return { edited: () => view.rerender(element(1)) };
}
for (const appMode of ['basic', 'advanced'] as const) {
  test(`${appMode}: the workout shows starred cues first, and reads them again after an edit`, async () => {
    const served = { primary: [] as string[] }, view = await openWorkout(appMode, served);
    expect(screen.getByTestId('a-workout-cue')).toHaveTextContent('Chest tall');
    expect(screen.getByTestId('a-workout-choose-cue')).toBeTruthy();
    served.primary = ['brace', 'chest'];
    await view.edited();
    expect(await screen.findByTestId('a-workout-cue-second')).toHaveTextContent('Chest tall');
    expect(screen.getByTestId('a-workout-cue')).toHaveTextContent('Brace first');
    expect(screen.queryByTestId('a-workout-choose-cue')).toBeNull();
    expect(!!screen.queryByText('Knees out')).toBe(appMode === 'advanced');
  });
}

test('an API without stars shows the first kept cue in the workout and does not ask for a choice', async () => {
  await openWorkout('basic', {});
  expect(screen.getByTestId('a-workout-cue')).toHaveTextContent('Chest tall');
  expect(screen.queryByTestId('a-workout-choose-cue')).toBeNull();
});
