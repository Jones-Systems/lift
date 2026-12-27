import { afterEach, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react-native';
import { ApiError } from '../../../src/api/client';
import type { Exercise, Stats, WorkoutSession } from '../../../src/api/domain';
import { createMovementAssessmentStore, decodeMovementCapabilities, type MovementAssessmentList, type MovementAssessmentRecord } from '../../../src/api/movementAssessments';
import type { FormResources } from '../../../src/api/resources';
import { MC } from '../../../src/features/movement/copy';
import { MovementCapabilitiesSection } from '../../../src/features/movement/MovementCapabilitiesSection';
import { reviewFromInput } from '../../../src/features/movement/review';
import { ready } from '../../../src/features/training/model';
import { SessionDetailScreen, StatsScreen } from '../../../src/features/training/screens';
import type { useWorkout } from '../../../src/features/training/useWorkout';
import { WorkoutScreen } from '../../../src/features/training/WorkoutScreen';
import { toLiftSetInput } from '../../../src/native/movementVision';
import { CLIP, clipResult, deferred, emptyCapabilities, fakeNative, fakeStore, legacyInput, ports, record } from './harness';

jest.mock('expo-crypto', () => ({
  ...jest.requireActual<typeof import('expo-crypto')>('expo-crypto'),
  randomUUID: () => require('node:crypto').randomUUID(),
}));

afterEach(async () => { await cleanup(); });

const press = (id: string) => fireEvent.press(screen.getByTestId(id));
const at = '2026-12-15T09:00:00.000Z';
const exercises: Record<string, Exercise> = {
  'ex-squat': { id: 'ex-squat', name: 'Back Squat', loadLabel: 'Barbell', retired: false, provenance: {}, requiredConstraints: [], cues: [] },
};
const frontSquat = { 'ex-squat': { ...exercises['ex-squat']!, name: 'Front squat' } };
const set = (id: string, setNumber: number) => ({ id, occurrenceId: 'occ-1', setNumber, reps: 5, weightKg: 100, status: 'confirmed' as const,
  createdAt: at, updatedAt: at, revision: setNumber + 1 });
function session(status: 'active' | 'completed'): WorkoutSession {
  const item = { id: 'item-1', exerciseId: 'ex-squat', setTarget: 4, repMin: 5, repMax: 5, targetKg: 100 };
  return { id: 'session-1', revision: 3, planId: 'plan-1', planRevision: 1, status, planSnapshot: { name: 'Leg day', minutes: 45, items: [item] },
    occurrences: [{ id: 'occ-1', itemId: 'item-1', exerciseId: 'ex-squat', position: 0, target: item }],
    sets: [set('set-1', 1), set('set-2', 2)], startedAt: at, completedAt: status === 'completed' ? '2026-12-15T10:00:00.000Z' : null };
}
function workout(value: WorkoutSession): ReturnType<typeof useWorkout> {
  const noop = () => undefined;
  return { session: value, commands: [], complete: null, notice: null, refresh: { pending: false, error: null },
    logSet: noop, editSet: noop, voidSet: noop, retryCommand: noop, reconcile: async () => undefined, finish: async () => undefined,
    resetFinish: noop, dismissNotice: noop } as unknown as ReturnType<typeof useWorkout>;
}
const resources = { cues: async () => { throw new Error('no cues in this suite'); }, voidSet: async () => undefined } as unknown as FormResources;

/** A v1 check stored before feedback was withheld. */
function savedFor(id: string, setId: string, createdAt = '2026-12-15T09:30:00.000Z') {
  return record(id, legacyInput('squat', { workoutSessionId: 'session-1', exerciseOccurrenceId: 'occ-1', setId }), createdAt);
}

test('Workout: Check form binds the session, movement and last set; saved checks show a badge that opens and deletes', async () => {
  const existing = savedFor('a-1', 'set-1');
  const { store } = fakeStore([existing]);
  const fake = fakeNative();
  await render(<WorkoutScreen resources={resources} appMode="basic" workout={workout(session('active'))} exercises={frontSquat} loadUnit="kg"
    stats={null} onLeave={() => {}} onOpenCues={() => {}} movement={ports({ fake, assessments: store })} />);
  await act(async () => {});
  expect(store.listMovementAssessments).toHaveBeenCalledWith({ workoutSessionId: 'session-1', limit: 200 }, 'afterMerge');
  const badge = screen.getByTestId('a-form-check-badge-a-1');
  expect(within(badge).getByText('Set 1 · Saved check')).toBeTruthy();

  // A new check: the mapped lift is preselected and the save is bound to the last confirmed set.
  await press('a-form-check-start');
  expect(screen.getByTestId('movement-exercise-squat').props.accessibilityState).toMatchObject({ checked: true });
  await press('movement-choose-video');
  await press('movement-analyze');
  await act(async () => { fake.analysis.pending!.resolve(clipResult(CLIP, 'squat', true)); });
  const formCheck = within(screen.getByTestId('movement-flow'));
  expect(formCheck.getByRole('header', { name: 'Front squat' })).toBeTruthy();
  expect(formCheck.getAllByText('Front squat')).toHaveLength(1);
  await press('movement-save');
  expect(store.saveMovementAssessment.mock.calls[0]![0]).toMatchObject({
    schemaVersion: 2, kind: 'unscored', exerciseKind: 'squat', confirmedRepCount: null, workoutSessionId: 'session-1', exerciseOccurrenceId: 'occ-1', setId: 'set-2', setRevision: 3,
  });
  expect(store.saveMovementAssessment.mock.calls[0]![0]).not.toHaveProperty('exerciseLabel');
  await press('movement-close');
  expect(screen.getByTestId('a-form-check-badge-saved-1')).toBeTruthy();

  // Open the earlier check and delete it.
  await press('a-form-check-badge-a-1');
  expect(screen.getByTestId('movement-saved-review')).toBeTruthy();
  expect(within(screen.getByTestId('movement-saved-review')).getByRole('header', { name: 'Front squat' })).toBeTruthy();
  expect(screen.queryByText('Selected lift')).toBeNull();
  expect(screen.queryByTestId('movement-save')).toBeNull();
  await press('movement-delete');
  expect(screen.getByText(MC.deleteConfirm)).toBeTruthy();
  await press('movement-delete-confirm-action');
  expect(store.deleteMovementAssessment).toHaveBeenCalledWith('a-1', expect.any(String), existing);
  expect(screen.queryByTestId('movement-saved-review')).toBeNull();
  expect(screen.queryByTestId('a-form-check-badge-a-1')).toBeNull();
});

/** A finished review of a new check, opened from the Workout screen, ready to save. */
async function reviewNewCheck(lift: 'squat' | 'deadlift' = 'squat', { store } = fakeStore()) {
  const fake = fakeNative();
  await render(<WorkoutScreen resources={resources} appMode="basic" workout={workout(session('active'))} exercises={exercises} loadUnit="kg"
    stats={null} onLeave={() => {}} onOpenCues={() => {}} movement={ports({ fake, assessments: store })} />);
  await act(async () => {});
  await press('a-form-check-start');
  if (lift !== 'squat') await press(`movement-exercise-${lift}`);
  await press('movement-choose-video');
  await press('movement-analyze');
  await act(async () => { fake.analysis.pending!.resolve(clipResult(CLIP, lift, true)); });
  return store;
}

test('Workout: a save receipt reusing a newer ID cannot offer Delete in the review or a badge', async () => {
  const checks = fakeStore();
  checks.store.listMovementAssessments.mockResolvedValueOnce({ items: [], newer: [{ id: 'saved-1', setId: 'set-1' }] });
  const store = await reviewNewCheck('squat', checks);
  await press('movement-save');
  expect(store.saveMovementAssessment).toHaveBeenCalledTimes(1);
  expect(screen.queryByTestId('movement-delete')).toBeNull();
  expect(within(screen.getByTestId('movement-review')).getByText(/conflicting form checks/i)).toBeTruthy();
  await press('movement-close');
  expect(screen.queryByTestId('a-form-check-badge-saved-1')).toBeNull();
  expect(screen.getByText(/conflicting form checks/i)).toBeTruthy();
  expect(store.deleteMovementAssessment).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByText(MC.tryAgain));
  await act(async () => {});
  expect(screen.getByTestId('a-form-check-badge-saved-1')).toBeTruthy();
  expect(screen.queryByText(/conflicting form checks/i)).toBeNull();
});

