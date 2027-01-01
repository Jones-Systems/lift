const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const ts = require('typescript');
const { transpileCached } = require('../../../integration/tests/fixtures/transpile-cache.cjs');

const options = { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX };
const compiled = new Map();
function source(relative, name = '') {
  const file = resolve(__dirname, '..', relative), key = `${file}:${name}`;
  if (!compiled.has(key)) {
    const text = readFileSync(file, 'utf8');
    const ast = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
    const functions = ast.statements.filter(node => ts.isFunctionDeclaration(node) && node.name?.text === name);
    if (name) assert.equal(functions.length, 1, `One actual ${name} declaration exists`);
    compiled.set(key, transpileCached(ts, file, name ? functions[0].getText(ast) : text, options));
  }
  return compiled.get(key);
}
const unexpected = name => { throw new Error(`Unexpected runtime import: ${name}`); };
function load(relative, requireModule) {
  const module = { exports: {} };
  new Function('require', 'module', 'exports', source(relative))(requireModule, module, module.exports);
  return module.exports;
}
const jsx = { jsx: (type, props) => ({ type, props }), jsxs: (type, props) => ({ type, props }), Fragment: 'Fragment' };
function actualFunction(relative, name, dependencies) {
  // Expose unchanged source declarations only in memory; no production export or copied controller is added.
  return new Function(...Object.keys(dependencies), 'require', 'exports', `${source(relative, name)}\nreturn ${name};`)(
    ...Object.values(dependencies), name => name === 'react/jsx-runtime' ? jsx : unexpected(name), {});
}
const { ApiError } = load('../../api/transport.ts', unexpected);
const model = load('model.ts', name => name === '../../api/client' ? { ApiError }
  : name === '../cues/CuesScreen' ? { normalizeCues: unexpected } : unexpected(name));
const copy = load('copy.ts', unexpected);
const dates = load('../schedule/dates.ts', unexpected);
const scheduleCopy = load('../schedule/copy.ts', unexpected);
const today = load('../schedule/today.ts', name => name === './dates' ? dates : name === './copy' ? scheduleCopy : unexpected(name));
const hubCopy = load('hubCopy.ts', unexpected);
const resumeFeedback = load('ResumeFeedback.tsx', name => name === 'react/jsx-runtime' ? jsx : name === '../shared/ui' ? { Notice: 'Notice' }
  : name === './copy' ? copy : name === './hubCopy' ? hubCopy : unexpected(name));
const { IDLE } = resumeFeedback;
const { decodePlan } = load('../../api/trainingCodec.ts', name => name === './transport' ? { ApiError } : unexpected(name));
const helpers = {};
for (const name of ['isSourcePlan', 'isSourceSession', 'sourceUnavailable', 'legacyHistory', 'legacyStats', 'legacyDetail', 'freezePlan']) {
  helpers[name] = actualFunction('TrainingSlot.tsx', name, { ...helpers, decodePlan });
}
const ui = Object.fromEntries(['View', 'Screen', 'Nav', 'Txt', 'Gutter', 'Title', 'Section', 'ErrorNotice', 'LoadingSkeleton',
  'SessionSummary', 'PrimaryAction', 'PlainAction', 'Choices', 'ChoiceRow', 'Notice'].map(name => [name, name]));
// The default theme has no variant overrides (`variantTheme` is null there), so the Resume action keeps its own colours.
const WorkoutStartScreen = actualFunction('screens.tsx', 'WorkoutStartScreen', { ...ui, ...model, ...copy, ...resumeFeedback, HC: hubCopy.HC,
  variantTheme: null, s: { targets: {} } });
const drain = () => new Promise(resolve => setImmediate(resolve));
const deferred = () => {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
};
const unknown = () => new ApiError(0, 'network_unavailable', 'Response lost', true);
const plan = id => ({ id, revision: 4, name: id, minutes: 30, archived: false,
  createdAt: '2026-10-01T00:00:00Z', updatedAt: '2026-10-01T00:00:00Z',
  items: [{ id: 'item-1', exerciseId: 'exercise-1', setTarget: 2, repMin: 6, repMax: 12, targetKg: 0 }] });
