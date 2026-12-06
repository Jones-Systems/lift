const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const ts = require('typescript');

function load(file, resolve) {
  const compiled = ts.transpileModule(readFileSync(join(__dirname, '..', file), 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  }).outputText;
  const mod = { exports: {} };
  new Function('require', 'module', 'exports', compiled)(resolve, mod, mod.exports);
  return mod.exports;
}
const none = name => { throw new Error(`unexpected import ${name}`); };
const dates = load('dates.ts', none);
const { SC } = load('copy.ts', none);
const preview = load('preview.ts', name => { assert.equal(name, './dates'); return dates; });
const today = load('today.ts', name => {
  if (name === './dates') return dates;
  if (name === './copy') return { SC };
  throw new Error(`unexpected import ${name}`);
});

// Today is Wednesday 9 December 2026 in the schedule's zone.
const TODAY = '2026-12-09';
const plan = (id, name) => ({ id, name, revision: 1, archived: false, items: [] });
const PLANS = [plan('pa', 'Full body A'), plan('pb', 'Full body B'), plan('pc', 'Upper')];
const sd = (date, planId, status = 'planned', extra = {}) => ({ date, planId,
  planName: PLANS.find(entry => entry.id === planId).name, status, ...extra });
const week = (overrides = {}) => ({ revision: 7, derived: false, zone: 'America/New_York', today: TODAY,
  template: [{ weekday: 1, planId: 'pa' }, { weekday: 3, planId: 'pb', time: { kind: 'evening' } }, { weekday: 5, planId: 'pc' }],
  changes: [],
  days: [sd('2026-12-07', 'pa', 'done'), sd('2026-12-09', 'pb', 'planned', { time: { kind: 'evening' } }), sd('2026-12-11', 'pc'),
    sd('2026-12-14', 'pa'), sd('2026-12-16', 'pb', 'planned', { time: { kind: 'evening' } }), sd('2026-12-18', 'pc'), sd('2026-12-21', 'pa')],
  ...overrides });
const ready = value => ({ status: 'ready', value, refreshing: false, refreshError: null });
const input = (overrides = {}) => ({ view: ready(week()), legacyPlans: PLANS, activePlan: PLANS[0], active: null, ...overrides });
const failure = (code = 'network_error', status = 0) => ({ status, code, message: 'down', effectUnknown: false });

test('Today resolves from the schedule in the schedule zone, in the documented order', () => {
  const session = { id: 's1', planId: 'pb' };
  assert.deepEqual(today.resolveToday(input({ active: session })), { kind: 'active', session }, 'an active session wins over everything');
  assert.deepEqual(today.resolveToday(input({ active: session, view: { status: 'loading' } })), { kind: 'active', session });
  assert.deepEqual(today.resolveToday(input({ view: { status: 'loading' } })), { kind: 'loading' });

  const scheduled = today.resolveToday(input());
  assert.equal(scheduled.kind, 'scheduled');
  assert.equal(scheduled.day.planId, 'pb');
  assert.equal(scheduled.plan, PLANS[1], 'the plan comes from the legacy plan list by id');
  assert.equal(scheduled.next.date, '2026-12-11', 'the next planned day after today');

  const unknownPlan = today.resolveToday(input({ legacyPlans: [PLANS[0]] }));
  assert.equal(unknownPlan.kind, 'scheduled');
  assert.equal(unknownPlan.plan, null, 'a scheduled plan the client has not loaded is null, never a guess');
});

