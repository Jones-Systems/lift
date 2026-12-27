import React from 'react';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { AppState } from 'react-native';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react-native';
import { BaselineFlow } from '../../../src/features/baseline/BaselineFlow';
import { emptyBaseline, emptyResult, withStep, withWarning, type Baseline } from '../../../src/features/baseline/model';
import { DRAFT_LIMITS, STARTING_CHECK, startingCheck } from '../../../src/features/baseline/protocol';
import type { BaselineStore, CheckStatus } from '../../../src/features/baseline/store';
import type { GuideVoice, Spoken } from '../../../src/features/baseline/voice';
import type { MovementCaptureFlowProps } from '../../../src/features/movement/MovementCaptureFlow';
import type { MovementPorts } from '../../../src/features/movement/ports';
import type { MovementReview } from '../../../src/features/movement/review';
import { EMPTY_INJURY } from '../../../src/features/onboarding/model';
import { calibrationFor, deferred, emptySummary, fakeCamera, fakeNative, liveRep, ports, REPLAY_CLIP } from '../movement/harness';

let mockCamera: MovementCaptureFlowProps | null = null;
let mockUseRealCamera = false;
jest.mock('../../../src/features/movement/MovementCaptureFlow', () => ({
  MovementCaptureFlow: (props: MovementCaptureFlowProps) => {
    if (mockUseRealCamera) {
      const { MovementCaptureFlow } = jest.requireActual<typeof import('../../../src/features/movement/MovementCaptureFlow')>(
        '../../../src/features/movement/MovementCaptureFlow');
      return <MovementCaptureFlow {...props} />;
    }
    mockCamera = props;
    return null;
  },
}));

const DAY = new Date('2026-01-05T09:00:00.000Z');
let clock = 0;
const appListeners = new Set<(state: string) => void>();
beforeEach(() => {
  jest.useFakeTimers(); clock = 0; mockCamera = null; mockUseRealCamera = false; appListeners.clear();
  jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, listener: (state: string) => void) => {
    appListeners.add(listener); return { remove: () => { appListeners.delete(listener); } };
  }) as never);
});
afterEach(async () => { await cleanup(); jest.useRealTimers(); jest.restoreAllMocks(); });

const press = async (id: string) => { await fireEvent.press(screen.getByTestId(id)); };
const pass = async (seconds: number) => {
  for (let i = 0; i < Math.round(seconds * 5); i++) { clock += 200; await act(async () => { jest.advanceTimersByTime(200); }); }
};
const leaveApp = async () => { await act(async () => { for (const listener of [...appListeners]) listener('background'); }); };
const has = (id: string) => screen.queryByTestId(id) !== null;
const amount = () => screen.getByTestId('a-amount').props.accessibilityLabel;

function fakeVoice() {
  const said: string[] = []; let stops = 0; let end: ((outcome: Spoken) => void) | null = null;
  const voice: GuideVoice = { id: 'fake', speak: (line) => { said.push(line.id); return new Promise((resolve) => { end = resolve; }); }, stop: () => { stops++; } };
  return { voice, said, stops: () => stops, end: async () => { await act(async () => { end?.('spoken'); }); } };
}

async function mount({ saved = null as Baseline | null, voice = null as GuideVoice | null, camera = null as MovementPorts | null,
  protocol = STARTING_CHECK, place = 'setup' as 'setup' | 'settings', age = 30 as number | null, store: given = null as BaselineStore | null, injury = EMPTY_INJURY, background = 'regular' as const, current = (() => true) as () => boolean, save = async () => undefined as void } = {}) {
  const writes: Baseline[] = [], onDone = jest.fn(), onBack = jest.fn(), clear = jest.fn(async () => undefined);
  const store: BaselineStore = given ?? {
    load: async () => ({ notes: saved, pending: false, ended: false }),
    save: async (id, next) => { expect(id).toBe('account-a'); await save(); writes.push(next); },
    begin: async () => {}, finish: async () => {}, confirmInjury: async () => {},
    deleteNotes: clear, clear: async () => { throw new Error('Only account deletion clears both items'); },
  };
  const view = await render(<BaselineFlow accountId="account-a" isCurrent={current} age={age} injury={injury} background={background} place={place} backLabel="Coach"
    onBack={onBack} onDone={onDone} store={store} findVoice={async () => voice} camera={camera} protocol={protocol} now={() => clock} />);
  await act(async () => undefined);
  return { writes, onDone, onBack, clear, view, store };
}
/** Skips parts until this one is open. */
const openPart = async (title: string) => {
  await press('a-continue');
  while (!screen.queryByText(title)) await press('a-skip');
};
const notes = (['push-up', 'side-hold-left', 'side-hold-right'] as const).reduce((all, id) => withStep(all, id, 'skipped', DAY),
  withStep(emptyBaseline(undefined, DAY), 'sit-stand', { ...emptyResult('to-chair'), amount: 6, source: 'counted', pain: 'none', stop: 'chose' }, DAY));

test('the whole check can be skipped, or left part by part, with nothing made up', async () => {
  const first = await mount(); await press('a-skip');
  expect(first.onDone).toHaveBeenCalledWith({ injury: null, background: null }); expect(first.writes).toEqual([]);
  await cleanup();
  const { writes, onDone } = await mount(); await press('a-continue');
  for (let i = 0; i < 4; i++) await press('a-skip');
  expect(has('screen-baseline-review')).toBe(true);
  expect(writes.at(-1)!.steps).toEqual({ 'sit-stand': 'skipped', 'push-up': 'skipped', 'side-hold-left': 'skipped', 'side-hold-right': 'skipped' });
  expect(screen.getByText('Nothing here changes your first plan.')).toBeTruthy();
  await press('a-continue'); expect(onDone).toHaveBeenCalledWith({ injury: null, background: null });
});