const session = (id, planId = 'plan-a') => ({ id, planId, revision: 1, status: 'active', startedAt: '2026-10-01T00:00:00Z', sets: [], planSnapshot: { name: id } });
function nodes(value) {
  if (!value || typeof value !== 'object') return [];
  if (Array.isArray(value)) return value.flatMap(nodes);
  return [...(value.type ? [value] : []), ...Object.values(value.props ?? {}).flatMap(nodes)];
}
function find(tree, predicate) {
  const node = nodes(tree).find(predicate); assert.ok(node, 'Expected native screen callback is present'); return node.props;
}

function fixture(startWorkout, accountId = 'account-1', extra = {}) {
  const calls = { start: [], history: 0, reload: 0, reads: [], capture: [], haptic: [], dock: [], openPlans: [], scheduleRefresh: 0 };
  const shell = { covered: false };
  const plans = [plan('plan-a'), plan('plan-b')];
  const slots = [], cleanups = []; let cursor = 0, key = 0, writes = 0;
  // Persistent hook slots and mount cleanup drive the actual callbacks; this is not a native renderer.
  const react = {
    useState(initial) { const index = cursor++; slots[index] ??= { value: typeof initial === 'function' ? initial() : initial };
      return [slots[index].value, next => { writes++; slots[index].value = typeof next === 'function' ? next(slots[index].value) : next; }]; },
    useRef(initial) { const index = cursor++; return slots[index] ??= { current: initial }; },
    useMemo: fn => fn(), useCallback: fn => fn,
    useEffect(effect) { const index = cursor++; if (!slots[index]) { slots[index] = true; cleanups.push(effect()); } },
  };
  const commands = load('../shared/commands.ts', name => name === 'react' ? react
    : name === '../../api/client' ? { ApiError, commandKey: () => `${accountId}-command-${++key}` } : unexpected(name));
  const feedback = load('useTrainingFeedback.ts', name => name === 'react' ? react
    : name === '../../api/transport' ? { ApiError }
    : name === '../../api/training-feedback' ? load('../../api/training-feedback.ts', name => name === './transport' ? { ApiError } : unexpected(name))
    : unexpected(name));
  const resources = {
    history: async () => { calls.history++; return { items: [session('existing-session')], nextBefore: null }; },
    stats: async () => ({ completedSessions: 0, confirmedSets: 0, repetitions: 0, volumeKg: 0, byExercise: [] }),
    workout: async id => { calls.reads.push(id); return extra.workout ? extra.workout(id) : session(id); },
    startWorkout: (value, commandKey) => {
      calls.start.push({ planId: value.id, expectedPlanRevision: value.revision, key: commandKey });
      return startWorkout(value, commandKey);
    },
  };
  resources.sourceTraining = async () => resources;
  const ctx = { resources, appMode: 'basic', account: { accountId, profile: { name: 'Owner' }, preferences: { loadUnit: 'kg' } },
    plans, storedPlans: plans, sessionGeneration: accountId, isCurrentSession: () => true, activePlan: plans[0], exercises: [], reload: async () => { calls.reload++; },
    openPlans: from => { calls.openPlans.push(from); }, openSettings: () => undefined, openCues: () => undefined, openPlan: () => undefined,
    ...(extra.schedule ? { schedule: { refresh: async () => { calls.scheduleRefresh++; } } } : {}) };
  const scheduleSnapshot = { view: { status: 'error', error: today.SCHEDULE_UNSUPPORTED }, command: null, busy: false };
  const TrainingHome = actualFunction('TrainingSlot.tsx', 'TrainingHome', { ...react, ...model, ...helpers, decodePlan, useCommandKey: commands.useCommandKey,
    ...feedback,
    useSafeAreaInsets: () => ({ bottom: 0 }), View: 'View', TabBar: 'TabBar', TodayScreen: 'TodayScreen', WorkoutStartScreen,
    HistoryScreen: 'HistoryScreen', SessionDetailScreen: 'SessionDetailScreen', CoachHub: 'CoachHub', WeekScreen: 'WeekScreen',
    FinishRecap: 'FinishRecap', RescheduleSheet: 'RescheduleSheet', ShellStack: 'ShellStack', TabTransition: 'TabTransition',
    StatsScreen: 'StatsScreen', Notice: 'Notice', ActiveSourceWorkout: 'ActiveSourceWorkout', ActiveWorkout: 'ActiveWorkout', s: { fill: {}, hidden: {} },
    // Foundation, shell and schedule seams: the real pure functions where they exist, recorders where they would touch native code.
    IDLE, resolveToday: today.resolveToday, restoreReceipt: today.restoreReceipt, trainingErrorCopy: copy.trainingErrorCopy,
    coachSummaries: () => ({ weekSummary: '', equipmentSummary: '', coachStyle: '' }),
    haptic: kind => { calls.haptic.push(kind); }, focusAccessibility: () => true,
    useToast: () => ({ show: () => 'toast' }), useContinuity: () => ({ capture: async id => { calls.capture.push(id); return true; }, clear: () => undefined }),
    useHomeCovered: () => shell.covered, useDockReporter: () => height => { calls.dock.push(height); },
    useSchedule: () => scheduleSnapshot, useReceiptAfterDismiss: () => ({ hold: () => undefined, release: () => undefined }),
    showScheduleReceipt: () => undefined, showScheduleOutcome: () => undefined, showScheduleUnknown: () => undefined,
    landingFor: () => null, ScheduleLandingProvider: 'ScheduleLandingProvider', movementPortsFor: () => null });
  const read = () => { cursor = 0; return TrainingHome(ctx); };
  const start = () => find(read(), node => node.type === WorkoutStartScreen);
  const bar = () => find(read(), node => node.type === 'TabBar');
  return { calls, plans, ctx, read, start, writes: () => writes, shell, bar, tab: () => bar().current,
    selectTab: id => bar().onSelect(id), screen: type => find(read(), node => node.type === type),
    has: type => nodes(read()).some(node => node.type === type),
    action: () => find(WorkoutStartScreen(start()), node => node.props.captureId === 'a-start'),
    // Start is direct on Today now; the Workout tab is the weekday-independent way to reach the plain Start screen.
    async open() { read(); await drain(); bar().onSelect('workout'); },
    unmount() { cleanups.forEach(cleanup => cleanup?.()); },
  };
}