test('Today picks the earliest session when several share the date, and planned beats done beats skipped', () => {
  const days = [sd(TODAY, 'pa', 'planned', { time: { kind: 'evening' } }), sd(TODAY, 'pb', 'planned', { time: { kind: 'exact', at: '06:30' } }),
    sd(TODAY, 'pc', 'planned')];
  assert.equal(today.resolveToday(input({ view: ready(week({ days })) })).day.planId, 'pb', 'exact times come first');
  const bands = [sd(TODAY, 'pa', 'planned', { time: { kind: 'evening' } }), sd(TODAY, 'pb', 'planned', { time: { kind: 'morning' } }), sd(TODAY, 'pc')];
  assert.equal(today.resolveToday(input({ view: ready(week({ days: bands })) })).day.planId, 'pb', 'morning before evening before any time');
  const mixed = [sd(TODAY, 'pa', 'skipped'), sd(TODAY, 'pb', 'done'), sd(TODAY, 'pc', 'planned')];
  assert.equal(today.resolveToday(input({ view: ready(week({ days: mixed })) })).kind, 'scheduled');
  assert.equal(today.resolveToday(input({ view: ready(week({ days: mixed.slice(0, 2) })) })).kind, 'done');
  assert.equal(today.primaryDay(mixed, TODAY).planId, 'pc');
  assert.equal(today.primaryDay(mixed.slice(0, 2), TODAY).status, 'done');
  assert.equal(today.primaryDay(mixed.slice(0, 1), TODAY).status, 'skipped');
  assert.equal(today.primaryDay(mixed, '2026-12-10'), null);
  const tied = [sd(TODAY, 'pa'), sd(TODAY, 'pb')];
  assert.equal(today.primaryDay(tied, TODAY).planId, 'pa', 'ties keep the server order');
});

test('done, skipped and rest are distinct cards, and a skip is restorable only while it is the latest change', () => {
  const done = today.resolveToday(input({ view: ready(week({ days: [sd(TODAY, 'pb', 'done'), sd('2026-12-11', 'pc')] })) }));
  assert.equal(done.kind, 'done');
  assert.equal(done.next.date, '2026-12-11');

  const skip = { id: 'k1', createdAt: 'x', kind: 'skip', fromDate: TODAY };
  const skippedDay = sd(TODAY, 'pb', 'skipped', { changeId: 'k1' });
  const restorable = today.resolveToday(input({ view: ready(week({ days: [skippedDay], changes: [skip] })) }));
  assert.equal(restorable.kind, 'skipped');
  assert.equal(restorable.restorable, true);
  const later = { id: 'k2', createdAt: 'x', kind: 'time', fromDate: '2026-12-11', time: { kind: 'morning' } };
  assert.equal(today.resolveToday(input({ view: ready(week({ days: [skippedDay], changes: [skip, later] })) })).restorable, false,
    'a newer change means Undo would not reverse the skip');
  assert.equal(today.resolveToday(input({ view: ready(week({ days: [skippedDay], changes: [] })) })).restorable, false);
  assert.equal(today.resolveToday(input({ view: ready(week({ days: [sd(TODAY, 'pb', 'skipped')], changes: [skip] })) })).restorable, false,
    'only the change that skipped this day counts');

  const rest = today.resolveToday(input({ view: ready(week({ days: [sd('2026-12-11', 'pc')] })) }));
  assert.deepEqual({ kind: rest.kind, templateEmpty: rest.templateEmpty, next: rest.next.date }, { kind: 'rest', templateEmpty: false, next: '2026-12-11' });
  const empty = today.resolveToday(input({ view: ready(week({ days: [], template: [] })), legacyPlans: [] }));
  assert.equal(empty.kind, 'noPlan', 'no template and no plans at all');
  const emptyWithPlans = today.resolveToday(input({ view: ready(week({ days: [], template: [] })), legacyPlans: PLANS }));
  assert.deepEqual({ kind: emptyWithPlans.kind, templateEmpty: emptyWithPlans.templateEmpty, next: emptyWithPlans.next }, { kind: 'rest', templateEmpty: true, next: null });
});

test('a schedule that failed to load falls back to the active plan, labelled, and never invents a day', () => {
  const error = failure('network_error');
  const fallback = today.resolveToday(input({ view: { status: 'error', error } }));
  assert.deepEqual(fallback, { kind: 'fallback', plan: PLANS[0], error });
  assert.deepEqual(today.resolveToday(input({ view: { status: 'error', error }, activePlan: null })), { kind: 'noPlan' });
  // A host without a schedule controller reports `schedule_unsupported`: the same fallback with no error line.
  assert.equal(today.isScheduleUnsupported(today.SCHEDULE_UNSUPPORTED), true);
  assert.equal(today.isScheduleUnsupported(error), false);
  assert.equal(today.SCHEDULE_UNSUPPORTED.code, 'schedule_unsupported');
  assert.equal(Object.isFrozen(today.SCHEDULE_UNSUPPORTED), true);
  assert.deepEqual(today.resolveToday(input({ view: { status: 'error', error: today.SCHEDULE_UNSUPPORTED } })), { kind: 'fallback', plan: PLANS[0], error: null });
  assert.deepEqual(today.resolveToday(input({ view: { status: 'error', error: today.SCHEDULE_UNSUPPORTED }, activePlan: null })), { kind: 'noPlan' });
  // A refresh error on an already loaded week keeps resolving from that week.
  const stale = { status: 'ready', value: week(), refreshing: false, refreshError: failure('network_error') };
  assert.equal(today.resolveToday(input({ view: stale })).kind, 'scheduled');
});