test('repetitions work without a camera or a voice: count, correct, answer, and come back to edit or do it again', async () => {
  const { writes } = await mount();
  expect(screen.getByText(/There’s no voice for it on this device yet/)).toBeTruthy();
  await press('a-continue');
  expect(screen.getByText('Sit in a sturdy chair with your feet flat. Stand up. Sit back down slowly.')).toBeTruthy();
  await press('a-way-seated'); expect(screen.getByText(/Straighten one knee and lower it/)).toBeTruthy();
  await press('a-begin');
  for (let i = 0; i < 8; i++) await press('a-add-one');
  expect(has('a-reps-enough')).toBe(true); expect(screen.getByTestId('a-add-one').props.accessibilityState).toMatchObject({ disabled: true });
  await press('a-take-one'); await press('a-stop');
  expect(amount()).toBe('How many, 7');
  await fireEvent.press(within(screen.getByTestId('a-amount')).getByRole('button', { name: /Decrease/ }));
  await press('a-felt-shaky'); await press('a-effort-hard'); await press('a-pain-none'); await press('a-stop-tired');
  await press('a-continue');
  expect(writes.at(-1)!.steps['sit-stand']).toEqual({ way: 'seated', amount: 6, source: 'typed', interrupted: false, sensation: ['shaky'], effortAt: null, effort: 'hard', pain: 'none', painAreas: [], stop: 'tired' });
  expect(screen.getByText('Push-ups')).toBeTruthy();
  for (let i = 0; i < 3; i++) await press('a-skip');
  expect(screen.getByText('6 times')).toBeTruthy(); expect(screen.getByText('Staying seated\nFelt: shaky\nEffort: hard\nPain: none\nStopped: got tired')).toBeTruthy();
  // Editing one answer leaves the others alone.
  await press('a-note-sit-stand'); await press('a-effort-easy'); await press('a-continue');
  expect(writes.at(-1)!.steps['sit-stand']).toMatchObject({ amount: 6, effort: 'easy', sensation: ['shaky'], stop: 'tired' });
  // Doing it again keeps the old notes until the new ones are saved.
  const before = writes.length; await press('a-note-sit-stand'); await press('a-again');
  expect(has('screen-baseline-setup')).toBe(true); expect(writes).toHaveLength(before);
  // Changing their mind about a second go leaves the first one in the notes.
  await press('a-skip'); expect(has('screen-baseline-review')).toBe(true); expect(writes).toHaveLength(before); expect(screen.getByText('6 times')).toBeTruthy(); await press('a-note-sit-stand');
  // Someone who stayed seated is not offered the standing squats.
  await press('a-back'); expect(has('a-note-sit-stand')).toBe(true); expect(has('a-note-squat-front')).toBe(false); expect(has('a-note-squat-side')).toBe(false);
});

test('a side plank is timed, and Stop ends the timer and the voice without a score or another go', async () => {
  const f = fakeVoice(); const { writes } = await mount({ voice: f.voice });
  await openPart('Side plank, left side'); expect(screen.getByText(/^Lie on your left side/)).toBeTruthy();
  await press('a-way-wall'); expect(f.said.at(-1)).toBe('side-hold-left.setup.wall'); expect(screen.getByText(/^Stand with your left side to a wall/)).toBeTruthy(); expect(screen.queryByText(/Lie on/)).toBeNull();
  await press('a-voice-repeat'); expect(f.said.at(-1)).toBe('side-hold-left.setup.wall'); await press('a-begin');
  expect(f.said.at(-1)).toBe('timer.ready'); expect(screen.getByText('Get into position')).toBeTruthy();
  await pass(10); expect(screen.getByText('Hold')).toBeTruthy(); expect(f.said.at(-1)).toBe('timer.start');
  await pass(12); const spoken = f.said.length, stops = f.stops();
  await press('a-stop');
  expect(f.stops()).toBeGreaterThan(stops); expect(amount()).toBe('Seconds held, 12');
  await pass(40); expect(amount()).toBe('Seconds held, 12'); expect(f.said).toHaveLength(spoken);
  expect(has('a-again')).toBe(false); expect(screen.queryByText(/again/i)).toBeNull(); expect(screen.queryByText(/score|good|great|normal|average/i)).toBeNull();
  await press('a-continue');
  expect(writes.at(-1)!.steps['side-hold-left']).toMatchObject({ way: 'wall', amount: 12, source: 'timer', interrupted: false, stop: null });
  expect(screen.getByText('Side plank, right side')).toBeTruthy();
});

test('the hold stops by itself at the limit, and stopping during the countdown saves nothing', async () => {
  const { writes } = await mount(); await openPart('Side plank, left side'); const before = writes.length;
  await press('a-begin'); await pass(3); await press('a-stop');
  expect(has('screen-baseline-setup')).toBe(true); expect(has('a-countdown-stopped')).toBe(false); expect(writes).toHaveLength(before);
  // A hold given up at once was tried, but nothing was measured. It is not a zero.
  await press('a-begin'); await pass(10.4); await press('a-stop'); expect(amount()).toBe('Seconds held, —');
  await fireEvent.press(within(screen.getByTestId('a-amount')).getByRole('button', { name: /Decrease/ })); expect(amount()).toBe('Seconds held, —');
  await press('a-stop-unsteady'); await press('a-continue');
  expect(writes.at(-1)!.steps['side-hold-left']).toMatchObject({ amount: null, source: null, stop: 'unsteady' }); expect(writes.at(-1)!.steps['side-hold-right']).toBeUndefined();
  await press('a-begin'); await pass(45);
  expect(amount()).toBe('Seconds held, 30'); expect(screen.getByTestId('a-stop-limit').props['aria-checked'] ?? screen.getByTestId('a-stop-limit').props.accessibilityState?.checked).toBe(true);
});