test('unknown start cannot be replaced when Resume and the plain Start action are present', async () => {
  const f = fixture(async () => { throw unknown(); }); await f.open();
  const staleStart = f.start().onStart; staleStart(f.plans[0]); await drain();
  const original = f.start().start;
  assert.equal(f.action().disabled, true, 'The actual resume-present Start action is disabled while unknown');
  f.start().onSelect(f.plans[1].id); staleStart(f.plans[1]); f.start().onStart(f.plans[1]); await drain();
  assert.equal(f.calls.start.length, 1); assert.deepEqual(f.start().start, original); f.unmount();
});

test('unknown start keeps its original key and revision after later 422/500 retry rejection', async () => {
  for (const status of [422, 500]) {
    let attempts = 0;
    const f = fixture(async () => {
      if (++attempts === 1) throw unknown();
      if (attempts === 2) throw new ApiError(status, 'rejected_retry', 'Rejected retry');
      return session('saved-session');
    });
    await f.open(); const staleStart = f.start().onStart; staleStart(f.plans[0]); await drain();
    const first = f.calls.start[0]; f.ctx.plans[0] = { ...f.plans[0], revision: 9 };
    f.start().onRetryStart(); await drain();
    assert.equal(f.start().start.state.status, 'unknown'); assert.equal(f.start().start.key, first.key);
    staleStart(f.plans[1]); await drain(); assert.equal(f.calls.start.length, 2);
    f.start().onRetryStart(); await drain();
    assert.deepEqual(f.calls.start, [first, first, first]);
    assert.equal(find(f.read(), node => node.type === 'ActiveWorkout').initial.id, 'saved-session'); f.unmount();
  }
});

test('synchronous stale start and retry callbacks allow only one live request', async () => {
  for (const retrying of [false, true]) {
    const pending = deferred(); let attempts = 0;
    const f = fixture(() => retrying && ++attempts === 1 ? Promise.reject(unknown()) : pending.promise);
    await f.open(); const start = f.start().onStart;
    if (retrying) { start(f.plans[0]); await drain(); }
    const invoke = retrying ? f.start().onRetryStart : () => start(f.plans[0]);
    invoke(); invoke(); f.start().onStart(f.plans[1]); await drain();
    try { assert.equal(f.calls.start.length, retrying ? 2 : 1); }
    finally { pending.resolve(session('saved-session')); await drain(); f.unmount(); }
  }
});