test('a selected day other than today previews read only when past and reschedulable when planned and ahead', () => {
  const view = week();
  const future = today.dayPreview(view, '2026-12-11', PLANS);
  assert.deepEqual({ kind: future.kind, isPast: future.isPast, reschedulable: future.reschedulable, plan: future.plan?.id }, { kind: 'preview', isPast: false, reschedulable: true, plan: 'pc' });
  const past = today.dayPreview(view, '2026-12-07', PLANS);
  assert.deepEqual({ isPast: past.isPast, reschedulable: past.reschedulable, status: past.day.status }, { isPast: true, reschedulable: false, status: 'done' });
  const free = today.dayPreview(view, '2026-12-10', PLANS);
  assert.deepEqual({ day: free.day, plan: free.plan, reschedulable: free.reschedulable, isPast: free.isPast }, { day: null, plan: null, reschedulable: false, isPast: false });
  const pastFree = today.dayPreview(view, '2026-12-08', PLANS);
  assert.deepEqual({ day: pastFree.day, isPast: pastFree.isPast }, { day: null, isPast: true });
  assert.equal(today.dayPreview(week({ days: [sd('2026-12-11', 'pc', 'skipped')] }), '2026-12-11', PLANS).reschedulable, false);
  assert.equal(today.dayPreview(view, TODAY, PLANS).isPast, false);
  assert.equal(today.dayPreview(view, TODAY, PLANS).reschedulable, true, 'today itself can still be rescheduled');
  assert.equal(today.dayPreview(view, '2026-12-11', []).plan, null);
});