test('leaving the app stops a countdown or marks a hold as cut short, and pauses the voice', async () => {
  const f = fakeVoice(); const { writes } = await mount({ voice: f.voice }); await openPart('Side plank, left side');
  await leaveApp(); expect(has('a-voice-resume')).toBe(true);
  const said = f.said.length; await pass(5); expect(f.said).toHaveLength(said);
  await press('a-voice-resume'); expect(f.said).toHaveLength(said + 1);
  await press('a-begin'); await pass(4); await leaveApp();
  expect(has('a-countdown-stopped')).toBe(true); expect(has('screen-baseline-setup')).toBe(true);
  await press('a-begin'); await pass(10); await pass(7); await leaveApp();
  expect(screen.getByTestId('a-interrupted')).toBeTruthy(); expect(screen.getByText(/You left the app after 7 seconds/)).toBeTruthy();
  await press('a-continue'); expect(writes.at(-1)!.steps['side-hold-left']).toMatchObject({ amount: 7, interrupted: true, stop: 'interrupted' });
});

test('the voice can be repeated, paused and turned off, and the words stay on screen when it breaks', async () => {
  const f = fakeVoice(); await mount({ voice: f.voice }); await press('a-continue');
  expect(f.said).toEqual(['sit-stand.setup.to-chair']); await f.end(); expect(f.said.at(-1)).toBe('reps.cue');
  await press('a-voice-pause'); await press('a-voice-resume'); expect(f.said.at(-1)).toBe('reps.cue');
  await press('a-voice-repeat'); expect(f.said.at(-1)).toBe('sit-stand.setup.to-chair');
  await act(async () => { jest.advanceTimersByTime(20_000); });
  expect(screen.getByText('The voice stopped. The steps are all here to read.')).toBeTruthy(); expect(screen.getByText(/Sit in a sturdy chair/)).toBeTruthy();
  await cleanup();
  const quiet = fakeVoice(); await mount({ voice: quiet.voice });
  await fireEvent(within(screen.getByTestId('a-voice')).getByRole('switch'), 'valueChange', false);
  await press('a-continue'); expect(quiet.said).toEqual([]); await press('a-voice-repeat'); expect(quiet.said).toHaveLength(1);
});

test('feeling unwell ends the check with the app’s own safety message, for good, and asks about it before a plan', async () => {
  const f = fakeVoice(); const { writes, onDone } = await mount({ voice: f.voice }); await openPart('Side plank, left side'); await press('a-begin'); await pass(12);
  await press('a-footer-secondary');
  expect(screen.getByText(/call your local emergency number now/)).toBeTruthy();
  const spoken = f.said.length; await pass(30); expect(f.said).toHaveLength(spoken); expect(has('screen-baseline-unwell')).toBe(true);
  await press('a-warning-chest_pain_or_pressure'); await press('a-continue');
  expect(screen.getByText(/Stop exercising\. Call local emergency services now/)).toBeTruthy();
  expect(writes.at(-1)!.warnings).toEqual(['chest_pain_or_pressure']); expect(writes.at(-1)!.steps['side-hold-left']).toMatchObject({ amount: 2, source: 'timer', pain: null, stop: null });
  await press('a-continue'); expect(has('a-stopped')).toBe(true);
  await press('a-note-side-hold-left'); expect(has('screen-baseline-after')).toBe(true); expect(has('a-again')).toBe(false); await press('a-back');
  await press('a-note-side-hold-right'); expect(has('screen-baseline-review')).toBe(true);
  await press('a-continue'); expect(onDone).toHaveBeenCalledWith({ injury: { areas: ['other'], worsening: null, note: '', skipped: false }, background: null });
  expect(writes.at(-1)!.injuryReviewed).toBe(false);
});

test('new pain ends the check, and its place goes to the injury question', async () => {
  const { writes, onDone } = await mount(); await press('a-continue'); await press('a-begin'); await press('a-add-one'); await press('a-stop');
  expect(has('a-pain-at-knee')).toBe(false); await press('a-pain-new'); await press('a-pain-at-knee'); expect(has('a-pain-stop')).toBe(true);
  await press('a-continue'); expect(has('screen-baseline-review')).toBe(true); expect(has('a-pain-stop')).toBe(true);
  expect(writes.at(-1)!.steps['push-up']).toBeUndefined(); expect(screen.getByText(/You had pain in your knee\. Before your plan/)).toBeTruthy();
  await press('a-continue'); expect(onDone).toHaveBeenCalledWith({ injury: { areas: ['knee'], worsening: null, note: '', skipped: false }, background: null });
});

test('an easier first plan is offered only after a hard part, and only used when switched on', async () => {
  const hard = withStep(notes, 'push-up', { ...emptyResult('wall'), amount: 4, source: 'typed', effort: 'too_hard' }, DAY);
  const { onDone, writes } = await mount({ saved: hard }); expect(has('a-easier')).toBe(true);
  await press('a-continue'); expect(onDone).toHaveBeenLastCalledWith({ injury: null, background: null });
  await fireEvent(within(screen.getByTestId('a-easier')).getByRole('switch'), 'valueChange', true);
  await press('a-continue'); expect(onDone).toHaveBeenLastCalledWith({ injury: null, background: 'returning' }); expect(writes.at(-1)).toMatchObject({ easier: true, easierFrom: 'regular' });
  await cleanup(); const settings = await mount({ saved: hard, place: 'settings' }); expect(has('a-easier')).toBe(false);
  await press('a-continue'); expect(settings.onDone).toHaveBeenCalledWith({ injury: null, background: null });
});