test('definite first start rejection permits a new plan and fresh command key', async () => {
  let attempts = 0;
  const f = fixture(async () => {
    if (++attempts === 1) throw new ApiError(422, 'invalid_plan', 'Rejected');
    return session('new-session');
  });
  await f.open(); f.start().onStart(f.plans[0]); await drain();
  assert.equal(f.start().start.state.status, 'failed'); assert.equal(f.action().disabled, false);
  f.start().onStart(f.plans[1]); await drain();
  assert.deepEqual(f.calls.start.map(call => call.planId), ['plan-a', 'plan-b']);
  assert.notEqual(f.calls.start[0].key, f.calls.start[1].key);
  assert.equal(find(f.read(), node => node.type === 'ActiveWorkout').initial.id, 'new-session'); f.unmount();
});

test('unmounted account callbacks neither dispatch nor update while a new account starts separately', async () => {
  for (const uncertain of [false, true]) {
    const pending = deferred();
    const old = fixture(() => uncertain ? Promise.reject(unknown()) : pending.promise, 'old-account');
    await old.open(); const staleStart = old.start().onStart; staleStart(old.plans[0]); await drain();
    const staleRetry = old.start().onRetryStart; old.unmount(); const writes = old.writes();
    const fresh = fixture(async () => session('new-account-session'), 'new-account');
    await fresh.open(); fresh.start().onStart(fresh.plans[1]); await drain();
    pending.resolve(session('old-account-session')); await drain();
    staleStart(old.plans[1]); if (uncertain) staleRetry(); await drain();
    assert.equal(old.calls.start.length, 1); assert.equal(old.writes(), writes);
    assert.equal(fresh.calls.start.length, 1);
    assert.equal(find(fresh.read(), node => node.type === 'ActiveWorkout').initial.id, 'new-account-session'); fresh.unmount();
  }
});

/* ---------------- Resume, recap, tab selection and presentation (D3 §5.3 / §5.4, handoff §7.1) ---------------- */

const completed = (id, extra = {}) => ({ ...session(id), status: 'completed', completedAt: '2026-10-01T00:30:00Z', ...extra });
// A started workout leaves the Workout tab with one mounted active session.
async function started(extra = {}, id = 'open-session') {
  const f = fixture(async () => session(id), 'account-1', extra);
  await f.open(); f.start().onStart(f.plans[0]); await drain();
  assert.equal(f.tab(), 'workout'); assert.equal(f.screen('ActiveWorkout').initial.id, id);
  return f;
}

test('(a) resuming the open workout from another tab only switches to it and reads nothing', async () => {
  const f = await started();
  f.selectTab('today'); await drain(); assert.equal(f.tab(), 'today');
  const reads = f.calls.reads.length, capturesBefore = f.calls.capture.length;
  f.screen('TodayScreen').onResume(session('open-session')); await drain();
  assert.equal(f.tab(), 'workout', 'The mounted workout is shown again');
  assert.equal(f.calls.reads.length, reads, 'No fresh read for an already mounted session');
  assert.equal(f.calls.capture.length, capturesBefore, 'The Today card never flies on a same-id tab switch');
  assert.equal(f.screen('ActiveWorkout').initial.id, 'open-session'); f.unmount();
});

test('(b) resuming a different workout while one is open is blocked inline and does not read or switch', async () => {
  const f = await started();
  f.selectTab('today'); await drain();
  const reads = f.calls.reads.length;
  f.screen('TodayScreen').onResume(session('another-session')); await drain();
  assert.equal(f.calls.reads.length, reads);
  assert.deepEqual(f.screen('TodayScreen').resume, { status: 'blocked', id: 'another-session', openId: 'open-session' });
  assert.equal(f.tab(), 'today');
  f.screen('TodayScreen').onGoToWorkout(); assert.equal(f.tab(), 'workout');
  assert.equal(f.screen('ActiveWorkout').initial.id, 'open-session', 'The open workout is untouched'); f.unmount();
});

