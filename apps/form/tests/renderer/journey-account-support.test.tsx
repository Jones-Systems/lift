import { expect, jest, test } from '@jest/globals';
import { act, renderHook } from '@testing-library/react-native';
import type { CuePreferences, Exercise, Schedule, ScheduleChangeInput } from '../../src/api/domain';
import { FormResources } from '../../src/api/resources';
import { ApiError } from '../../src/api/transport';
import type { HomeSlotContext } from '../../src/features/contract';
import { resolvePresentationPolicy } from '../../src/integration/presentationPolicy';
import { useAccountSupport } from '../../src/journeys/account/support';
import { guides } from '../../src/journeys/catalog';
import { shift } from '../../src/journeys/dates';

jest.mock('expo-crypto', () => ({
  ...jest.requireActual<typeof import('expo-crypto')>('expo-crypto'),
  randomUUID: () => require('node:crypto').randomUUID(),
}));

const exercise: Exercise = {
  id: 'goblet-squat', name: 'Account squat', loadLabel: 'Account load', retired: false, provenance: {},
  requiredConstraints: [{ id: 'fixed', text: 'Always shown', required: true }],
  cues: [{ id: 'first', text: 'First', required: false }, { id: 'second', text: 'Second', required: false }],
};
const cues: CuePreferences = {
  exerciseId: exercise.id, revision: 4,
  requiredConstraints: [...exercise.requiredConstraints, { id: 'extra', text: 'Also required', required: true }],
  availableCues: [...exercise.cues, { id: 'hidden', text: 'Hidden', required: false }],
  kept: ['first', 'second'], order: ['second', 'first'], rejected: ['hidden'], replacementRequested: ['second'],
};
const calendar: Schedule = {
  revision: 7, zone: 'America/New_York', today: '2027-03-13', derived: false, changes: [], days: [], template: [],
};
const skip = { kind: 'skip', fromDate: calendar.today } as const;
const saved = { ...skip, id: 'change-8', createdAt: '2027-03-13T10:00:00Z' };
const unknown = new ApiError(0, 'network_unavailable', 'No confirmation', true);

function fixture() {
  const resources = new FormResources();
  const readSchedule = jest.spyOn(resources, 'schedule').mockResolvedValue(calendar);
  const change = jest.spyOn(resources, 'changeSchedule').mockResolvedValue({ revision: 8, change: saved });
  const undo = jest.spyOn(resources, 'undoScheduleChange').mockResolvedValue({ revision: 9, removed: saved });
  const readExercises = jest.spyOn(resources, 'exercises').mockResolvedValue({ items: [exercise] });
  const readCues = jest.spyOn(resources, 'cues').mockResolvedValue(cues);
  const saveCues = jest.spyOn(resources, 'saveCues').mockImplementation(async (base, fields) =>
    ({ ...base, ...fields, revision: base.revision + 1 }));
  const openSettings = jest.fn<() => void>();
  let current = true;
  const ctx: HomeSlotContext = {
    resources, sessionGeneration: 'synthetic-session', isCurrentSession: () => current,
    appMode: 'advanced', exercises: [exercise], entitlements: null, plans: [], storedPlans: [], activePlan: null,
    account: {
      accountId: 'synthetic', appAccountToken: 'synthetic',
      profile: { revision: 1, name: 'Test', age: null, heightCm: null, weightKg: null, trainingBackground: null,
        injuryHistory: '', goals: [] },
      preferences: { revision: 1, appMode: 'advanced', mascot: 'none', animationStyle: 'short', loadUnit: 'kg',
        heightUnit: 'cm', coachVoice: 'calm', communication: 'concise', trainingDaysPerWeek: 3, sessionMinutes: 30,
        equipment: [], remindersEnabled: false },
      onboarding: { revision: 1, step: 'review', status: 'completed', answers: {}, preferences: {}, completedAt: null },
    },
    openAccount() {}, openPlans() {}, openPlan() {}, openCues() {}, openSettings, async reload() {},
    savedFirstPlanDestination: () => null,
  };
  return { ctx, readSchedule, change, undo, readExercises, readCues, saveCues, openSettings, expire() { current = false; } };
}