const cameraPorts = (permission: 'granted' | 'denied', liveTracking = true): MovementPorts => ({
  vision: { getCapabilities: () => ({ available: true, liveTracking, exerciseKinds: ['squat'], cameraPermission: 'undetermined' }), requestCameraPermission: async () => permission } as never,
  cameraView: () => null, assessments: { saveMovementAssessment: async () => { throw new Error('nothing may be saved'); } } as never, bodyScans: {} as never,
});
const seen = (reps: readonly string[], change: Partial<MovementReview> = {}) => ({ source: 'live_summary', exercise: 'squat', captureMode: 'live', sample: false, status: 'reviewed', reps: reps.map((status, i) => ({ rep: i + 1, status })), ...change }) as unknown as MovementReview;
const film = async (review: MovementReview | null) => { await act(async () => { if (review) mockCamera!.onLiveCountReview!(review); else mockCamera!.onClose(); }); };
const openFilm = async () => { await press('a-camera'); await press('a-camera-allow'); await act(async () => undefined); };
const unusableFilm = 'I couldn’t use that set. You can enter your reps yourself.';

test('the camera is asked for only on side-on squats, and refusing it leaves counting by hand', async () => {
  await mount({ saved: notes, camera: cameraPorts('denied') }); await press('a-note-squat-front'); expect(has('a-camera')).toBe(false);
  await press('a-back'); await press('a-note-squat-side'); expect(mockCamera).toBeNull();
  await press('a-camera'); expect(screen.getByText(/doesn’t save or send a video/)).toBeTruthy(); expect(mockCamera).toBeNull();
  await press('a-camera-allow'); await act(async () => undefined);
  expect(screen.getByText(/The camera isn’t allowed, so count this set yourself/)).toBeTruthy(); expect(mockCamera).toBeNull();
  await press('a-begin'); await press('a-add-one'); await press('a-stop'); expect(amount()).toBe('How many, 1');
  await cleanup(); await mount({ saved: notes, camera: cameraPorts('granted', false) }); await press('a-note-squat-side'); expect(has('a-camera')).toBe(false);
});

test('the starting check asks for a manual count after Stop and never credits the native count', async () => {
  const { writes } = await mount({ saved: notes, camera: cameraPorts('granted') }); await press('a-note-squat-side');
  const open = async () => { mockCamera = null; await openFilm(); expect(mockCamera!.ports).toMatchObject({ assessments: null, bodyScans: null }); };
  await open(); await film(null); expect(has('screen-baseline-setup')).toBe(true);
  await open(); await film(seen(['pass'], { sample: true })); expect(has('screen-baseline-setup')).toBe(true); expect(screen.queryByText(unusableFilm)).toBeNull(); await film(null);
  await open(); await film(seen([]));
  expect(amount()).toBe('How many reps did you complete?, —');
  await press('a-continue');
  expect(writes.at(-1)!.steps['squat-side']).toMatchObject({ amount: null, source: null });
  await cleanup();
  const edited = await mount({ saved: notes, camera: cameraPorts('granted') }); await press('a-note-squat-side');
  await open(); await film(seen(['pass', 'warn', 'pass']));
  expect(amount()).toBe('How many reps did you complete?, —');
  expect(screen.queryByText(/camera counted/)).toBeNull();
  await fireEvent.press(within(screen.getByTestId('a-amount')).getByRole('button', { name: /Increase/ }));
  expect(amount()).toBe('How many reps did you complete?, 1');
  await press('a-continue'); expect(edited.writes.at(-1)!.steps['squat-side']).toMatchObject({ amount: 1, source: 'typed', sensation: null, effort: null, pain: null });
});

test.each(['stopped', 'interrupted', 'backgrounded', 'runtime_error', 'destroyed'] as const)(
  'the live starting check finish %s returns to the symptom questions before another attempt', async reason => {
    mockUseRealCamera = true;
    const fake = fakeNative({ live: true });
    const { writes } = await mount({ saved: notes, camera: ports({ fake, cameraView: fakeCamera().Camera }) });
    await press('a-note-squat-side'); await openFilm(); await press('movement-live-start');
    const finished = { sessionId: 'live-1', reason, recordedClip: null, summary: emptySummary('squat', calibrationFor(null, false), [liveRep(0)]) };
    if (reason === 'stopped') {
      await press('movement-live-stop');
      await act(async () => { fake.stop.pending!.resolve(finished); });
    } else {
      if (reason === 'backgrounded') await leaveApp();
      await act(async () => { fake.emit('onLiveSessionFinished', finished); });
    }
    expect(has('movement-live')).toBe(false);
    expect(has('movement-live-start')).toBe(false);
    expect(has('screen-baseline-after')).toBe(true);
    expect(screen.getByText('Any pain?')).toBeTruthy();
    expect(screen.getByText('Why did you stop?')).toBeTruthy();
    expect(amount()).toBe('How many reps did you complete?, —');
    await press('a-stop-unsteady');
    expect(amount()).toBe('How many reps did you complete?, —');
    expect(writes.at(-1)!.steps['squat-side']).toMatchObject({ amount: null, source: null, stop: 'unsteady' });
    await press('a-unwell');
    expect(screen.getByTestId('a-unwell-notice')).toBeTruthy();
    expect(fake.named('startLiveSession')).toHaveLength(1);
  });