test('Workout: deleting a check straight after saving it stops saying Saved, drops its badge and can be saved again', async () => {
  const store = await reviewNewCheck();
  await press('movement-save');
  expect(screen.getByTestId('movement-saved')).toBeTruthy();
  await press('movement-delete');
  await press('movement-delete-confirm-action');
  expect(store.deleteMovementAssessment).toHaveBeenCalledWith('saved-1', expect.any(String), expect.objectContaining({ id: 'saved-1', setId: 'set-2' }));
  expect(screen.queryByTestId('movement-saved')).toBeNull();
  expect(screen.queryByTestId('movement-delete')).toBeNull();
  expect(screen.getByText(MC.deleted)).toBeTruthy();

  // The review is still open, so it can be saved again as a new check with a new command key.
  await press('movement-save');
  expect(store.saveMovementAssessment).toHaveBeenCalledTimes(2);
  const [first, second] = store.saveMovementAssessment.mock.calls;
  expect(second![1]).not.toBe(first![1]);
  expect(screen.queryByText(MC.deleted)).toBeNull();
  await press('movement-delete');
  await press('movement-delete-confirm-action');
  await press('movement-close');
  expect(screen.queryByTestId('a-form-check-badge-saved-1')).toBeNull();
  expect(screen.queryByTestId('a-form-check-badge-saved-2')).toBeNull();
});

test('Workout: a list of saved checks that was already loading never takes away the badge of a check just saved', async () => {
  const kept = savedFor('a-1', 'set-1');
  const { store, items } = fakeStore([kept]);
  const fake = fakeNative();
  // The first answer is what the server knew when the screen opened, and arrives only after the new check is saved.
  const slow = deferred<MovementAssessmentList>();
  store.listMovementAssessments.mockImplementationOnce(() => slow.promise);
  await render(<WorkoutScreen resources={resources} appMode="basic" workout={workout(session('active'))} exercises={exercises} loadUnit="kg"
    stats={null} onLeave={() => {}} onOpenCues={() => {}} movement={ports({ fake, assessments: store })} />);
  await press('a-form-check-start');
  await press('movement-choose-video');
  await press('movement-analyze');
  await act(async () => { fake.analysis.pending!.resolve(clipResult(CLIP, 'squat', true)); });
  const before = [...items];
  await press('movement-save');
  await press('movement-close');
  expect(screen.getByTestId('a-form-check-badge-saved-1')).toBeTruthy();
  await act(async () => { slow.resolve({ items: before }); });
  expect(screen.getByTestId('a-form-check-badge-saved-1')).toBeTruthy();
  expect(screen.getByTestId('a-form-check-badge-a-1')).toBeTruthy();
});