test('account settings remain authoritative and session display changes respect system Reduce Motion', async () => {
  const f = fixture();
  const { result, rerender } = await renderHook((ctx: HomeSlotContext) => useAccountSupport(ctx, []), { initialProps: f.ctx });
  await act(async () => { result.current.updatePrefs({ unit: 'lb', advanced: false, restSeconds: 80, speak: true }); });
  expect(f.openSettings).toHaveBeenCalledTimes(1);
  expect(result.current.prefs).toMatchObject({ unit: 'kg', advanced: true, restSeconds: 80, speak: true });
  const preferences = { ...f.ctx.account.preferences, appMode: 'basic' as const, loadUnit: 'lb' as const };
  await rerender({ ...f.ctx, account: { ...f.ctx.account, preferences }, appMode: 'basic',
    presentation: resolvePresentationPolicy(preferences, true) });
  await act(async () => { result.current.updatePrefs({ reducedMotion: false, largeText: true }); });
  expect(result.current.prefs).toMatchObject({ unit: 'lb', advanced: false, restSeconds: 80, largeText: true, reducedMotion: true });
  expect(f.openSettings).toHaveBeenCalledTimes(1);
  expect(f.readCues).not.toHaveBeenCalled();
});

test('active IDs share reads, exact guides keep account wording, and pin only reorders optional cues', async () => {
  const f = fixture();
  f.ctx.exercises.push({ ...exercise, id: 'other-squat', cues: [] });
  const { result, rerender } = await renderHook((ids: string[]) => useAccountSupport(f.ctx, ids),
    { initialProps: [exercise.id, exercise.id, 'unlisted'] });
  expect(result.current.recordingHold?.label).toBe('Reload exercises');
  await rerender([exercise.id]);
  expect(result.current.recordingHold).toBeUndefined();
  expect(f.readExercises).toHaveBeenCalledTimes(1);
  expect(f.readCues.mock.calls).toEqual([[exercise.id]]);
  expect(result.current.catalog).toHaveLength(2);
  expect(result.current.catalog[0]).toMatchObject({
    id: exercise.id, name: exercise.name, loadLabel: exercise.loadLabel, movement: exercise.id,
    steps: guides['goblet-squat'].steps, constraints: ['Always shown', 'Also required'], cues: ['Second', 'First'],
  });
  expect(result.current.catalog[1]).toMatchObject({ movement: null, steps: [], cues: [], constraints: ['Always shown'] });
  expect(result.current.primary[exercise.id]).toBe('Second');
  for (const invalid of ['Always shown', 'Also required', 'Hidden', 'first', ' First ']) {
    await act(async () => { result.current.pin(exercise.id, invalid); });
  }
  expect(f.saveCues).not.toHaveBeenCalled();
  await act(async () => { result.current.pin(exercise.id, 'First'); result.current.pin(exercise.id, 'Second'); });
  expect(f.saveCues.mock.calls).toEqual([[cues, {
    order: ['first', 'second'], kept: ['first', 'second'], rejected: ['hidden'], replacementRequested: ['second'],
  }]]);
  expect(result.current.primary[exercise.id]).toBe('First');
  expect(result.current.catalog[0].constraints).toEqual(['Always shown', 'Also required']);
});

test('malformed or ambiguous catalog rows cannot supply a load label or suppress required constraints', async () => {
  const f = fixture();
  f.ctx.exercises = [{ ...exercise, loadLabel: ' ' }];
  const malformed = { ...exercise, requiredConstraints: [{ ...exercise.requiredConstraints[0], text: '' }] };
  f.readExercises.mockResolvedValueOnce({ items: [malformed] })
    .mockResolvedValueOnce({ items: [exercise, { ...exercise, requiredConstraints: [] }] });
  const { result } = await renderHook(() => useAccountSupport(f.ctx, [exercise.id, exercise.id]));
  expect(result.current.catalog).toEqual([]);
  expect(result.current.recordingHold?.label).toBe('Reload exercises');
  await act(async () => { result.current.recordingHold!.retry!(); });
  expect(result.current.catalog).toEqual([]);
  expect(f.readCues).not.toHaveBeenCalled();
  await act(async () => { result.current.recordingHold!.retry!(); });
  expect(result.current.recordingHold).toBeUndefined();
  expect(result.current.catalog[0].constraints).toEqual(['Always shown', 'Also required']);
  expect(f.readCues.mock.calls).toEqual([[exercise.id]]);
});