test.each(['wrong lift', 'recorded clip'] as const)('the live starting check explains an unusable finish with %s', async problem => {
  mockUseRealCamera = true;
  const fake = fakeNative({ live: true });
  await mount({ saved: notes, camera: ports({ fake, cameraView: fakeCamera().Camera }) });
  await press('a-note-squat-side'); await openFilm(); await press('movement-live-start'); await press('movement-live-stop');
  const recordedClip = problem === 'recorded clip' ? { clipId: REPLAY_CLIP, uri: 'file:///synthetic.mov', truncated: false } : null;
  const summary = emptySummary(problem === 'wrong lift' ? 'deadlift' : 'squat', calibrationFor(null, false), [liveRep(0)]);
  await act(async () => { fake.stop.pending!.resolve({ sessionId: 'live-1', reason: 'stopped', summary, recordedClip }); });
  expect(has('movement-live')).toBe(false);
  expect(screen.getByText(unusableFilm)).toBeTruthy();
  expect(screen.getByText('Any pain?')).toBeTruthy();
  expect(has('a-unwell')).toBe(true);
  expect(amount()).toBe('How many reps did you complete?, —');
  expect(fake.named('disposeClip').map(call => call.args[0])).toEqual(recordedClip ? [REPLAY_CLIP] : []);
  expect(fake.named('analyzeClip')).toHaveLength(0);
});

test.each(['late finish', 'rejection', 'no reply'] as const)('closing after Stop asks about symptoms with %s', async outcome => {
  mockUseRealCamera = true;
  const fake = fakeNative({ live: true });
  const { writes } = await mount({ saved: notes, camera: ports({ fake, cameraView: fakeCamera().Camera }) });
  await press('a-note-squat-side'); await openFilm(); await press('movement-live-start'); await press('movement-live-stop');
  expect(fake.named('stopLiveSession')).toHaveLength(1);
  if (outcome === 'rejection') {
    const sheets = screen.container.queryAll(node => typeof node.props.onRequestClose === 'function');
    expect(sheets).toHaveLength(1);
    await fireEvent(sheets[0]!, 'requestClose');
  } else await press('movement-close');

  expect(has('screen-baseline-after')).toBe(true);
  if (outcome === 'late finish') {
    const summary = emptySummary('squat', calibrationFor(null, false), [liveRep(0)]);
    await act(async () => { fake.stop.pending!.resolve({ sessionId: 'live-1', reason: 'stopped', summary, recordedClip: null }); });
  } else if (outcome === 'rejection') {
    await act(async () => { fake.stop.pending!.reject(new Error('Synthetic late stop failure')); });
  }
  expect(screen.getByText('Any pain?')).toBeTruthy();
  expect(screen.getByText('Why did you stop?')).toBeTruthy();
  expect(has('a-unwell')).toBe(true);
  expect(has('movement-live-start')).toBe(false);
  expect(screen.queryByText(unusableFilm)).toBeNull();
  expect(amount()).toBe('How many reps did you complete?, —');
  expect(writes).toEqual([]);
  expect(fake.named('startLiveSession')).toHaveLength(1);
  expect(fake.named('stopLiveSession')).toHaveLength(1);
});

test.each(['before the first grant', 'after Stop'] as const)(
  'a second tap cannot skip the symptom questions if its grant would arrive %s', async order => {
    mockUseRealCamera = true;
    const fake = fakeNative({ live: true });
    const first = deferred<string>();
    const second = deferred<string>();
    const request = jest.spyOn(fake.native, 'requestCameraPermission')
      .mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    await mount({ saved: notes, camera: ports({ fake, cameraView: fakeCamera().Camera }) });
    await press('a-note-squat-side'); await press('a-camera');
    await act(async () => {
      const allow = screen.getByTestId('a-camera-allow');
      await fireEvent.press(allow);
      await fireEvent.press(allow);
    });

    if (order === 'before the first grant') {
      await act(async () => { second.resolve('granted'); });
      expect(has('movement-live-start')).toBe(false);
    }
    await act(async () => { first.resolve('granted'); });
    await press('movement-live-start'); await press('movement-live-stop');
    if (order === 'after Stop') {
      const sheets = screen.container.queryAll(node => typeof node.props.onRequestClose === 'function');
      expect(sheets).toHaveLength(1);
      await act(async () => { second.resolve('granted'); });
      await fireEvent(sheets[0]!, 'requestClose');
    } else await press('movement-close');

    expect(screen.getByText('Any pain?')).toBeTruthy();
    expect(screen.getByText('Why did you stop?')).toBeTruthy();
    expect(amount()).toBe('How many reps did you complete?, —');
    expect(has('movement-live-start')).toBe(false);
    expect(request).toHaveBeenCalledTimes(1);
    expect(fake.named('startLiveSession')).toHaveLength(1);
    expect(fake.named('stopLiveSession')).toHaveLength(1);
  });

test.each(['denied', 'rejected'] as const)('the starting camera can be tried again after a %s request', async outcome => {
  mockUseRealCamera = true;
  const fake = fakeNative({ live: true });
  const first = deferred<string>();
  const request = jest.spyOn(fake.native, 'requestCameraPermission')
    .mockReturnValueOnce(first.promise).mockResolvedValueOnce('granted');
  await mount({ saved: notes, camera: ports({ fake, cameraView: fakeCamera().Camera }) });
  await press('a-note-squat-side'); await press('a-camera'); await press('a-camera-allow');
  expect(screen.getByTestId('a-camera-allow').props.accessibilityState.disabled).toBe(true);
  await act(async () => {
    if (outcome === 'denied') first.resolve('denied');
    else first.reject(new Error('Synthetic permission failure'));
  });
  expect(screen.getByText(/The camera isn’t allowed, so count this set yourself/)).toBeTruthy();
  expect(has('movement-live-start')).toBe(false);

  await openFilm();
  expect(has('movement-live-start')).toBe(true);
  expect(request).toHaveBeenCalledTimes(2);
});