test('Workout: a list of saved checks that was already loading never brings back the badge of a check just deleted', async () => {
  const { store, items } = fakeStore();
  const fake = fakeNative();
  const slow = deferred<MovementAssessmentList>();
  store.listMovementAssessments.mockImplementationOnce(async () => { throw new Error('offline'); }).mockImplementationOnce(() => slow.promise);
  await render(<WorkoutScreen resources={resources} appMode="basic" workout={workout(session('active'))} exercises={exercises} loadUnit="kg"
    stats={null} onLeave={() => {}} onOpenCues={() => {}} movement={ports({ fake, assessments: store })} />);
  await act(async () => {});
  await press('a-form-check-start');
  await press('movement-choose-video');
  await press('movement-analyze');
  await act(async () => { fake.analysis.pending!.resolve(clipResult(CLIP, 'squat', true)); });
  await press('movement-save');
  await press('movement-close');
  // Trying the failed list again is slow, and its answer still holds the check deleted meanwhile.
  await fireEvent.press(screen.getByText(MC.tryAgain));
  const before = [...items];
  await press('a-form-check-badge-saved-1');
  await press('movement-delete');
  await press('movement-delete-confirm-action');
  expect(screen.queryByTestId('a-form-check-badge-saved-1')).toBeNull();
  await act(async () => { slow.resolve({ items: before }); });
  expect(screen.queryByTestId('a-form-check-badge-saved-1')).toBeNull();
});

test('Workout: checking a different lift from the one being logged is never saved against that lift\'s set', async () => {
  const store = await reviewNewCheck('deadlift');
  await press('movement-save');
  const saved = store.saveMovementAssessment.mock.calls[0]![0];
  expect(saved).toMatchObject({ exerciseKind: 'deadlift', workoutSessionId: 'session-1' });
  expect(saved.setId).toBeUndefined();
  expect(saved.setRevision).toBeUndefined();
  expect(saved.exerciseOccurrenceId).toBeUndefined();
  await press('movement-close');
  // The squat shows no badge scored on a deadlift.
  expect(screen.queryByTestId('a-form-check-badge-saved-1')).toBeNull();
});

test('Workout: a check newer than the app is one line under its own movement, next to the badges of the others', async () => {
  const { store } = fakeStore([savedFor('a-1', 'set-1')]);
  const all = store.listMovementAssessments.getMockImplementation()!;
  let about: object = { exerciseOccurrenceId: 'occ-1', setId: 'set-2' };
  store.listMovementAssessments.mockImplementation(async filters => ({ ...await all(filters), newer: [{ id: 'later', ...about }] }));
  const open = async () => { await render(<WorkoutScreen resources={resources} appMode="basic" workout={workout(session('active'))} exercises={exercises} loadUnit="kg"
    stats={null} onLeave={() => {}} onOpenCues={() => {}} movement={ports({ assessments: store })} />); await act(async () => {}); };
  await open();
  expect(screen.getByTestId('a-form-check-newer')).toHaveTextContent('Update the app to see this');
  expect(screen.getByTestId('a-form-check-badge-a-1')).toBeTruthy();
  expect(screen.queryByTestId('a-form-check-error')).toBeNull();
  await cleanup();
  about = { exerciseOccurrenceId: 'occ-2' };
  await open();
  expect(screen.queryByTestId('a-form-check-newer')).toBeNull();
});

test.each(['active', 'completed'] as const)('a newer check linked only to the %s workout gets one session notice', async status => {
  const { store } = fakeStore([]);
  store.listMovementAssessments.mockImplementation(async () => ({ items: [], newer: [{ id: 'later' }] }));
  const movement = ports({ assessments: store });
  const value = session(status);
  value.occurrences.push({ ...value.occurrences[0]!, id: 'occ-2', position: 1 });
  if (status === 'active') await render(<WorkoutScreen resources={resources} appMode="basic" workout={workout(value)} exercises={exercises}
    loadUnit="kg" stats={null} onLeave={() => {}} onOpenCues={() => {}} movement={movement} />);
  else await render(<SessionDetailScreen appMode="advanced" session={ready(value)} exercises={exercises} loadUnit="kg" backLabel="Progress"
    onBack={() => {}} onResume={() => {}} onRetry={() => {}} movement={movement} />);
  await act(async () => {});
  expect(screen.getAllByText('Update the app to see this form check.')).toHaveLength(1);
  expect(screen.queryByTestId('a-form-check-newer')).toBeNull();
});

test('Workout without Form Check seams shows no entry and makes no request', async () => {
  await render(<WorkoutScreen resources={resources} appMode="basic" workout={workout(session('active'))} exercises={exercises} loadUnit="kg"
    stats={null} onLeave={() => {}} onOpenCues={() => {}} />);
  expect(screen.queryByTestId('a-form-check')).toBeNull();
  expect(screen.queryByText(MC.entry)).toBeNull();
});

test('Session Detail: completed sessions offer Check form per movement with saved-check badges', async () => {
  const { store } = fakeStore([savedFor('a-1', 'set-2')]);
  await render(<SessionDetailScreen appMode="advanced" session={ready(session('completed'))} exercises={exercises} loadUnit="kg" backLabel="Progress"
    onBack={() => {}} onResume={() => {}} onRetry={() => {}} movement={ports({ fake: null, assessments: store })} />);
  await act(async () => {});
  expect(screen.getByTestId('a-session-form-check-occ-1-start')).toBeTruthy();
  expect(within(screen.getByTestId('a-session-form-check-occ-1-badge-a-1')).getByText('Set 2 · Saved check')).toBeTruthy();
  await press('a-session-form-check-occ-1-badge-a-1');
  expect(screen.getByTestId('movement-review-title').props.children).toBe('Back Squat');
  await press('movement-close');
  await press('a-session-form-check-occ-1-start');
  expect(screen.getByTestId('movement-flow')).toBeTruthy();
});