test('a late catalog from an expired account cannot publish guides or request cue preferences', async () => {
  const f = fixture();
  f.ctx.exercises = [];
  let resolve!: (result: { items: Exercise[] }) => void;
  f.readExercises.mockReturnValueOnce(new Promise(done => { resolve = done; }));
  const { result } = await renderHook(() => useAccountSupport(f.ctx, [exercise.id]));
  f.expire();
  await act(async () => { resolve({ items: [exercise] }); });
  expect(result.current.catalog).toEqual([]);
  expect(result.current.recordingHold).toBeDefined();
  expect(f.readCues).not.toHaveBeenCalled();
});

test('a pin shares the pending read and cannot write after its account expires', async () => {
  const f = fixture();
  let finish!: (value: CuePreferences) => void;
  f.readCues.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
  const { result, rerender } = await renderHook((ids: string[]) => useAccountSupport(f.ctx, ids),
    { initialProps: [exercise.id] });
  await rerender([exercise.id, exercise.id]);
  await act(async () => { result.current.pin(exercise.id, 'First'); });
  expect(f.readCues).toHaveBeenCalledTimes(1);
  f.expire();
  await act(async () => {
    finish(cues);
    result.current.updatePrefs({ unit: 'lb' });
    result.current.schedule!.change(skip);
  });
  expect(f.saveCues).not.toHaveBeenCalled();
  expect(f.change).not.toHaveBeenCalled();
  expect(f.openSettings).not.toHaveBeenCalled();
  expect(result.current.primary[exercise.id]).toBe('');
});

test('mismatched preferences and an explicit empty cue selection never substitute a written step', async () => {
  const f = fixture();
  f.readCues.mockResolvedValueOnce({ ...cues, exerciseId: 'other' }).mockResolvedValueOnce({
    ...cues, kept: [], order: [], rejected: ['first', 'second', 'hidden'], replacementRequested: [],
  });
  const { result } = await renderHook(() => useAccountSupport(f.ctx, [exercise.id]));
  expect(result.current.catalog[0].constraints).toEqual(['Always shown']);
  expect(result.current.catalog[0].cues).toEqual([]);
  const retry = result.current.issue!.retry!;
  await act(async () => { retry(); retry(); });
  expect(result.current.issue).toBeUndefined();
  expect(result.current.catalog[0].constraints).toEqual(['Always shown', 'Also required']);
  expect(result.current.catalog[0].steps.length).toBeGreaterThan(0);
  expect(result.current.catalog[0].cues).toEqual([]);
  expect(result.current.primary[exercise.id]).toBe('');
  await act(async () => { retry(); result.current.pin(exercise.id, 'First'); });
  expect(f.readCues).toHaveBeenCalledTimes(2);
  expect(f.saveCues).not.toHaveBeenCalled();
});

test('unknown pin retains its revision and reloads a stale PATCH without overwriting a newer choice', async () => {
  const f = fixture();
  f.saveCues.mockRejectedValueOnce(unknown).mockRejectedValueOnce(new ApiError(409, 'stale_revision', 'Stale'));
  const { result } = await renderHook(() => useAccountSupport(f.ctx, [exercise.id]));
  await act(async () => { result.current.pin(exercise.id, 'First'); });
  const retry = result.current.issue!.retry!;
  expect(result.current.primary[exercise.id]).toBe('Second');
  f.readCues.mockResolvedValueOnce({ ...cues, revision: 6, order: ['second'], kept: ['second'], rejected: ['first', 'hidden'] });
  await act(async () => { result.current.pin(exercise.id, 'First'); retry(); retry(); });
  expect(f.saveCues).toHaveBeenCalledTimes(2);
  expect(f.saveCues.mock.calls[1]).toEqual(f.saveCues.mock.calls[0]);
  expect(result.current.catalog[0].cues).toEqual(['Second']);
  expect(result.current.issue?.message).toMatch(/latest/);
  await act(async () => { retry(); });
  expect(f.saveCues).toHaveBeenCalledTimes(2);
});