test.each(['a-camera-decline', 'a-begin'] as const)('a pending grant is ignored after %s', async action => {
  mockUseRealCamera = true;
  const fake = fakeNative({ live: true });
  const answer = deferred<string>();
  const request = jest.spyOn(fake.native, 'requestCameraPermission').mockReturnValueOnce(answer.promise);
  await mount({ saved: notes, camera: ports({ fake, cameraView: fakeCamera().Camera }) });
  await press('a-note-squat-side'); await press('a-camera'); await press('a-camera-allow');
  await press(action);
  if (action === 'a-camera-decline') {
    await press('a-camera');
    expect(screen.getByTestId('a-camera-allow').props.accessibilityState.disabled).toBe(true);
  }
  await act(async () => { answer.resolve('granted'); });

  expect(has('movement-live-start')).toBe(false);
  expect(request).toHaveBeenCalledTimes(1);
  if (action === 'a-camera-decline') {
    expect(screen.getByTestId('a-camera-allow').props.accessibilityState.disabled).toBe(false);
    await press('a-camera-allow');
    expect(has('movement-live-start')).toBe(true);
    expect(request).toHaveBeenCalledTimes(2);
  } else expect(has('screen-baseline-do')).toBe(true);
});

test('closing the starting camera before an attempt leaves setup available', async () => {
  mockUseRealCamera = true;
  const fake = fakeNative({ live: true });
  await mount({ saved: notes, camera: ports({ fake, cameraView: fakeCamera().Camera }) });
  await press('a-note-squat-side'); await openFilm(); await press('movement-close');
  expect(has('screen-baseline-setup')).toBe(true);
  expect(has('screen-baseline-after')).toBe(false);
  expect(has('a-unwell')).toBe(true);
  expect(fake.named('startLiveSession')).toHaveLength(0);
  expect(fake.named('stopLiveSession')).toHaveLength(0);
});

test('a saved review sent to the starting check gets the same manual fallback', async () => {
  await mount({ saved: notes, camera: cameraPorts('granted') });
  await press('a-note-squat-side'); await openFilm(); await film(seen(['pass'], { source: 'saved' }));
  expect(screen.getByText(unusableFilm)).toBeTruthy();
  expect(has('screen-baseline-after')).toBe(true);
  expect(has('a-unwell')).toBe(true);
  expect(amount()).toBe('How many reps did you complete?, —');
});

test('older starting notes with a camera count open without repeating its unconfirmed amount', async () => {
  const old = withStep(notes, 'squat-side', { ...emptyResult('to-chair'), amount: 3, source: 'camera' }, DAY);
  const { writes } = await mount({ saved: old });
  expect(screen.getByText('No confirmed count')).toBeTruthy();
  expect(screen.queryByText('3 times')).toBeNull();
  await press('a-note-squat-side');
  expect(amount()).toBe('How many reps did you complete?, —');
  expect(writes).toEqual([]);
});

test('another account or session never receives these notes, and a failed save can be tried again', async () => {
  let current = true; const switched = await mount({ current: () => current }); await press('a-continue'); current = false; await press('a-skip');
  expect(switched.writes).toEqual([]); await cleanup();
  let broken = true; const { writes } = await mount({ save: async () => { if (broken) throw new Error('synthetic'); } });
  await press('a-continue'); await press('a-skip'); await act(async () => undefined);
  expect(screen.getByText('These notes aren’t saved on this phone yet.')).toBeTruthy(); broken = false;
  await fireEvent.press(screen.getByText('Try again')); await act(async () => undefined);
  expect(has('a-baseline-unsaved')).toBe(false); expect(writes.at(-1)!.steps).toEqual({ 'sit-stand': 'skipped' });
});

test('a failed read cannot start a new check over a stop, and retry recovers the warning', async () => {
  let broken = true;
  const store: BaselineStore = { load: async () => {
    if (broken) throw new Error('synthetic read failure');
    return { notes: withWarning(notes, 'worsening', DAY), pending: false, ended: false };
  }, save: jest.fn(async () => undefined), clear: jest.fn(async () => undefined),
  begin: async () => {}, finish: async () => {}, confirmInjury: async () => {}, deleteNotes: async () => {} };
  const { onDone } = await mount({ store });
  expect(has('a-baseline-unreadable')).toBe(true);
  expect(has('a-skip')).toBe(false); expect(screen.queryByText('Start the check')).toBeNull();
  broken = false; await press('a-continue');
  expect(has('a-stopped')).toBe(true); expect(onDone).not.toHaveBeenCalled();
  expect(store.save).not.toHaveBeenCalled(); expect(store.clear).not.toHaveBeenCalled();
});

test('saved notes open for review, keep a warning sign, and can be deleted', async () => {
  const { clear } = await mount({ saved: withWarning(notes, 'worsening', DAY), place: 'settings' });
  expect(has('screen-baseline-review')).toBe(true); expect(has('a-stopped')).toBe(true); await press('a-note-sit-stand'); expect(has('a-again')).toBe(false);
  await press('a-back'); await press('a-delete-notes'); await act(async () => undefined);
  expect(clear).toHaveBeenCalledWith('account-a', { pending: true, ended: true, followUp: true }); expect(has('screen-baseline-start')).toBe(true);
});