const stats: Stats = { completedSessions: 3, confirmedSets: 24, repetitions: 120, volumeKg: 12000, byExercise: [],
  units: { load: 'kg', volume: 'kg-repetitions' }, includesActiveConfirmedSets: false };
const history = ready({ items: [] as WorkoutSession[], nextBefore: null });
const trend = (latest: number | null, baseline: number | null, delta: number | null, status = 'trend', assessment: string | null = 'improving') =>
  ({ status, sampleCount: 3, latest, baseline, deltaFromBaseline: delta, recentDelta: delta,
    direction: delta === null ? null : delta > 0 ? 'up' : delta < 0 ? 'down' : 'flat', assessment });
const cohort = (fingerprint: string, isCurrent: boolean, latestId: string) => ({
  protocolFingerprint: fingerprint, isCurrent, cameraView: 'side', trackerMode: 'pose_only', plateCalibrated: false, plateDiameterMm: null, fps: 30,
  assessmentCount: isCurrent ? 3 : 1, captureModes: { post_clip: isCurrent ? 3 : 1, live: 0 },
  firstAt: '2026-12-01T09:00:00.000Z', lastAt: '2026-12-15T09:30:00.000Z', latestAssessmentId: latestId,
  metrics: { overallScore: trend(82, 78, 4), depthConsistency: trend(90, 88, 2), tempoControl: trend(70, 74, -4, 'trend', 'declining'),
    barPathEfficiency: trend(76, 76, 0, 'trend', 'steady'), avgEccentricSec: trend(2.1, 2, 0.1, 'trend', 'unrated'),
    maxHorizontalDriftPct: trend(8, 10, -2, 'trend', 'improving') },
  velocity: { status: 'uncalibrated', sampleCount: 0 },
  faults: isCurrent
    ? { counts: { recurring: 1, resolved: 1, new: 0 },
      recurring: [{ code: 'eccentric_tempo', title: 'Lowering', severity: 'medium', occurrences: 3, lastSeenAt: '2026-12-15T09:30:00.000Z' }],
      resolved: [{ code: 'depth', title: 'Depth', severity: 'high', occurrences: 1, lastSeenAt: '2026-12-01T09:00:00.000Z' }], new: [] }
    : { counts: { recurring: 0, resolved: 0, new: 0 }, recurring: [], resolved: [], new: [] },
});
const capabilities = decodeMovementCapabilities({
  schema: 'form.movement-capabilities/v1', generatedAt: '2026-12-15T12:00:00.000Z', window: { assessmentCount: 4, limit: 200, truncated: false },
  exercises: [{ exerciseKind: 'squat', assessmentCount: 4, latestAt: '2026-12-15T09:30:00.000Z',
    comparability: { status: 'protocol_changed', currentProtocolFingerprint: 'v1.2.squat.side.tracker.reference.2-3.p0', comparableAssessmentCount: 3,
      excludedAssessmentCount: 1 },
    cohorts: [cohort('v1.2.squat.side.tracker.reference.2-3.p0', true, 'a-1'), cohort('v1.1.squat.side.tracker.reference.2-3.p0', false, 'a-0')] }],
});

const historyResponse = {
  schema: 'form.movement-history/v2', unscoredSave: true, window: capabilities.window,
  exercises: capabilities.exercises.map(({ exerciseKind, latestAt, assessmentCount }) => ({
    exerciseKind, latestAt, assessmentCount, protocolChanged: true,
  })),
};

test.each(['Progress', 'Workout'])('%s cannot delete a different check using a reused save ID', async surface => {
  const fake = fakeNative(), progress = surface === 'Progress';
  const prior = { ...savedFor('b', 'set-1'), workoutSessionId: progress ? 'session-1' : 'session-2' };
  const refresh = deferred<unknown>(), deleted: string[] = [];
  let reads = 0, saves = 0;
  const store = createMovementAssessmentStore(async (path, method, body, key) => {
    if (path.includes('/capabilities')) return historyResponse;
    if (method === 'DELETE') { deleted.push(path); return { id: 'b', deleted: true }; }
    if (method === 'POST') {
      saves++;
      return { saveKey: key, record: { ...body as object, id: 'b', accountId: prior.accountId, createdAt: at } };
    }
    if (path.includes('workoutSessionId=session-1')) return { items: [] };
    if (++reads === 1) return { items: [progress ? { ...prior, schemaVersion: 3 } : prior] };
    return refresh.promise;
  }, () => true, prior.accountId);
  const movement = ports({ fake, assessments: store });
  await render(<MovementCapabilitiesSection ports={movement} />);
  await act(async () => {});
  if (progress) {
    expect(screen.getByTestId('movement-capabilities-newer')).toBeTruthy();
    await press('movement-capabilities-start');
    await press('movement-exercise-squat');
  } else {
    expect(screen.getByTestId('movement-recent-b')).toBeTruthy();
    await cleanup();
    await render(<WorkoutScreen resources={resources} appMode="basic" workout={workout(session('active'))} exercises={exercises} loadUnit="kg"
      stats={null} onLeave={() => {}} onOpenCues={() => {}} movement={movement} />);
    await act(async () => {});
    await press('a-form-check-start');
  }
  await press('movement-choose-video');
  await press('movement-analyze');
  await act(async () => { fake.analysis.pending!.resolve(clipResult(CLIP, 'squat', true)); });
  await press('movement-save');
  expect(saves).toBe(1);
  if (progress) {
    expect(reads).toBe(2);
    expect(screen.queryByTestId('movement-delete')).toBeNull();
    await act(async () => { refresh.resolve({ items: [prior] }); });
  }
  if (screen.queryByTestId('movement-delete')) {
    await press('movement-delete');
    await press('movement-delete-confirm-action');
  }
  expect(deleted).toEqual([]);
  expect(screen.queryByTestId('movement-saved')).toBeNull();
  expect(screen.queryByTestId('movement-delete')).toBeNull();
  expect(within(screen.getByTestId('movement-review')).getByText(MC.checkConflict)).toBeTruthy();
  await press('movement-close');
  if (progress) {
    await press('movement-recent-b');
    expect(screen.getByTestId('movement-delete')).toBeTruthy();
  } else expect(screen.queryByTestId('a-form-check-badge-b')).toBeNull();
});