test('unknown schedule writes survive a rejected retry, then failed refresh retries only the read before undo', async () => {
  const f = fixture();
  f.change.mockRejectedValueOnce(unknown).mockRejectedValueOnce(new ApiError(422, 'rejected', 'Rejected'));
  f.readSchedule.mockResolvedValueOnce(calendar).mockRejectedValueOnce(new Error('Offline'))
    .mockResolvedValueOnce({ ...calendar, revision: 8, changes: [saved] }).mockResolvedValueOnce({ ...calendar, revision: 9 });
  const { result } = await renderHook(() => useAccountSupport(f.ctx, []));
  const [from, to, zone] = f.readSchedule.mock.calls[0];
  expect(to).toBe(shift(from, 61));
  expect(zone).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC');
  const input: ScheduleChangeInput = { ...skip };
  const change = result.current.schedule!.change;
  await act(async () => { change(input); input.fromDate = '2030-01-01'; change(input); });
  const retry = result.current.schedule!.problem!.retry!;
  await act(async () => { result.current.schedule!.change(input); retry(); retry(); });
  expect(f.change).toHaveBeenCalledTimes(2);
  await act(async () => { result.current.schedule!.problem!.retry!(); });
  const command = f.change.mock.calls[0];
  expect(command).toEqual([{ revision: 7, zone: calendar.zone }, skip, expect.any(String)]);
  expect(f.change.mock.calls).toEqual([command, command, command]);
  expect(result.current.schedule!.problem!.label).toBe('Refresh schedule');
  await act(async () => { retry(); result.current.schedule!.problem!.retry!(); });
  expect(f.change).toHaveBeenCalledTimes(3);
  expect(f.readSchedule.mock.calls[2][2]).toBe(calendar.zone);
  await act(async () => { result.current.schedule!.undo!(); });
  expect(f.undo.mock.calls[0]).toEqual([{ revision: 8, zone: calendar.zone }, saved.id, expect.any(String)]);
  expect(f.undo.mock.calls[0][2]).not.toBe(command[2]);
  expect(result.current.schedule!.value?.revision).toBe(9);
  expect(result.current.schedule!.undo).toBeUndefined();
});

test('an occupied day needs an explicit choice and a stale shift reloads the schedule before another edit', async () => {
  const f = fixture();
  const move = { kind: 'move', fromDate: calendar.today, toDate: '2027-03-14' } as const;
  const swap = { ...move, onConflict: 'swap' } as const;
  const moved = { ...swap, id: 'moved', createdAt: saved.createdAt };
  f.change.mockRejectedValueOnce(new ApiError(409, 'schedule_date_occupied', 'Occupied'))
    .mockResolvedValueOnce({ revision: 8, change: moved })
    .mockRejectedValueOnce(new ApiError(409, 'stale_revision', 'Stale'));
  f.readSchedule.mockResolvedValueOnce(calendar).mockResolvedValueOnce({ ...calendar, revision: 8, changes: [moved] })
    .mockResolvedValueOnce({ ...calendar, revision: 10, zone: 'Europe/London' });
  const { result } = await renderHook(() => useAccountSupport(f.ctx, []));
  await act(async () => { result.current.schedule!.change(move); });
  expect(result.current.schedule!.problem?.message).toMatch(/swap.*shift/);
  expect(f.change).toHaveBeenCalledTimes(1);
  await act(async () => { result.current.schedule!.change(swap); });
  expect(f.change.mock.calls[1][1]).toEqual(swap);
  expect(f.change.mock.calls[1][2]).not.toBe(f.change.mock.calls[0][2]);
  const shiftDays = { kind: 'shift', fromDate: calendar.today, days: 2 } as const;
  await act(async () => { result.current.schedule!.change(shiftDays); });
  expect(f.change.mock.calls[2]).toEqual([{ revision: 8, zone: calendar.zone }, shiftDays, expect.any(String)]);
  expect(f.change).toHaveBeenCalledTimes(3);
  expect(result.current.schedule!.problem?.message).toMatch(/latest/);
  expect(result.current.schedule!.value).toMatchObject({ revision: 10, zone: 'Europe/London' });
});