test('the week strip is Monday to Sunday of today’s week with markers, moved flags and spoken labels', () => {
  const days = [sd('2026-12-07', 'pa', 'done'), sd('2026-12-09', 'pb', 'planned', { time: { kind: 'evening' } }),
    sd('2026-12-11', 'pc', 'skipped'), sd('2026-12-12', 'pa', 'planned', { movedFrom: '2026-12-10' })];
  const strip = today.weekStrip(week({ days }));
  assert.deepEqual(strip.map(cell => cell.date), ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13']);
  assert.deepEqual(strip.map(cell => cell.narrow), ['M', 'T', 'W', 'T', 'F', 'S', 'S']);
  assert.deepEqual(strip.map(cell => cell.dayNumber), ['7', '8', '9', '10', '11', '12', '13']);
  assert.deepEqual(strip.map(cell => cell.marker), ['done', 'none', 'planned', 'none', 'skipped', 'planned', 'none']);
  assert.deepEqual(strip.map(cell => cell.isToday), [false, false, true, false, false, false, false]);
  assert.deepEqual(strip.map(cell => cell.isPast), [true, true, false, false, false, false, false]);
  assert.deepEqual(strip.map(cell => cell.moved), [false, false, false, false, false, true, false]);
  assert.equal(strip[2].label, 'Wednesday, December 9, today, Full body B, planned, evening');
  assert.equal(strip[0].label, 'Monday, December 7, Full body A, done');
  assert.equal(strip[1].label, 'Tuesday, December 8, rest day');
  assert.equal(strip[4].label, 'Friday, December 11, Upper, skipped');
  assert.equal(strip[5].label, 'Saturday, December 12, Full body A, moved from Thursday');
  assert.equal(today.cellLabel('2026-12-09', TODAY, null), 'Wednesday, December 9, today, rest day');
  assert.equal(today.cellLabel('2026-12-10', TODAY, sd('2026-12-10', 'pa', 'planned', { time: { kind: 'exact', at: '18:30' } })),
    'Thursday, December 10, Full body A, planned, 6:30 pm');
  // On a Sunday the strip still starts on that week's Monday.
  const sunday = today.weekStrip(week({ today: '2026-12-13' }));
  assert.equal(sunday[0].date, '2026-12-07');
  assert.equal(sunday[6].isToday, true);
});

test('the Plan tab lists this week and next week, one row per session and a rest row for an empty date', () => {
  const days = [sd('2026-12-07', 'pa', 'done'), sd('2026-12-09', 'pb', 'planned', { time: { kind: 'evening' } }),
    sd('2026-12-09', 'pc', 'planned', { time: { kind: 'morning' } }), sd('2026-12-11', 'pc', 'skipped'), sd('2026-12-14', 'pa')];
  const [thisWeek, nextWeek] = today.weekSections(week({ days }));
  assert.deepEqual([thisWeek.title, thisWeek.range, nextWeek.title, nextWeek.range], ['This week', 'Dec 7–13', 'Next week', 'Dec 14–20']);
  assert.deepEqual(thisWeek.rows.map(row => `${row.date} ${row.day ? row.day.planId : '-'}`), [
    '2026-12-07 pa', '2026-12-08 -', '2026-12-09 pc', '2026-12-09 pb', '2026-12-10 -', '2026-12-11 pc', '2026-12-12 -', '2026-12-13 -'],
  'two sessions on one date make two rows, ordered by time, and empty dates make rest rows');
  assert.deepEqual(thisWeek.rows.map(row => row.reschedulable), [false, false, true, true, false, false, false, false]);
  assert.deepEqual(thisWeek.rows.map(row => row.isPast), [true, true, false, false, false, false, false, false]);
  assert.deepEqual(thisWeek.rows.map(row => row.isToday), [false, false, true, true, false, false, false, false]);
  assert.equal(nextWeek.rows.length, 7);
  assert.equal(nextWeek.rows[0].day.planId, 'pa');
  assert.equal(nextWeek.rows[0].reschedulable, true);
  assert.ok(nextWeek.rows.slice(1).every(row => row.day === null));
  const across = today.weekSections(week({ today: '2026-12-30' }));
  assert.deepEqual(across.map(section => section.range), ['Dec 28–Jan 3', 'Jan 4–10']);
});

test('weekday names, the schedule summary line and the Settings row', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7].map(today.weekdayShort), ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
  assert.deepEqual([1, 7].map(today.weekdayLong), ['Monday', 'Sunday']);
  assert.equal(today.weekdayShort(0), '');
  assert.equal(today.weekdayLong(8), '');
  assert.equal(today.weekdayOfDate('2026-12-09'), 'Wednesday');
  assert.equal(today.weekdaySummary([{ weekday: 5, planId: 'pc' }, { weekday: 1, planId: 'pa' }, { weekday: 3, planId: 'pb' }]), 'Mon, Wed, Fri');
  assert.equal(today.weekdaySummary([]), 'No days set');
  const prefs = { trainingDaysPerWeek: 4, sessionMinutes: 45 };
  assert.equal(today.scheduleRowValue(ready(week()), prefs), 'Mon, Wed, Fri · 45 min', 'the loaded week wins when it is ready');
  assert.equal(today.scheduleRowValue({ status: 'loading' }, prefs), '4 days · 45 min');
  assert.equal(today.scheduleRowValue({ status: 'error', error: failure() }, prefs), '4 days · 45 min');
});