test('Progress rejects a previously known v2 check even when its receipt names the current save', async () => {
  const fake = fakeNative(), clip = clipResult(CLIP, 'squat', true);
  const input = reviewFromInput(toLiftSetInput(clip as never, null), { captureMode: 'post_clip' }).saveInput!;
  const prior = record('b', input);
  const deleted: string[] = [];
  const posts: { path: string; body: unknown; key?: string }[] = [];
  const store = createMovementAssessmentStore(async (path, method, body, key) => {
    if (path.includes('/capabilities')) return historyResponse;
    if (method === 'DELETE') { deleted.push(path); return { id: 'b', deleted: true }; }
    if (method === 'POST') {
      posts.push({ path, body, key });
      if (posts.length === 1) throw new ApiError(502, 'unconfirmed', 'Lost response', true);
      return { saveKey: key, record: prior };
    }
    return { items: [prior] };
  }, () => true, prior.accountId);
  await render(<MovementCapabilitiesSection ports={ports({ fake, assessments: store })} />);
  await act(async () => {});
  expect(screen.getByTestId('movement-recent-b')).toBeTruthy();
  await press('movement-capabilities-start');
  await press('movement-exercise-squat');
  await press('movement-choose-video');
  await press('movement-analyze');
  await act(async () => { fake.analysis.pending!.resolve(clip); });
  await press('movement-save');
  expect(screen.getByTestId('movement-save-unknown')).toBeTruthy();
  await press('movement-save');
  expect(posts).toHaveLength(2);
  expect(posts[0]).toMatchObject({ body: input, key: expect.any(String) });
  expect(posts[0]).toEqual(posts[1]);
  if (screen.queryByTestId('movement-delete')) {
    await press('movement-delete');
    await press('movement-delete-confirm-action');
  }
  expect(deleted).toEqual([]);
  expect(screen.queryByTestId('movement-saved')).toBeNull();
  expect(screen.queryByTestId('movement-delete')).toBeNull();
  expect(within(screen.getByTestId('movement-review')).getByText(MC.checkConflict)).toBeTruthy();
});

test.each([200, 201, 202])('Progress verifies the retry receipt with %i previously saved checks', async count => {
  const fake = fakeNative(), clip = clipResult(CLIP, 'squat', true);
  const review = reviewFromInput(toLiftSetInput(clip as never, null), { captureMode: 'post_clip' });
  const input = { ...review.saveInput!, confirmedRepCount: 5 };
  const older = record('oldest', input);
  const fresh = record('fresh', input, '2026-12-16T10:00:00.000Z');
  let rows = Array.from({ length: count - 1 }, (_, i) => record(`row-${i}`, input,
    new Date(Date.parse(older.createdAt) + (count - i) * 1000).toISOString())).concat(older);
  const posts: { body: unknown; key?: string }[] = [], deleted: string[] = [];
  const store = createMovementAssessmentStore(async (path, method, body, key) => {
    if (path.includes('/capabilities')) return { ...historyResponse, window: { limit: 500, assessmentCount: rows.length, truncated: false },
      exercises: [{ exerciseKind: 'squat', assessmentCount: rows.length, latestAt: rows[0]!.createdAt, protocolChanged: false }] };
    if (method === 'POST') {
      posts.push({ body, key });
      if (posts.length === 1) {
        rows = [fresh, ...rows];
        throw new ApiError(502, 'unconfirmed', 'Lost response', true);
      }
      return count === 202 ? { saveKey: key, record: fresh } : { saveKey: 'earlier-save', record: older };
    }
    if (method === 'DELETE') {
      const id = path.split('/').at(-1)!.split('?')[0]!;
      deleted.push(id);
      rows = rows.filter(row => row.id !== id);
      return { id, deleted: true };
    }
    const limit = Number(new URL(path, 'https://synthetic.invalid').searchParams.get('limit'));
    return { items: rows.slice(0, limit) };
  }, () => true, older.accountId);
  await render(<MovementCapabilitiesSection ports={ports({ fake, assessments: store })} />);
  await act(async () => {});
  expect(store.identities.snapshot().has(older.id)).toBe(count === 200);
  if (count === 200) {
    await press('movement-show-older-squat');
    expect(screen.getByTestId('movement-recent-oldest')).toBeTruthy();
  }
  await press('movement-capabilities-start');
  await press('movement-exercise-squat');
  await press('movement-choose-video');
  await press('movement-analyze');
  await act(async () => { fake.analysis.pending!.resolve(clip); });
  await press('movement-confirm-reps');
  await press('movement-save');
  expect(screen.getByTestId('movement-save-unknown')).toBeTruthy();
  await press('movement-save');
  expect(posts).toHaveLength(2);
  expect(posts[0]).toEqual({ body: input, key: expect.any(String) });
  expect(posts[1]).toEqual(posts[0]);
  if (count === 202) {
    expect(screen.getByTestId('movement-saved')).toBeTruthy();
    await press('movement-delete');
    await press('movement-delete-confirm-action');
    expect(deleted).toEqual([fresh.id]);
  } else {
    expect(screen.getByTestId('movement-save-unknown')).toBeTruthy();
    expect(screen.queryByTestId('movement-saved')).toBeNull();
    expect(screen.queryByTestId('movement-delete')).toBeNull();
    expect(deleted).toEqual([]);
  }
  expect(rows).toContain(older);
  expect(rows.includes(fresh)).toBe(count !== 202);
});