test('(c) a cold resume that fails shows the error inline and Try again reads again and opens it', async () => {
  let attempts = 0;
  const f = fixture(async () => session('unused'), 'account-1', {
    workout: async id => { if (++attempts === 1) throw new ApiError(503, 'unavailable', 'Unavailable'); return session(id); },
  });
  f.read(); await drain();
  f.screen('TodayScreen').onResume(session('existing-session')); await drain();
  const failedState = f.screen('TodayScreen').resume;
  assert.equal(failedState.status, 'error'); assert.equal(failedState.id, 'existing-session'); assert.equal(failedState.error.status, 503);
  assert.equal(f.tab(), 'today', 'A failed cold resume stays on the object that was pressed');
  f.screen('TodayScreen').onResume(session('existing-session')); await drain();
  assert.deepEqual(f.calls.reads, ['existing-session', 'existing-session']);
  assert.equal(f.tab(), 'workout'); assert.equal(f.screen('ActiveWorkout').initial.id, 'existing-session');
  assert.equal(f.has('WorkoutStartScreen'), false);
  f.unmount();
});

test('(d) a cold resume rejected with 401 returns to idle and asks the shell to reload', async () => {
  const f = fixture(async () => session('unused'), 'account-1', { workout: async () => { throw new ApiError(401, 'unauthenticated', 'Sign in'); } });
  f.read(); await drain();
  f.screen('TodayScreen').onResume(session('existing-session')); await drain();
  assert.deepEqual(f.screen('TodayScreen').resume, { status: 'idle' }); assert.equal(f.calls.reload, 1); f.unmount();
});

test('a cold resume flies the Today card once; the pending state shows while it reads', async () => {
  const pending = deferred();
  const f = fixture(async () => session('unused'), 'account-1', { workout: () => pending.promise });
  f.read(); await drain();
  f.screen('TodayScreen').onResume(session('existing-session', 'plan-b'));
  assert.deepEqual(f.screen('TodayScreen').resume, { status: 'pending', id: 'existing-session' });
  assert.deepEqual(f.calls.capture, ['today-workout:plan-b']);
  f.screen('TodayScreen').onResume(session('existing-session', 'plan-b')); await drain();
  assert.equal(f.calls.reads.length, 1, 'A second press while reading is ignored');
  pending.resolve(session('existing-session', 'plan-b')); await drain();
  assert.equal(f.tab(), 'workout'); assert.equal(f.screen('ActiveWorkout').initial.id, 'existing-session');
  assert.equal(f.has('TodayScreen'), false); f.selectTab('today'); await drain();
  assert.deepEqual(f.screen('TodayScreen').resume, { status: 'idle' }, 'Idle once displayed'); f.unmount();
});

test('Start on Today captures the card only when the start proceeds', async () => {
  const f = fixture(async () => session('new-session'));
  f.read(); await drain();
  f.screen('TodayScreen').onStart(f.plans[0]); await drain();
  assert.deepEqual(f.calls.capture, ['today-workout:plan-a']);
  f.selectTab('today'); await drain();
  f.screen('TodayScreen').onStart(f.plans[1]); await drain();
  assert.deepEqual(f.calls.capture, ['today-workout:plan-a'], 'A second start is refused while a workout is open, so nothing flies');
  assert.equal(f.calls.start.length, 1); f.unmount();
});

test('(e) finishing a legacy workout opens a receipt-seeded recap and reconciles in place', async () => {
  const fresh = completed('open-session', { revision: 3 });
  const f = await started({ workout: async () => fresh, schedule: true });
  const done = completed('open-session');
  f.screen('ActiveWorkout').onCompleted(done);
  assert.equal(f.tab(), 'progress'); assert.equal(f.has('ActiveWorkout'), false);
  const recap = f.screen('FinishRecap');
  assert.equal(recap.session, done, 'The recap is seeded from the receipt, never a spinner');
  assert.equal(f.has('SessionDetailScreen'), false);
  assert.equal(f.calls.scheduleRefresh, 1, 'The schedule is asked for the day it just finished');
  await drain();
  assert.equal(f.screen('FinishRecap').session, fresh, 'The readback replaces the receipt in place');
  f.unmount();
});

test('(e) a failed readback keeps the receipt and the recap stays on screen', async () => {
  const f = await started({ workout: async () => { throw new ApiError(503, 'unavailable', 'Unavailable'); } });
  const done = completed('open-session');
  f.screen('ActiveWorkout').onCompleted(done); await drain();
  assert.equal(f.screen('FinishRecap').session, done); f.unmount();
});