test('change summaries use the final copy for every kind of write', () => {
  const view = week();
  const summarize = (change, extra = {}) => {
    const moved = preview.movedSessions(view.days, preview.applyPreview(view.days, change));
    return today.describeChange(view, { scope: 'once', change }, moved, extra);
  };
  assert.deepEqual(summarize({ kind: 'move', fromDate: '2026-12-09', toDate: '2026-12-10' }),
    { title: 'Moved to Thu, Dec 10', body: 'Full body B', undone: 'Back on Wed, Dec 9' });
  assert.deepEqual(summarize({ kind: 'move', fromDate: '2026-12-09', toDate: '2026-12-10', time: { kind: 'evening' } }),
    { title: 'Moved to Thu, Dec 10', body: 'Full body B · Evening', undone: 'Back on Wed, Dec 9' });
  assert.deepEqual(summarize({ kind: 'move', fromDate: '2026-12-11', toDate: TODAY, onConflict: 'swap' }).title, 'Swapped Fri and Wed');
  assert.deepEqual(summarize({ kind: 'move', fromDate: '2026-12-09', toDate: '2026-12-11', onConflict: 'swap' }),
    { title: 'Swapped Wed and Fri', body: 'Full body B on Fri · Upper on Wed', undone: 'Back on Wed, Dec 9' });
  assert.deepEqual(summarize({ kind: 'move', fromDate: '2026-12-09', toDate: '2026-12-11', onConflict: 'shift' }),
    { title: 'Moved to Fri, Dec 11', body: 'Later sessions moved one day later.', undone: 'Back on Wed, Dec 9' });
  assert.deepEqual(summarize({ kind: 'move', fromDate: '2026-12-11', toDate: TODAY, onConflict: 'swap' }).body, 'Upper on Wed · Full body B on Fri');
  assert.deepEqual(summarize({ kind: 'skip', fromDate: '2026-12-11' }),
    { title: 'Skipped Fri, Dec 11', body: 'Upper', undone: 'Upper is back on Fri, Dec 11' });
  assert.deepEqual(summarize({ kind: 'time', fromDate: '2026-12-09', time: { kind: 'exact', at: '18:30' } }),
    { title: 'Changed to 6:30 PM', body: 'Full body B · Wed, Dec 9', undone: 'Time change undone' });
  assert.equal(summarize({ kind: 'time', fromDate: '2026-12-09', time: { kind: 'any' } }).title, 'Changed to any time');
  assert.equal(summarize({ kind: 'time', fromDate: '2026-12-09', time: { kind: 'morning' } }).title, 'Changed to Morning');
  assert.deepEqual(summarize({ kind: 'shift', fromDate: '2026-12-11', days: 1 }),
    { title: 'Moved from Fri, Dec 11', body: 'Upper moves to Sat, Dec 12, and every later session moves one day later.', undone: 'Back on Fri, Dec 11' });
  const toToday = today.describeChange(week({ days: [sd('2026-12-11', 'pc')] }), { scope: 'once',
    change: { kind: 'move', fromDate: '2026-12-11', toDate: TODAY } }, []);
  assert.deepEqual(toToday, { title: 'Moved to today', body: 'Upper', undone: 'Back on Fri, Dec 11' });
  const weekly = today.describeChange(view, { scope: 'weekly', previous: view.template,
    template: [{ weekday: 1, planId: 'pa' }, { weekday: 4, planId: 'pb' }, { weekday: 5, planId: 'pc' }] }, []);
  assert.deepEqual(weekly, { title: 'Weekly schedule updated', body: 'Mon, Thu, Fri', undone: 'Weekly schedule restored' });
  // A date with no session in the week falls back to a neutral name rather than a wrong one.
  assert.equal(today.describeChange(view, { scope: 'once', change: { kind: 'skip', fromDate: '2026-12-10' } }, []).body, 'Session');
});

test('Restore reuses Undo only while the skip is still the latest change', () => {
  const skip = { id: 'k1', createdAt: 'x', kind: 'skip', fromDate: '2026-12-11' };
  const skipped = sd('2026-12-11', 'pc', 'skipped', { changeId: 'k1' });
  const view = week({ revision: 9, days: [skipped], changes: [skip] });
  const receipt = today.restoreReceipt(view, skipped);
  assert.deepEqual({ kind: receipt.kind, revision: receipt.revision, change: receipt.change.id, undone: receipt.summary.undone },
    { kind: 'change', revision: 9, change: 'k1', undone: 'Upper is back on Fri, Dec 11' });
  const later = { id: 'k2', createdAt: 'x', kind: 'time', fromDate: '2026-12-14', time: { kind: 'morning' } };
  assert.equal(today.restoreReceipt(week({ days: [skipped], changes: [skip, later] }), skipped), null);
  assert.equal(today.restoreReceipt(week({ days: [skipped], changes: [] }), skipped), null);
  assert.equal(today.restoreReceipt(view, { ...skipped, changeId: 'other' }), null);
  assert.equal(today.restoreReceipt(week({ days: [skipped], changes: [later] }), skipped), null, 'the latest change is not a skip');
});