test.each(['capabilities failure', 'malformed sibling', 'duplicate sibling'])('a %s cannot leave a newly unreadable cached check deletable', async failure => {
  const first = savedFor('a', 'set-1'), next = savedFor('b', 'set-2'), deleted: string[] = [];
  const page = deferred<unknown>();
  const store = createMovementAssessmentStore(async (path, method) => {
    if (method === 'DELETE') { deleted.push(path); return { id: 'a', deleted: true }; }
    if (path.includes('/capabilities')) {
      if (deleted.length && failure === 'capabilities failure') throw new Error('synthetic outage');
      return historyResponse;
    }
    return deleted.length ? page.promise : { items: [first, next] };
  }, () => true, first.accountId);
  await render(<MovementCapabilitiesSection ports={ports({ assessments: store })} />);
  await act(async () => {});
  await press('movement-recent-a');
  await press('movement-delete');
  await press('movement-delete-confirm-action');
  if (failure === 'capabilities failure') expect(screen.getByTestId('movement-capabilities-stale')).toBeTruthy();
  await press('movement-recent-b');
  await press('movement-delete');
  expect(screen.getByTestId('movement-delete-confirm-action')).toBeTruthy();
  const sibling = savedFor('c', 'set-3');
  const others = failure === 'malformed sibling' ? [{ ...sibling, captureMode: '' }]
    : failure === 'duplicate sibling' ? [sibling, sibling] : [];
  await act(async () => { page.resolve({ items: [{ ...next, schemaVersion: 3 }, ...others] }); });
  if (screen.queryByTestId('movement-delete-confirm-action')) await press('movement-delete-confirm-action');
  expect(deleted).toEqual(['/v1/movement-assessments/a']);
  expect(screen.queryByTestId('movement-recent-b', { includeHiddenElements: true })).toBeNull();
  expect(screen.queryByTestId('movement-delete-confirm-action')).toBeNull();
});

test('Progress: Movement capabilities withholds old scores and coaching, keeps the protocol notice, and opens or deletes dated checks', async () => {
  const { store } = fakeStore([savedFor('a-1', 'set-1')], capabilities);
  await render(<StatsScreen appMode="basic" stats={ready(stats)} history={history} active={null} exercises={exercises} loadUnit="kg"
    onRefresh={() => {}} onOpenHistory={() => {}} onOpenSession={() => {}} onStartWorkout={() => {}} movement={ports({ fake: null, assessments: store })} />);
  await act(async () => {});
  expect(screen.getByText(MC.capabilitiesTitle)).toBeTruthy();
  for (const suffix of ['overall', 'delta', 'scores-tempo', 'recurring', 'resolved']) {
    expect(screen.queryByTestId(`movement-capability-squat-${suffix}`)).toBeNull();
  }
  expect(screen.getByText(MC.protocolChanged)).toBeTruthy();
  expect(screen.getByText('4 form checks')).toBeTruthy();
  expect(screen.getByRole('button', { name: /Dec 15.*Saved check/ })).toBeTruthy();

  await press('movement-recent-a-1');
  expect(screen.getByTestId('movement-saved-review')).toBeTruthy();
  await press('movement-delete');
  await press('movement-delete-confirm-action');
  expect(store.deleteMovementAssessment).toHaveBeenCalledWith('a-1', expect.any(String), savedFor('a-1', 'set-1'));
  expect(store.getMovementHistory).toHaveBeenCalledTimes(2);
});