test('(f) leaving Progress while the recap is on top turns it into the plain session so it never replays', async () => {
  const f = await started();
  f.screen('ActiveWorkout').onCompleted(completed('open-session')); await drain();
  assert.equal(f.has('FinishRecap'), true);
  f.selectTab('today'); await drain();
  f.selectTab('progress'); await drain();
  assert.equal(f.has('FinishRecap'), false); const detail = f.screen('SessionDetailScreen');
  assert.equal(detail.backLabel, 'Progress'); assert.equal(detail.session.status, 'ready'); f.unmount();
});

test('recap actions: View workout shows the session, Back pops to Progress, This week goes to Today without a schedule controller', async () => {
  const f = await started();
  f.screen('ActiveWorkout').onCompleted(completed('open-session')); await drain();
  f.screen('FinishRecap').onViewWorkout(); await drain();
  assert.equal(f.screen('SessionDetailScreen').backLabel, 'Progress'); assert.equal(f.screen('SessionDetailScreen').session.status, 'ready');
  f.screen('SessionDetailScreen').onBack(); await drain(); assert.equal(f.has('StatsScreen'), true);
  f.screen('StatsScreen'); f.unmount();

  const g = await started();
  g.screen('ActiveWorkout').onCompleted(completed('open-session')); await drain();
  g.screen('FinishRecap').onThisWeek(); await drain();
  assert.equal(g.tab(), 'today'); assert.equal(g.has('FinishRecap'), false); g.unmount();
});

test('recap This week opens the Plan tab when a schedule controller exists', async () => {
  const f = await started({ schedule: true });
  f.screen('ActiveWorkout').onCompleted(completed('open-session')); await drain();
  f.screen('FinishRecap').onThisWeek(); await drain();
  assert.equal(f.tab(), 'plan'); assert.equal(f.has('WeekScreen'), true);
  assert.deepEqual(f.calls.openPlans, []);
  f.selectTab('progress'); await drain();
  assert.equal(f.has('FinishRecap'), false, 'The recap does not come back'); assert.equal(f.has('StatsScreen'), true); f.unmount();
});

test('Plan without a schedule controller keeps the old behavior: the plans list opens and the tab does not change', async () => {
  const f = fixture(async () => session('s')); f.read(); await drain();
  f.selectTab('plan'); await drain();
  assert.deepEqual(f.calls.openPlans, ['Plan']); assert.equal(f.tab(), 'today'); assert.equal(f.has('WeekScreen'), false); f.unmount();
});

test('selecting tabs: a selection haptic only when the tab changes, refresh on Today/Progress/Plan, re-tap pops Progress to its root', async () => {
  const f = fixture(async () => session('s'), 'account-1', { schedule: true }); f.read(); await drain();
  const history = f.calls.history;
  f.selectTab('today'); assert.deepEqual(f.calls.haptic, [], 'Re-tapping the current tab is silent');
  f.selectTab('plan'); assert.deepEqual(f.calls.haptic, ['selection']); assert.equal(f.calls.scheduleRefresh, 1);
  f.selectTab('coach'); assert.equal(f.has('CoachHub'), true); assert.equal(f.calls.scheduleRefresh, 1);
  f.selectTab('progress'); await drain(); assert.equal(f.calls.history, history + 1);
  f.screen('StatsScreen').onOpenHistory(); await drain(); assert.equal(f.has('HistoryScreen'), true);
  f.selectTab('progress'); await drain(); assert.equal(f.has('StatsScreen'), true, 'Re-tapping Progress pops to its root');
  f.selectTab('today'); await drain(); assert.equal(f.calls.scheduleRefresh, 2); assert.equal(f.calls.haptic.length, 4); f.unmount();
});

test('the workout is presented only while it is shown and no shell route covers Home, and it gets its continuity id', async () => {
  const f = await started();
  assert.equal(f.screen('ActiveWorkout').presented, true);
  assert.equal(f.screen('ActiveWorkout').continuityId, 'today-workout:plan-a');
  f.shell.covered = true; assert.equal(f.screen('ActiveWorkout').presented, false, 'A shell route over Home silences the workout');
  f.shell.covered = false; f.selectTab('coach'); assert.equal(f.screen('ActiveWorkout').presented, false, 'Hidden behind another tab');
  assert.equal(f.has('CoachHub'), true); f.selectTab('workout'); assert.equal(f.screen('ActiveWorkout').presented, true); f.unmount();
});