test('weekProgress counts the week of today: done sessions out of done and planned, skipped ones never', () => {
  assert.deepEqual(today.weekProgress(week()), { done: 1, total: 3 });
  const skipped = week({ days: week().days.map(day => (day.date === '2026-12-11' ? { ...day, status: 'skipped' } : day)) });
  assert.deepEqual(today.weekProgress(skipped), { done: 1, total: 2 }, 'A skipped session is not part of the denominator');
  const none = week({ days: [] });
  assert.deepEqual(today.weekProgress(none), { done: 0, total: 0 });
  // Sessions in other weeks never count: Monday 14 December is next week.
  assert.equal(today.weekProgress(week()).total, 3);
  const edge = week({ today: '2026-12-13', days: [sd('2026-12-13', 'pa', 'done'), sd('2026-12-14', 'pb')] });
  assert.deepEqual(today.weekProgress(edge), { done: 1, total: 1 }, 'Sunday belongs to the week that began on Monday 7 December');
});

test('compactWeek lists only the days with a session, with a glyph per status and a spoken label for each', () => {
  const compact = today.compactWeek(today.weekStrip(week()));
  assert.equal(compact.text, 'Mon ✓ · Wed • · Fri •');
  assert.match(compact.label, /^Monday, December 7, Full body A, done\. Wednesday, December 9, today, Full body B, planned, evening\. Friday, December 11, Upper, planned$/i);
  const skipped = week({ days: week().days.map(day => (day.date === '2026-12-11' ? { ...day, status: 'skipped' } : day)) });
  assert.equal(today.compactWeek(today.weekStrip(skipped)).text, 'Mon ✓ · Wed • · Fri ○');
  assert.deepEqual(today.compactWeek(today.weekStrip(week({ days: [] }))), { text: '', label: '' });
});

test('a host without a schedule controller resolves Today to the plain fallback with no error line and no Reschedule', () => {
  // `useSchedule(undefined)` reports this error (never `loading`), so Today shows the active plan instead of a skeleton.
  const view = { status: 'error', error: today.SCHEDULE_UNSUPPORTED };
  const card = today.resolveToday(input({ view }));
  assert.deepEqual(card, { kind: 'fallback', plan: PLANS[0], error: null });
  assert.equal(today.isScheduleUnsupported(failure()), false, 'A real load failure is still reported');
  assert.equal(today.resolveToday(input({ view: { status: 'error', error: failure() } })).error.code, 'network_error');
  assert.deepEqual(today.resolveToday(input({ view, activePlan: null })), { kind: 'noPlan' });
});

test('withFirstPlan: an active workout is kept; every other card becomes the first-plan card while the overlay is on', () => {
  const session = { id: 's1', planId: 'pb' };
  const active = today.resolveToday(input({ active: session }));
  assert.equal(today.withFirstPlan(active, true), active, 'an active workout always wins');
  for (const card of [
    { kind: 'noPlan' }, { kind: 'loading' }, today.resolveToday(input({ view: ready(week({ days: [], template: [] })), legacyPlans: [], activePlan: null })),
    today.resolveToday(input({ view: ready(week({ days: [] })) })), today.resolveToday(input({ view: { status: 'error', error: failure() } })),
  ]) {
    assert.deepEqual(today.withFirstPlan(card, true), { kind: 'firstPlan' }, card.kind);
  }
  assert.deepEqual(today.withFirstPlan({ kind: 'rest', next: null, templateEmpty: true }, true), { kind: 'firstPlan' });
});

test('withFirstPlan with the overlay off returns the very same card, and resolveToday never produces the first-plan kind', () => {
  const cards = [
    today.resolveToday(input()), today.resolveToday(input({ view: { status: 'loading' } })),
    today.resolveToday(input({ view: { status: 'error', error: today.SCHEDULE_UNSUPPORTED }, activePlan: null })),
    today.resolveToday(input({ active: { id: 's1', planId: 'pb' } })),
  ];
  for (const card of cards) {
    assert.equal(today.withFirstPlan(card, false), card, card.kind);
    assert.notEqual(card.kind, 'firstPlan');
  }
});