test('Progress shows older checks recovered past 50 newer checks of another lift and deletes either saved version', async () => {
  const unscored = { schemaVersion: 2, kind: 'unscored', exerciseKind: 'squat', captureMode: 'post_clip', confirmedRepCount: 6 } as const;
  const squat = [record('squat-v1', legacyInput(), '2026-12-11T09:00:00.000Z'), record('squat-v2', unscored, '2026-12-12T09:00:00.000Z'),
    record('squat-v1-newer', legacyInput(), '2026-12-13T09:00:00.000Z'), record('squat-v2-newer', unscored, '2026-12-14T09:00:00.000Z'),
    record('squat-newest', unscored, '2026-12-15T09:00:00.000Z')];
  const bench = Array.from({ length: 50 }, (_, i) => record(`bench-${i}`, { ...unscored, exerciseKind: 'bench_press' },
    `2026-12-16T09:00:${String(i).padStart(2, '0')}.000Z`));
  const { store } = fakeStore([...squat, ...bench]);
  const all = store.listMovementAssessments.getMockImplementation()!;
  store.listMovementAssessments.mockImplementation(async filters => ({ items: [...(await all(filters)).items]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, (filters as { limit?: number } | undefined)?.limit ?? 50) }));
  await render(<MovementCapabilitiesSection ports={ports({ assessments: store })} />);
  await act(async () => {});
  expect(store.listMovementAssessments).toHaveBeenCalledWith({ limit: 50 }, 'afterMerge');
  expect(store.listMovementAssessments).toHaveBeenCalledWith({ exerciseKind: 'squat', limit: 200 }, 'afterMerge');
  expect(screen.getByTestId('movement-recent-squat-newest')).toBeTruthy();
  expect(screen.queryByTestId('movement-recent-squat-v1')).toBeNull();
  expect(screen.queryByTestId('movement-recent-squat-v2')).toBeNull();
  const card = within(screen.getByTestId('movement-capability-squat'));
  await fireEvent.press(card.getByRole('button', { name: 'Show older checks' }));
  expect(card.getByRole('button', { name: 'Show fewer checks' })).toBeTruthy();
  for (const check of [squat[0]!, squat[1]!]) {
    await press(`movement-recent-${check.id}`);
    expect(screen.queryByText(/Old coaching|overall score/i)).toBeNull();
    if (check.schemaVersion === 2) expect(screen.getByText(MC.confirmedReps(6))).toBeTruthy();
    await press('movement-delete'); await press('movement-delete-confirm-action');
    expect(store.deleteMovementAssessment).toHaveBeenCalledWith(check.id, expect.any(String), check);
    expect(screen.queryByTestId(`movement-recent-${check.id}`)).toBeNull();
  }
});

test.each(['matching', 'unavailable', 'conflicting link'] as const)('Progress resolves the workout exercise name at read time when the lookup is %s', async outcome => {
  const saved = record('linked', { schemaVersion: 2, kind: 'unscored', exerciseKind: 'squat', captureMode: 'live', confirmedRepCount: 4,
    workoutSessionId: 'session-1', setId: 'set-2', ...(outcome === 'conflicting link' ? { exerciseOccurrenceId: 'other' } : {}) });
  const { store } = fakeStore([saved]);
  const reply = deferred<WorkoutSession>();
  const readWorkout = jest.fn((_id: string) => reply.promise);
  await render(<StatsScreen appMode="basic" stats={ready(stats)} history={history} active={null} exercises={frontSquat} loadUnit="kg"
    onRefresh={() => {}} onOpenHistory={() => {}} onOpenSession={() => {}} onStartWorkout={() => {}}
    movement={ports({ assessments: store, workout: readWorkout })} />);
  expect(readWorkout).not.toHaveBeenCalled();
  await press('movement-recent-linked');
  expect(readWorkout).toHaveBeenCalledWith('session-1');
  expect(screen.getByTestId('movement-review-title').props.children).toBe('Barbell squat');
  await press('movement-delete');
  await act(async () => {
    if (outcome === 'unavailable') reply.reject(new Error('Synthetic workout lookup failure'));
    else reply.resolve(session('completed'));
  });
  expect(screen.getByTestId('movement-review-title').props.children).toBe(outcome === 'matching' ? 'Front squat' : 'Barbell squat');
  expect(screen.getByTestId('movement-delete-confirm-action')).toBeTruthy();
  expect(screen.getByText(MC.confirmedReps(4))).toBeTruthy();
});

test('Progress: an empty history offers the existing Form Check entry', async () => {
  const empty = fakeStore([], emptyCapabilities());
  await render(<StatsScreen appMode="basic" stats={ready(stats)} history={history} active={null} exercises={exercises} loadUnit="kg"
    onRefresh={() => {}} onOpenHistory={() => {}} onOpenSession={() => {}} onStartWorkout={() => {}} movement={ports({ fake: null, assessments: empty.store })} />);
  await act(async () => {});
  expect(screen.getByText(MC.emptyTitle)).toBeTruthy();
  expect(screen.getByText(MC.emptyBody)).toBeTruthy();
  await press('movement-capabilities-start');
  expect(screen.getByTestId('movement-flow')).toBeTruthy();
  expect(screen.getByText(MC.exercisePick)).toBeTruthy();
});

test('Progress: a lift or check newer than the app is one line, and never reads as no form checks', async () => {
  const { store } = fakeStore([savedFor('a-1', 'set-1')], { ...emptyCapabilities(), newer: ['lunge'] });
  store.listMovementAssessments.mockImplementation(async () => ({ items: [], newer: [{ id: 'later' }] }));
  await render(<MovementCapabilitiesSection ports={ports({ assessments: store })} />);
  await act(async () => {});
  expect(screen.getByTestId('movement-capabilities-newer')).toHaveTextContent('Update the app to see this');
  expect(screen.queryByText(MC.emptyTitle)).toBeNull();
  expect(screen.getByTestId('movement-capabilities-start')).toBeTruthy();
});

test('Progress refuses a readable check when the initial page already marked its ID as newer', async () => {
  const { store } = fakeStore([], capabilities);
  const newer = Array.from({ length: 50 }, (_, i) => ({ id: `a-${i}` }));
  store.listMovementAssessments.mockResolvedValueOnce({ items: [], newer })
    .mockResolvedValueOnce({ items: [savedFor('a-1', 'set-1')] });
  await render(<MovementCapabilitiesSection ports={ports({ assessments: store })} />);
  await act(async () => {});
  expect(store.listMovementAssessments).toHaveBeenCalledTimes(2);
  expect(screen.queryByTestId('movement-recent-a-1')).toBeNull();
  expect(screen.getByTestId('movement-capabilities-error')).toBeTruthy();
});