test('someone told to get an injury checked first can read their notes but is not asked to exercise', async () => {
  const injury = { areas: ['knee' as const], worsening: 'yes' as const, note: '', skipped: false };
  const { onDone } = await mount({ place: 'settings', injury }); expect(screen.getByText(/should be checked by a clinician.*your knee/)).toBeTruthy();
  expect(screen.queryByText('Start the check')).toBeNull(); await press('a-continue'); expect(onDone).toHaveBeenCalledTimes(1);
  await cleanup(); await mount({ place: 'settings', injury, saved: notes }); expect(has('a-held')).toBe(true);
  await press('a-note-push-up'); expect(has('screen-baseline-review')).toBe(true); await press('a-note-sit-stand'); expect(has('a-again')).toBe(false);
});

test('pain or feeling unsteady on the page blocks another go before it is saved, and correcting it allows one', async () => {
  const { writes } = await mount({ saved: notes }); await press('a-note-sit-stand'); expect(has('a-again')).toBe(true);
  for (const stop of ['a-pain-new', 'a-pain-unsure', 'a-pain-familiar', 'a-stop-unsteady', 'a-stop-pain']) {
    await press(stop); expect(has('a-again')).toBe(false); await press('a-pain-none'); await press('a-stop-chose'); expect(has('a-again')).toBe(true);
  }
  // Going back keeps the pain that was just reported, so the notes can't offer another go either.
  await press('a-pain-new'); await press('a-back'); expect(writes.at(-1)!.steps['sit-stand']).toMatchObject({ pain: 'new' }); expect(has('a-pain-stop')).toBe(true);
  expect(has('a-note-squat-front')).toBe(false); await press('a-note-push-up'); expect(has('screen-baseline-review')).toBe(true);
  await press('a-note-sit-stand'); await press('a-pain-none'); await press('a-continue'); expect(has('a-pain-stop')).toBe(false); expect(has('a-note-squat-front')).toBe(true);
});

test('an interrupted hold offers another go only while no pain is on the page, and pain cannot be skipped away', async () => {
  const { writes } = await mount(); await openPart('Side plank, left side'); await press('a-begin'); await pass(15); await leaveApp();
  expect(screen.getByText('Start again')).toBeTruthy(); expect(has('a-skip')).toBe(true);
  await press('a-pain-new'); expect(screen.queryByText('Start again')).toBeNull(); expect(has('a-skip')).toBe(false);
  await press('a-pain-new'); expect(screen.getByText('Start again')).toBeTruthy();
  await press('a-pain-unsure'); await press('a-unwell'); await press('a-footer-secondary');
  expect(writes.at(-1)!.steps['side-hold-left']).toMatchObject({ pain: 'unsure', interrupted: true }); expect(has('a-pain-stop')).toBe(true);
  await press('a-note-side-hold-right'); expect(has('screen-baseline-review')).toBe(true);
});

test('a second standing squat is not offered after an unsteady first one', async () => {
  const { writes } = await mount({ saved: notes }); await press('a-note-squat-front'); expect(screen.getByText('Extra')).toBeTruthy();
  await press('a-begin'); await press('a-add-one'); await press('a-stop'); await press('a-pain-none'); await press('a-stop-unsteady'); await press('a-continue');
  expect(writes.at(-1)!.steps['squat-front']).toMatchObject({ amount: 1, stop: 'unsteady' }); expect(has('a-note-squat-front')).toBe(true); expect(has('a-note-squat-side')).toBe(false);
  await press('a-note-squat-front'); expect(has('a-again')).toBe(false); await press('a-stop-chose'); expect(has('a-again')).toBe(true); await press('a-continue'); expect(has('a-note-squat-side')).toBe(true);
});

test('deleting the notes does not undo a stop from this visit or the question before a plan', async () => {
  const { clear, onDone, writes } = await mount({ saved: withWarning(notes, 'near_fainting_now', DAY) }); await press('a-delete-notes'); await act(async () => undefined);
  expect(clear).toHaveBeenCalledTimes(1); expect(has('a-ended')).toBe(true); expect(screen.queryByText('Start the check')).toBeNull();
  await press('a-continue'); expect(onDone).toHaveBeenCalledWith({ injury: { areas: ['other'], worsening: null, note: '', skipped: false }, background: null }); expect(writes).toEqual([]);
});

test('without a stopping point the person decides, up to the longest time that can be saved', async () => {
  const { writes } = await mount({ protocol: startingCheck({ ...DRAFT_LIMITS, holdStopsAt: null, mostSeconds: 40 }) }); await openPart('Side plank, left side');
  expect(screen.queryByText(/We’ll stop you/)).toBeNull(); await press('a-begin'); await pass(45); expect(screen.getByText('Hold')).toBeTruthy();
  await pass(10); expect(amount()).toBe('Seconds held, 40'); await press('a-continue'); expect(writes.at(-1)!.steps['side-hold-left']).toMatchObject({ amount: 40, source: 'timer' });
});

const PARTS = ['sit-stand', 'push-up', 'side-hold-left', 'side-hold-right'] as const;
/** No part that is not done yet opens from the notes. */
const nothingOpens = async () => { for (const id of PARTS) { await press(`a-note-${id}`); expect(has('screen-baseline-setup')).toBe(false); if (has('screen-baseline-after')) { expect(has('a-again')).toBe(false); await press('a-back'); } } };