test('Progress: a failed load offers a retry', async () => {
  const { store } = fakeStore();
  store.getMovementHistory.mockRejectedValueOnce(new Error('synthetic outage'));
  await render(<StatsScreen appMode="basic" stats={ready(stats)} history={history} active={null} exercises={exercises} loadUnit="kg"
    onRefresh={() => {}} onOpenHistory={() => {}} onOpenSession={() => {}} onStartWorkout={() => {}} movement={ports({ fake: null, assessments: store })} />);
  await act(async () => {});
  expect(screen.getByText(MC.capabilitiesFailed)).toBeTruthy();
  await fireEvent.press(screen.getByText(MC.tryAgain));
  await act(async () => {});
  expect(screen.getByText(MC.emptyTitle)).toBeTruthy();
});

test('Progress: a server that doesn’t keep form checks shows no section and no error', async () => {
  const { store } = fakeStore();
  store.getMovementHistory.mockRejectedValue(new ApiError(501, 'movement_assessment_persistence_unavailable', 'Not set up'));
  await render(<StatsScreen appMode="basic" stats={ready(stats)} history={history} active={null} exercises={exercises} loadUnit="kg"
    onRefresh={() => {}} onOpenHistory={() => {}} onOpenSession={() => {}} onStartWorkout={() => {}} movement={ports({ fake: null, assessments: store })} />);
  await act(async () => {});
  expect(screen.queryByTestId('movement-capabilities')).toBeNull();
  expect(screen.queryByText(MC.capabilitiesFailed)).toBeNull();
});

test.each([false, true])('Progress quarantines duplicate IDs on refresh, including an open confirmation (%s)', async opened => {
  const first = savedFor('a-1', 'set-1'), second = savedFor('a-2', 'set-2');
  const { store } = fakeStore([first, second, savedFor('a-3', 'set-3')], capabilities);
  const page = deferred<unknown>();
  const api = createMovementAssessmentStore(async () => page.promise, () => true, first.accountId);
  await render(<MovementCapabilitiesSection ports={ports({ assessments: store })} />);
  await act(async () => {});
  store.listMovementAssessments.mockImplementationOnce(() => api.listMovementAssessments());
  await press('movement-recent-a-1');
  await press('movement-delete');
  await press('movement-delete-confirm-action');
  if (opened) {
    await press('movement-recent-a-2');
    await press('movement-delete');
    expect(screen.getByTestId('movement-delete-confirm-action')).toBeTruthy();
  }
  await act(async () => { page.resolve({ items: [second, { ...second, schemaVersion: 3 }] }); });
  expect(screen.queryByTestId('movement-delete-confirm-action')).toBeNull();
  expect(screen.queryByTestId('movement-recent-a-2', { includeHiddenElements: true })).toBeNull();
  expect(screen.getByText(/conflicting form checks/i)).toBeTruthy();
  expect(store.deleteMovementAssessment).toHaveBeenCalledTimes(1);
  if (screen.queryByTestId('movement-saved-review')) await press('movement-close');
  expect(screen.getByTestId('movement-recent-a-3')).toBeTruthy();
  await fireEvent.press(screen.getByText(MC.tryAgain));
  await act(async () => {});
  expect(screen.getByTestId('movement-recent-a-2')).toBeTruthy();
  expect(screen.queryByText(/conflicting form checks/i)).toBeNull();
});

test('Progress: a failed refresh keeps the last loaded dates, says so and offers a retry', async () => {
  const { store } = fakeStore([savedFor('a-1', 'set-1'), savedFor('a-2', 'set-2')], capabilities);
  await render(<StatsScreen appMode="basic" stats={ready(stats)} history={history} active={null} exercises={exercises} loadUnit="kg"
    onRefresh={() => {}} onOpenHistory={() => {}} onOpenSession={() => {}} onStartWorkout={() => {}} movement={ports({ fake: null, assessments: store })} />);
  await act(async () => {});
  expect(screen.queryByTestId('movement-capabilities-stale')).toBeNull();

  store.getMovementHistory.mockRejectedValueOnce(new Error('synthetic outage'));
  await press('movement-recent-a-1');
  await press('movement-delete');
  await press('movement-delete-confirm-action');
  await act(async () => {});
  const notice = within(screen.getByTestId('movement-capabilities-stale'));
  expect(notice.getByText(MC.capabilitiesStale)).toBeTruthy();
  expect(screen.getByText('4 form checks')).toBeTruthy();
  // The confirmed delete is not undone by the failed refresh.
  expect(screen.queryByTestId('movement-recent-a-1')).toBeNull();
  expect(screen.getByTestId('movement-recent-a-2')).toBeTruthy();

  await fireEvent.press(notice.getByText(MC.tryAgain));
  await act(async () => {});
  expect(store.getMovementHistory).toHaveBeenCalledTimes(3);
  expect(screen.queryByTestId('movement-capabilities-stale')).toBeNull();
  expect(screen.getByText('4 form checks')).toBeTruthy();
});

test('Progress: a failed refresh never repeats an earlier empty answer', async () => {
  const { store } = fakeStore();
  await render(<StatsScreen appMode="basic" stats={ready(stats)} history={history} active={null} exercises={exercises} loadUnit="kg"
    onRefresh={() => {}} onOpenHistory={() => {}} onOpenSession={() => {}} onStartWorkout={() => {}} movement={ports({ fake: null, assessments: store })} />);
  await act(async () => {});
  await press('movement-capabilities-start');
  store.getMovementHistory.mockRejectedValueOnce(new Error('synthetic outage'));
  await press('movement-close');
  await act(async () => {});
  expect(screen.queryByText(MC.emptyTitle)).toBeNull();
  expect(screen.getByText(MC.capabilitiesFailed)).toBeTruthy();
});