test('a warning sign is saved the moment it is picked, so going back or closing the app can’t lose it', async () => {
  const { writes, onDone } = await mount(); await press('a-continue'); await press('a-unwell'); await press('a-warning-chest_pain_or_pressure');
  const closed = writes.at(-1)!; expect(closed.warnings).toEqual(['chest_pain_or_pressure']); expect(has('a-footer-secondary')).toBe(false);
  await press('a-back'); expect(has('a-stopped')).toBe(true); await nothingOpens();
  await press('a-continue'); expect(onDone).toHaveBeenCalledWith({ injury: { areas: ['other'], worsening: null, note: '', skipped: false }, background: null });
  await cleanup();
  const reopened = await mount({ saved: closed }); expect(has('a-stopped')).toBe(true); await nothingOpens();
  await press('a-continue'); expect(reopened.onDone).toHaveBeenCalledWith({ injury: { areas: ['other'], worsening: null, note: '', skipped: false }, background: null });
});

test('new pain is saved the moment it is picked, and so is correcting it', async () => {
  const { writes } = await mount(); await press('a-continue'); await press('a-begin'); await press('a-add-one'); await press('a-stop'); expect(writes).toEqual([]);
  await press('a-pain-new'); await press('a-pain-at-knee'); const closed = writes.at(-1)!;
  expect(closed.steps['sit-stand']).toMatchObject({ amount: 1, pain: 'new', painAreas: ['knee'] });
  await press('a-pain-none'); expect(writes.at(-1)!.steps['sit-stand']).toMatchObject({ amount: 1, pain: 'none', painAreas: [] });
  await cleanup(); await mount({ saved: closed }); expect(has('a-pain-stop')).toBe(true); await nothingOpens();
});

test('feeling unwell keeps what was already done', async () => {
  const counting = await mount(); await press('a-continue'); await press('a-begin'); await press('a-add-one'); await press('a-add-one'); await press('a-footer-secondary');
  expect(counting.writes.at(-1)!.steps['sit-stand']).toMatchObject({ amount: 2, source: 'counted', pain: null, stop: null }); await cleanup();
  const answering = await mount(); await press('a-continue'); await press('a-begin'); await press('a-add-one'); await press('a-stop'); await press('a-effort-hard'); await press('a-unwell');
  await press('a-warning-worsening'); expect(answering.writes.at(-1)).toMatchObject({ warnings: ['worsening'], steps: { 'sit-stand': { amount: 1, effort: 'hard' } } });
});

test('deleting the notes forgets the area, but reopening the question never clears the stop', async () => {
  let kept: Baseline | null = withStep(notes, 'push-up', { ...emptyResult('wall'), pain: 'new', painAreas: ['shoulder'] }, DAY);
  let status: CheckStatus = { pending: false, ended: false };
  const store: BaselineStore = { load: async () => ({ notes: kept, ...status }), save: async (_, next) => { kept = next; },
    begin: async () => {}, finish: async () => {}, confirmInjury: async () => {}, clear: async () => {},
    deleteNotes: async (_, next) => { kept = null; status = next; } };
  await mount({ store }); await press('a-delete-notes'); await act(async () => undefined); expect(kept).toBeNull(); await press('a-back'); await cleanup();
  const back = await mount({ store }); expect(has('a-ended')).toBe(true); expect(screen.queryByText('Start the check')).toBeNull();
  const followUp = { injury: { areas: ['other'], worsening: null, note: '', skipped: false }, background: null };
  await press('a-continue'); expect(back.onDone).toHaveBeenCalledWith(followUp); await cleanup();
  const later = await mount({ store }); expect(has('a-ended')).toBe(true); await press('a-continue'); expect(later.onDone).toHaveBeenCalledWith(followUp);
});

test('without a stated age of 18 or over nobody is asked to exercise, in setup or Settings, and notes can still be read and deleted', async () => {
  for (const age of [null, 17]) for (const place of ['setup', 'settings'] as const) {
    const first = await mount({ age, place }); expect(has('a-adults-only')).toBe(true); expect(screen.queryByText('Start the check')).toBeNull(); expect(screen.queryByText(/Four short parts/)).toBeNull();
    await press('a-continue'); expect(first.onDone).toHaveBeenCalledWith({ injury: null, background: null }); await cleanup();
    const saved = await mount({ age, place, saved: notes }); expect(has('a-adults-only')).toBe(true); expect(has('a-note-squat-side')).toBe(false); await nothingOpens();
    await press('a-delete-notes'); expect(saved.clear).toHaveBeenCalled(); await cleanup();
  }
});

test('where the effort was felt is its own answer, shown in the notes, and never contradicts itself', async () => {
  const { writes } = await mount(); await press('a-continue'); await press('a-begin'); await press('a-add-one'); await press('a-stop');
  await press('a-effort-at-front_thighs'); await press('a-effort-at-nothing'); await press('a-effort-at-buttocks'); await press('a-effort-at-elsewhere'); await press('a-felt-muscles'); await press('a-felt-nothing');
  expect(has('a-effort-at-chest')).toBe(false); expect(has('a-pain-at-knee')).toBe(false); await press('a-continue');
  expect(writes.at(-1)!.steps['sit-stand']).toMatchObject({ sensation: ['nothing'], effortAt: ['buttocks', 'elsewhere'], pain: null, painAreas: [] });
  await cleanup(); await mount({ saved: writes.at(-1)! }); expect(screen.getByText('From a chair\nFelt: not much\nEffort felt: buttocks, somewhere else')).toBeTruthy();
});

test('a countdown note does not follow the person to the next part', async () => {
  await mount(); await openPart('Side plank, left side'); await press('a-begin'); await pass(2); await leaveApp(); expect(has('a-countdown-stopped')).toBe(true);
  await press('a-skip'); expect(screen.getByText('Side plank, right side')).toBeTruthy(); expect(has('a-countdown-stopped')).toBe(false);
});
