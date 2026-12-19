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
const copy = load('copy.ts', none);
const preview = load('preview.ts', name => { assert.equal(name, './dates'); return dates; });
const today = load('today.ts', name => ({ './dates': dates, './copy': copy })[name] ?? none(name));
const r = load('reschedule.ts', name => ({ './dates': dates, './copy': copy, './preview': preview, './today': today })[name] ?? none(name));
const { SC } = copy;

// Today is Wednesday 9 December 2026.
const TODAY = '2026-12-09';
const sd = (date, planId, status = 'planned', extra = {}) => ({ date, planId,
  planName: { pa: 'Full body A', pb: 'Full body B', pc: 'Upper', pd: 'Legs' }[planId], status, ...extra });
const TEMPLATE = [{ weekday: 1, planId: 'pa' }, { weekday: 3, planId: 'pb', time: { kind: 'evening' } }, { weekday: 5, planId: 'pc' }];
const view = (overrides = {}) => ({ revision: 3, derived: false, zone: 'America/New_York', today: TODAY, template: TEMPLATE, changes: [],
  days: [sd('2026-12-07', 'pa', 'done'), sd('2026-12-09', 'pb', 'planned', { time: { kind: 'evening' } }), sd('2026-12-11', 'pc'),
    sd('2026-12-14', 'pa'), sd('2026-12-16', 'pb', 'planned', { time: { kind: 'evening' } }), sd('2026-12-18', 'pc'), sd('2026-12-21', 'pa')],
  ...overrides });
const failure = (code, status = 409) => ({ status, code, message: code, effectUnknown: false });
const open = (source, week = view()) => r.openReschedule(week, source ?? week.days[1]);
const edited = (state, ...events) => events.reduce((current, event) => r.reduceReschedule(current, event), state);
const deepFreeze = value => { if (value && typeof value === 'object' && !Object.isFrozen(value)) { Object.freeze(value); Object.values(value).forEach(deepFreeze); } return value; };

test('opening captures the session, its weekday, the template entry that backs it and sensible defaults', () => {
  const week = view();
  const state = open(null, week);
  assert.equal(state.step, 'edit');
  assert.deepEqual({ notice: state.notice, blocked: state.blocked }, { notice: null, blocked: false });
  assert.equal(state.draft.source, week.days[1]);
  assert.deepEqual({ scope: state.draft.scope, date: state.draft.date, weekday: state.draft.weekday, sourceWeekday: state.draft.sourceWeekday },
    { scope: 'once', date: '2026-12-09', weekday: 3, sourceWeekday: 3 });
  assert.deepEqual(state.draft.time, { kind: 'evening' }, 'the default is the session’s own time');
  assert.equal(state.draft.templateEntry, TEMPLATE[1]);
  assert.deepEqual(open(week.days[2]).draft.time, { kind: 'any' }, 'a session without a time starts on any time');

  // A session moved here from another weekday keeps the weekday it comes from, and one with no template entry has no weekly scope.
  const moved = sd('2026-12-12', 'pb', 'planned', { movedFrom: '2026-12-09' });
  assert.deepEqual({ sourceWeekday: open(moved, view({ days: [moved] })).draft.sourceWeekday, entry: open(moved, view({ days: [moved] })).draft.templateEntry?.planId },
    { sourceWeekday: 3, entry: 'pb' });
  const oneOff = sd('2026-12-10', 'pd');
  assert.equal(open(oneOff, view({ days: [oneOff] })).draft.templateEntry, null);
  assert.equal(open(sd('2026-12-09', 'pa'), view({ days: [sd('2026-12-09', 'pa')] })).draft.templateEntry, null, 'the plan must match the weekday’s entry');
});

test('the primary label and live summary follow the draft, and nothing is offered while the draft equals the session', () => {
  const state = open();
  assert.equal(r.primaryLabel(state.draft), null);
  assert.equal(r.summaryLine(state.draft), 'Nothing to change yet');
  const label = (...events) => r.primaryLabel(edited(state, ...events).draft);
  const summary = (...events) => r.summaryLine(edited(state, ...events).draft);
  assert.equal(label({ type: 'pickDate', date: '2026-12-10' }), 'Move to Thu');
  assert.equal(summary({ type: 'pickDate', date: '2026-12-10' }), 'Full body B moves to Thu, Dec 10 · Evening.');
  assert.equal(label({ type: 'pickDate', date: '2026-12-10' }, { type: 'pickTime', time: { kind: 'morning' } }), 'Move to Thu, Morning');
  assert.equal(summary({ type: 'pickDate', date: '2026-12-10' }, { type: 'pickTime', time: { kind: 'morning' } }), 'Full body B moves to Thu, Dec 10 · Morning.');
  assert.equal(label({ type: 'pickDate', date: '2026-12-10' }, { type: 'pickTime', time: { kind: 'exact', at: '18:30' } }), 'Move to Thu, 6:30 PM');
  assert.equal(label({ type: 'pickDate', date: '2026-12-10' }, { type: 'pickTime', time: { kind: 'any' } }), 'Move to Thu, Any time');
  assert.equal(label({ type: 'pickTime', time: { kind: 'morning' } }), 'Change time');
  assert.equal(summary({ type: 'pickTime', time: { kind: 'morning' } }), 'Full body B changes to Morning on Wed, Dec 9.');
  assert.equal(summary({ type: 'pickTime', time: { kind: 'any' } }), 'Full body B changes to any time on Wed, Dec 9.');
  assert.equal(label({ type: 'pickDate', date: '2026-12-10' }, { type: 'pickDate', date: '2026-12-09' }), null, 'picking the current day again changes nothing');
  assert.equal(label({ type: 'pickTime', time: { kind: 'morning' } }, { type: 'pickTime', time: { kind: 'evening' } }), null);

  const weekly = (...events) => edited(state, { type: 'setScope', scope: 'weekly' }, ...events);
  assert.equal(r.primaryLabel(weekly().draft), null, 'switching scope alone changes nothing');
  assert.equal(r.primaryLabel(weekly({ type: 'pickWeekday', weekday: 4 }).draft), 'Move every Wed to Thu');
  assert.equal(r.summaryLine(weekly({ type: 'pickWeekday', weekday: 4 }).draft), 'Full body B moves to every Thursday · Evening.');
  assert.equal(r.primaryLabel(weekly({ type: 'pickTime', time: { kind: 'morning' } }).draft), 'Change every Wed');
  assert.equal(r.summaryLine(weekly({ type: 'pickTime', time: { kind: 'morning' } }).draft), 'Full body B changes to Morning every Wednesday.');
  assert.equal(r.summaryLine(weekly({ type: 'pickWeekday', weekday: 4 }, { type: 'pickTime', time: { kind: 'any' } }).draft), 'Full body B moves to every Thursday.');
});

test('weekly scope compares the time with the template entry, not with a one-day override', () => {
  const week = view({ days: [sd('2026-12-09', 'pb', 'planned', { time: { kind: 'morning' } })] });
  const state = edited(open(week.days[0], week), { type: 'setScope', scope: 'weekly' });
  assert.deepEqual(state.draft.time, { kind: 'morning' }, 'the draft starts from what the session shows');
  assert.equal(r.primaryLabel(state.draft), 'Change every Wed', 'the template says evening, so weekly would change it');
  assert.deepEqual(r.intentFor(state.draft, week, null).template.find(entry => entry.weekday === 3), { weekday: 3, planId: 'pb', time: { kind: 'morning' } });
  assert.equal(r.primaryLabel(edited(state, { type: 'pickTime', time: { kind: 'evening' } }).draft), null);
});

test('the write for a draft: a time change, a move, a move with time, the chosen conflict, or nothing', () => {
  const week = view();
  const draft = (...events) => edited(open(null, week), ...events).draft;
  assert.equal(r.intentFor(draft(), week, null), null);
  assert.deepEqual(r.intentFor(draft({ type: 'pickTime', time: { kind: 'morning' } }), week, null),
    { scope: 'once', change: { kind: 'time', fromDate: '2026-12-09', time: { kind: 'morning' } } });
  assert.deepEqual(r.intentFor(draft({ type: 'pickDate', date: '2026-12-10' }), week, null),
    { scope: 'once', change: { kind: 'move', fromDate: '2026-12-09', toDate: '2026-12-10' } }, 'no time key when the time did not change');
  assert.deepEqual(r.intentFor(draft({ type: 'pickDate', date: '2026-12-10' }, { type: 'pickTime', time: { kind: 'any' } }), week, null),
    { scope: 'once', change: { kind: 'move', fromDate: '2026-12-09', toDate: '2026-12-10', time: { kind: 'any' } } });
  assert.deepEqual(r.intentFor(draft({ type: 'pickDate', date: '2026-12-11' }), week, 'swap'),
    { scope: 'once', change: { kind: 'move', fromDate: '2026-12-09', toDate: '2026-12-11', onConflict: 'swap' } });
  assert.deepEqual(r.intentFor(draft({ type: 'pickDate', date: '2026-12-11' }), week, 'shift').change.onConflict, 'shift');

  const weekly = (...events) => draft({ type: 'setScope', scope: 'weekly' }, ...events);
  assert.equal(r.intentFor(weekly(), week, null), null);
  assert.deepEqual(r.intentFor(weekly({ type: 'pickWeekday', weekday: 4 }), week, null),
    { scope: 'weekly', previous: TEMPLATE, template: [{ weekday: 1, planId: 'pa' }, { weekday: 4, planId: 'pb', time: { kind: 'evening' } }, { weekday: 5, planId: 'pc' }] });
  assert.deepEqual(r.intentFor(weekly({ type: 'pickWeekday', weekday: 4 }, { type: 'pickTime', time: { kind: 'morning' } }), week, null).template[1],
    { weekday: 4, planId: 'pb', time: { kind: 'morning' } });
  assert.deepEqual(r.intentFor(weekly({ type: 'pickWeekday', weekday: 5 }), week, 'swap').template,
    [{ weekday: 1, planId: 'pa' }, { weekday: 3, planId: 'pc' }, { weekday: 5, planId: 'pb', time: { kind: 'evening' } }]);
  assert.equal(r.intentFor(weekly({ type: 'pickWeekday', weekday: 5 }), week, null), null, 'an occupied weekday without a swap writes nothing');
  assert.equal(r.intentFor(weekly({ type: 'pickWeekday', weekday: 4 }), week, null).previous, week.template);
});

test('edit events change the draft, clear the notice, and scope changes respect what the session can do', () => {
  const state = open();
  const noticed = { ...state, notice: { tone: 'info', text: 'x' } };
  const picked = r.reduceReschedule(noticed, { type: 'pickDate', date: '2026-12-12' });
  assert.equal(picked.step, 'edit');
  assert.equal(picked.notice, null);
  assert.equal(picked.draft.date, '2026-12-12');
  assert.equal(picked.draft.source, state.draft.source, 'the source stays frozen');
  assert.equal(r.reduceReschedule(state, { type: 'pickWeekday', weekday: 4 }), state, 'weekdays only apply to weekly scope');
  assert.equal(r.reduceReschedule(state, { type: 'setScope', scope: 'once' }), state, 'the same scope is a no-op');
  const weekly = r.reduceReschedule(state, { type: 'setScope', scope: 'weekly' });
  assert.equal(weekly.draft.scope, 'weekly');
  assert.equal(r.reduceReschedule(weekly, { type: 'pickDate', date: '2026-12-12' }), weekly, 'dates only apply to once scope');
  assert.equal(r.reduceReschedule(weekly, { type: 'pickWeekday', weekday: 2 }).draft.weekday, 2);
  assert.equal(r.reduceReschedule(weekly, { type: 'setScope', scope: 'once' }).draft.scope, 'once');
  // No template entry, no weekly scope.
  const oneOffDay = sd('2026-12-10', 'pd');
  const oneOff = open(oneOffDay, view({ days: [oneOffDay] }));
  assert.equal(r.reduceReschedule(oneOff, { type: 'setScope', scope: 'weekly' }), oneOff);
  // Blocked sheets ignore every edit.
  const blocked = { ...state, blocked: true };
  for (const event of [{ type: 'pickDate', date: '2026-12-12' }, { type: 'pickTime', time: { kind: 'any' } }, { type: 'setScope', scope: 'weekly' },
    { type: 'skip' }, { type: 'submit', view: view() }]) assert.equal(r.reduceReschedule(blocked, event), blocked);
});

test('submit: a free day or a time change saves, an unchanged draft does nothing, a taken day opens the review', () => {
  const week = view();
  const base = open(null, week);
  assert.equal(r.reduceReschedule(base, { type: 'submit', view: week }), base, 'nothing changed');
  const free = edited(base, { type: 'pickDate', date: '2026-12-10' }, { type: 'submit', view: week });
  assert.deepEqual({ step: free.step, choice: free.choice, intent: free.intent },
    { step: 'saving', choice: null, intent: { scope: 'once', change: { kind: 'move', fromDate: '2026-12-09', toDate: '2026-12-10' } } });
  const time = edited(base, { type: 'pickTime', time: { kind: 'exact', at: '06:45' } }, { type: 'submit', view: week });
  assert.deepEqual(time.intent, { scope: 'once', change: { kind: 'time', fromDate: '2026-12-09', time: { kind: 'exact', at: '06:45' } } });

  const taken = edited(base, { type: 'pickDate', date: '2026-12-11' }, { type: 'submit', view: week });
  assert.equal(taken.step, 'review');
  assert.equal(taken.occupant.planId, 'pc');
  assert.deepEqual(taken.choices, ['swap', 'shift']);
  assert.equal(taken.choice, null, 'a one-off collision makes the person choose');
  assert.equal(taken.draft.date, '2026-12-11');
  // A date that only holds a skipped session is free.
  const skippedWeek = view({ days: week.days.map(day => (day.date === '2026-12-11' ? { ...day, status: 'skipped' } : day)) });
  assert.equal(edited(open(null, skippedWeek), { type: 'pickDate', date: '2026-12-11' }, { type: 'submit', view: skippedWeek }).step, 'saving');
  // A finished session still occupies its date.
  const doneWeek = view({ days: week.days.map(day => (day.date === '2026-12-11' ? { ...day, status: 'done' } : day)) });
  assert.equal(edited(open(null, doneWeek), { type: 'pickDate', date: '2026-12-11' }, { type: 'submit', view: doneWeek }).step, 'review');

  const weeklyFree = edited(base, { type: 'setScope', scope: 'weekly' }, { type: 'pickWeekday', weekday: 4 }, { type: 'submit', view: week });
  assert.equal(weeklyFree.step, 'saving');
  assert.equal(weeklyFree.intent.scope, 'weekly');
  const weeklyTaken = edited(base, { type: 'setScope', scope: 'weekly' }, { type: 'pickWeekday', weekday: 5 }, { type: 'submit', view: week });
  assert.equal(weeklyTaken.step, 'review');
  assert.deepEqual(weeklyTaken.choices, ['swap'], 'the template has one plan per weekday');
  assert.equal(weeklyTaken.choice, 'swap', 'a single choice is preselected');
  assert.equal(weeklyTaken.occupant.planId, 'pc');
  assert.equal(weeklyTaken.occupant.planName, 'Upper');
});

test('skip saves a skip change for the original date in one-off scope only', () => {
  const base = open();
  const skipping = r.reduceReschedule(base, { type: 'skip' });
  assert.deepEqual(skipping, { step: 'saving', draft: base.draft, choice: null,
    intent: { scope: 'once', change: { kind: 'skip', fromDate: '2026-12-09' } } });
  const moved = edited(base, { type: 'pickDate', date: '2026-12-12' }, { type: 'skip' });
  assert.equal(moved.intent.change.fromDate, '2026-12-09', 'skipping ignores the picked date');
  const weekly = edited(base, { type: 'setScope', scope: 'weekly' });
  assert.equal(r.reduceReschedule(weekly, { type: 'skip' }), weekly, 'skip is hidden for weekly scope');
});

test('the collision review picks a choice, goes back with the draft intact, and saves only once a choice exists', () => {
  const week = view();
  const review = edited(open(null, week), { type: 'pickDate', date: '2026-12-11' }, { type: 'pickTime', time: { kind: 'morning' } }, { type: 'submit', view: week });
  assert.equal(review.step, 'review');
  assert.equal(r.reduceReschedule(review, { type: 'confirm', view: week }), review, 'no choice yet');
  assert.equal(r.reduceReschedule(review, { type: 'submit', view: week }), review);
  const swap = r.reduceReschedule(review, { type: 'choose', choice: 'swap' });
  assert.equal(swap.choice, 'swap');
  assert.equal(r.reduceReschedule(swap, { type: 'choose', choice: 'shift' }).choice, 'shift');
  const saving = r.reduceReschedule(swap, { type: 'confirm', view: week });
  assert.deepEqual(saving.intent, { scope: 'once', change: { kind: 'move', fromDate: '2026-12-09', toDate: '2026-12-11', time: { kind: 'morning' }, onConflict: 'swap' } });
  assert.equal(saving.choice, 'swap');
  const back = r.reduceReschedule(swap, { type: 'back' });
  assert.equal(back.step, 'edit');
  assert.deepEqual(back.draft, review.draft, 'the draft is kept');
  assert.equal(back.notice, null);
  // A weekly review has no push-back option.
  const weekly = edited(open(null, week), { type: 'setScope', scope: 'weekly' }, { type: 'pickWeekday', weekday: 5 }, { type: 'submit', view: week });
  assert.equal(r.reduceReschedule(weekly, { type: 'choose', choice: 'shift' }), weekly);
  assert.equal(r.reduceReschedule(weekly, { type: 'confirm', view: week }).step, 'saving');
});

test('results from the controller move the sheet to the right step', () => {
  const week = view();
  const saving = edited(open(null, week), { type: 'pickDate', date: '2026-12-10' }, { type: 'submit', view: week });
  const result = result => r.reduceReschedule(saving, { type: 'result', result, view: week });
  const receipt = { kind: 'change', revision: 4, change: { id: 'c1' }, summary: { title: 'Moved to Thu, Dec 10', undone: 'Back' } };
  assert.deepEqual(result({ status: 'saved', receipt }), { step: 'saved', receipt });

  const occupant = sd('2026-12-10', 'pc');
  const review = result({ status: 'occupied', occupant });
  assert.deepEqual({ step: review.step, occupant: review.occupant, choices: review.choices, choice: review.choice }, { step: 'review', occupant, choices: ['swap', 'shift'], choice: null });
  const free = result({ status: 'occupied', occupant: null });
  assert.deepEqual({ step: free.step, blocked: free.blocked, notice: free.notice }, { step: 'edit', blocked: false, notice: { tone: 'info', text: 'Thu, Dec 10 is free now.' } });
  assert.equal(free.draft, saving.draft, 'the draft is kept');

  const stale = result({ status: 'stale', sourceGone: false });
  assert.deepEqual({ step: stale.step, blocked: stale.blocked, notice: stale.notice }, { step: 'edit', blocked: false, notice: { tone: 'info', text: 'Your week changed. Check the day and try again.' } });
  const gone = result({ status: 'stale', sourceGone: true });
  assert.deepEqual({ step: gone.step, blocked: gone.blocked, notice: gone.notice }, { step: 'edit', blocked: true, notice: { tone: 'info', text: 'This session moved or was removed.' } });

  const unknown = result({ status: 'unknown' });
  assert.deepEqual({ step: unknown.step, intent: unknown.intent, choice: unknown.choice }, { step: 'unknown', intent: saving.intent, choice: null });

  for (const code of ['schedule_no_session_on_date', 'schedule_session_finished', 'plan_archived', 'unknown_schedule_plan', 'session_changed']) {
    const failed = result({ status: 'failed', error: failure(code) });
    assert.deepEqual({ step: failed.step, terminal: failed.terminal, code: failed.error.code }, { step: 'failed', terminal: true, code }, code);
  }
  for (const code of ['schedule_date_in_past', 'schedule_change_limit', 'schedule_busy', 'invalid_request', 'client_error']) {
    assert.equal(result({ status: 'failed', error: failure(code) }).terminal, false, code);
  }
  assert.deepEqual(r.TERMINAL_CODES, ['schedule_no_session_on_date', 'schedule_session_finished', 'plan_archived', 'unknown_schedule_plan', 'session_changed']);
  assert.equal(result({ status: 'undone', receipt }), saving, 'an undo result is not part of this sheet');
});

test('results are only honoured while saving; Try again resends from the unknown step; a failure keeps the draft', () => {
  const week = view();
  const edit = open(null, week);
  const ok = { status: 'saved', receipt: { kind: 'change', revision: 2, change: { id: 'c' }, summary: {} } };
  assert.equal(r.reduceReschedule(edit, { type: 'result', result: ok, view: week }), edit, 'a stray result changes nothing');
  const saving = edited(edit, { type: 'pickDate', date: '2026-12-10' }, { type: 'submit', view: week });
  assert.equal(r.reduceReschedule(saving, { type: 'pickDate', date: '2026-12-12' }), saving, 'edits are ignored while saving');
  assert.equal(r.reduceReschedule(saving, { type: 'submit', view: week }), saving);
  assert.equal(r.reduceReschedule(saving, { type: 'back' }), saving);

  const unknown = r.reduceReschedule(saving, { type: 'result', result: { status: 'unknown' }, view: week });
  const retrying = r.reduceReschedule(unknown, { type: 'retry' });
  assert.deepEqual({ step: retrying.step, intent: retrying.intent, draft: retrying.draft }, { step: 'saving', intent: saving.intent, draft: saving.draft });
  assert.equal(r.reduceReschedule(unknown, { type: 'pickDate', date: '2026-12-12' }), unknown);
  assert.equal(r.reduceReschedule(r.reduceReschedule(retrying, { type: 'result', result: ok, view: week }), { type: 'retry' }).step, 'saved');
  assert.equal(r.reduceReschedule(saving, { type: 'retry' }), saving);

  const failed = r.reduceReschedule(saving, { type: 'result', result: { status: 'failed', error: failure('schedule_date_in_past', 422) }, view: week });
  assert.equal(failed.step, 'failed');
  assert.equal(failed.draft, saving.draft);
  const edited2 = r.reduceReschedule(failed, { type: 'pickDate', date: '2026-12-12' });
  assert.equal(edited2.step, 'edit');
  assert.equal(edited2.draft.date, '2026-12-12', 'the edit applied to the kept draft');
  assert.equal(edited2.notice, null);
  assert.equal(r.reduceReschedule(failed, { type: 'back' }).step, 'edit');
  assert.equal(r.reduceReschedule(failed, { type: 'submit', view: week }).step, 'saving', 'the primary button works again with a fresh attempt');
  assert.equal(r.reduceReschedule(failed, { type: 'result', result: ok, view: week }), failed);

  const terminal = r.reduceReschedule(saving, { type: 'result', result: { status: 'failed', error: failure('plan_archived') }, view: week });
  for (const event of [{ type: 'pickDate', date: '2026-12-12' }, { type: 'submit', view: week }, { type: 'back' }, { type: 'skip' }]) {
    assert.equal(r.reduceReschedule(terminal, event), terminal, 'only Close remains');
  }
  const done = r.reduceReschedule(saving, { type: 'result', result: ok, view: week });
  assert.equal(r.reduceReschedule(done, { type: 'pickDate', date: '2026-12-12' }), done);
});

test('the reducer is pure: frozen states and events are never mutated', () => {
  const week = deepFreeze(view());
  let state = deepFreeze(open(null, week));
  const events = [{ type: 'pickDate', date: '2026-12-11' }, { type: 'pickTime', time: { kind: 'morning' } }, { type: 'submit', view: week },
    { type: 'choose', choice: 'swap' }, { type: 'back' }, { type: 'setScope', scope: 'weekly' }, { type: 'pickWeekday', weekday: 5 },
    { type: 'submit', view: week }, { type: 'confirm', view: week }, { type: 'result', result: { status: 'unknown' }, view: week }, { type: 'retry' }];
  for (const event of events) state = deepFreeze(r.reduceReschedule(state, deepFreeze(event)));
  assert.equal(state.step, 'saving');
});

test('failure notices use the fixed copy for known codes and the caller’s copy otherwise', () => {
  const fallback = error => `fallback:${error.code}`;
  const expected = {
    schedule_date_in_past: 'That day has already passed. Pick today or later.',
    schedule_no_session_on_date: 'That session isn’t on this day anymore.',
    schedule_session_finished: 'You’ve already done this one today.',
    plan_archived: 'That plan isn’t available anymore.',
    unknown_schedule_plan: 'That plan isn’t available anymore.',
  };
  for (const [code, text] of Object.entries(expected)) assert.deepEqual(r.failureNotice(failure(code), fallback), { tone: 'error', text }, code);
  assert.deepEqual(r.failureNotice(failure('schedule_change_limit'), fallback),
    { tone: 'error', text: 'Your week has too many one-off changes. Change your weekly schedule instead.', action: 'weekly' });
  assert.deepEqual(r.failureNotice(failure('invalid_request', 422), fallback), { tone: 'error', text: 'fallback:invalid_request' });
});

test('the day picker: two Monday-first rows, passed days disabled, the current and occupied days marked', () => {
  const week = view();
  const draft = open(null, week).draft;
  const rows = r.dayRows(week, draft);
  assert.deepEqual(rows.map(row => row.title), ['This week', 'Next week']);
  assert.deepEqual(rows.map(row => row.cells.length), [7, 7]);
  assert.deepEqual(rows[0].cells.map(cell => cell.date), ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13']);
  assert.deepEqual(rows[1].cells.map(cell => cell.date)[0], '2026-12-14');
  assert.deepEqual(rows[0].cells.map(cell => cell.isPast), [true, true, false, false, false, false, false]);
  assert.deepEqual(rows[0].cells.map(cell => cell.narrow), ['M', 'T', 'W', 'T', 'F', 'S', 'S']);
  assert.deepEqual(rows[0].cells.map(cell => cell.weekday), [1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(rows[0].cells.map(cell => cell.dayNumber), ['7', '8', '9', '10', '11', '12', '13']);
  assert.deepEqual(rows[0].cells.map(cell => cell.isCurrent), [false, false, true, false, false, false, false]);
  assert.deepEqual(rows[0].cells.map(cell => cell.selected), [false, false, true, false, false, false, false]);
  assert.deepEqual(rows[0].cells.map(cell => cell.occupant?.planId ?? null), [null, null, null, null, 'pc', null, null], 'the session itself and past days never show as occupied');
  assert.deepEqual(rows[1].cells.map(cell => cell.occupant?.planId ?? null), ['pa', null, 'pb', null, 'pc', null, null]);
  assert.equal(rows[0].cells[2].label, 'Wednesday, December 9, current day, selected');
  assert.equal(rows[0].cells[0].label, 'Monday, December 7, passed');
  assert.equal(rows[0].cells[4].label, 'Friday, December 11, has a session: Upper');
  const picked = edited(open(null, week), { type: 'pickDate', date: '2026-12-11' }).draft;
  const moved = r.dayRows(week, picked)[0].cells;
  assert.deepEqual(moved.map(cell => cell.selected), [false, false, false, false, true, false, false]);
  assert.equal(moved[4].label, 'Friday, December 11, has a session: Upper, selected');
  assert.equal(moved[2].isCurrent, true, 'the source day keeps its mark');
  // The list for large text has one row per selectable date.
  const list = r.dayList(week, picked);
  assert.equal(list.length, 12);
  assert.deepEqual(list[0], { date: '2026-12-09', title: 'Wed, Dec 9', detail: 'current day', selected: false, current: true });
  assert.deepEqual(list.find(item => item.date === '2026-12-11'), { date: '2026-12-11', title: 'Fri, Dec 11', detail: 'Upper', selected: true, current: false });
  assert.deepEqual(list.find(item => item.date === '2026-12-10'), { date: '2026-12-10', title: 'Thu, Dec 10', selected: false, current: false });
});

test('weekly scope shows seven weekday chips, occupied where the template has another entry', () => {
  const week = view();
  const draft = edited(open(null, week), { type: 'setScope', scope: 'weekly' }, { type: 'pickWeekday', weekday: 5 }).draft;
  const chips = r.weekdayChips(week, draft);
  assert.deepEqual(chips.map(chip => chip.weekday), [1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(chips.map(chip => chip.narrow), ['M', 'T', 'W', 'T', 'F', 'S', 'S']);
  assert.deepEqual(chips.map(chip => chip.occupied), [true, false, false, false, true, false, false], 'the session’s own weekday is not occupied');
  assert.deepEqual(chips.map(chip => chip.isCurrent), [false, false, true, false, false, false, false]);
  assert.deepEqual(chips.map(chip => chip.selected), [false, false, false, false, true, false, false]);
  assert.equal(chips[2].label, 'Wednesday, current day');
  assert.equal(chips[4].label, 'Friday, has a session, selected');
});

test('time bands, the band to show selected, and the exact time to open the clock on', () => {
  assert.deepEqual(r.TIME_BANDS.map(band => [band.kind, band.label]), [['any', 'Any time'], ['morning', 'Morning'], ['afternoon', 'Afternoon'], ['evening', 'Evening']]);
  assert.equal(r.bandOf({ kind: 'morning' }), 'morning');
  assert.equal(r.bandOf({ kind: 'any' }), 'any');
  assert.equal(r.bandOf({ kind: 'exact', at: '18:30' }), null, 'no band is selected while an exact time is set');
  assert.equal(r.exactDefault({ kind: 'exact', at: '06:45' }), '06:45');
  assert.equal(r.exactDefault({ kind: 'morning' }), '07:00');
  assert.equal(r.exactDefault({ kind: 'afternoon' }), '12:30');
  assert.equal(r.exactDefault({ kind: 'evening' }), '18:00');
  assert.equal(r.exactDefault({ kind: 'any' }), '18:00');
});

test('the review compares before and after for a swap, a push back (first three, then a note) and a weekly swap', () => {
  const week = view();
  const draft = edited(open(null, week), { type: 'pickDate', date: '2026-12-11' }).draft;
  assert.deepEqual(r.reviewCompare(draft, week, null), { before: [], after: [], more: false }, 'nothing until a choice is made');
  const swap = r.reviewCompare(draft, week, 'swap');
  assert.deepEqual(swap, {
    before: [{ label: 'Wed, Dec 9', planName: 'Full body B' }, { label: 'Fri, Dec 11', planName: 'Upper' }],
    after: [{ label: 'Wed, Dec 9', planName: 'Upper' }, { label: 'Fri, Dec 11', planName: 'Full body B' }], more: false });
  const shift = r.reviewCompare(draft, week, 'shift');
  assert.deepEqual(shift.before.map(row => `${row.label} ${row.planName}`), ['Wed, Dec 9 Full body B', 'Fri, Dec 11 Upper', 'Mon, Dec 14 Full body A']);
  assert.deepEqual(shift.after.map(row => `${row.label} ${row.planName}`), ['Fri, Dec 11 Full body B', 'Sat, Dec 12 Upper', 'Tue, Dec 15 Full body A']);
  assert.equal(shift.more, true, 'later sessions are summarised by a note');
  assert.equal(r.reviewCompare({ ...draft, date: '2026-12-21' }, view({ days: week.days.slice(0, 5) }), 'shift').more, false);

  const weekly = edited(open(null, week), { type: 'setScope', scope: 'weekly' }, { type: 'pickWeekday', weekday: 5 }).draft;
  assert.deepEqual(r.reviewCompare(weekly, week, 'swap'), {
    before: [{ label: 'Wednesday', planName: 'Full body B' }, { label: 'Friday', planName: 'Upper' }],
    after: [{ label: 'Wednesday', planName: 'Upper' }, { label: 'Friday', planName: 'Full body B' }], more: false });
});

test('collisions are found in the loaded week for one-off moves and in the template for weekly moves', () => {
  const week = view();
  const once = edited(open(null, week), { type: 'pickDate', date: '2026-12-11' }).draft;
  assert.equal(r.collisionFor(once, week).occupant.planId, 'pc');
  assert.deepEqual(r.collisionFor(once, week).choices, ['swap', 'shift']);
  assert.equal(r.collisionFor(open(null, week).draft, week), null, 'no move, no collision');
  assert.equal(r.collisionFor(edited(open(null, week), { type: 'pickDate', date: '2026-12-10' }).draft, week), null);
  const weekly = edited(open(null, week), { type: 'setScope', scope: 'weekly' }, { type: 'pickWeekday', weekday: 1 }).draft;
  assert.equal(r.collisionFor(weekly, week).occupant.planId, 'pa');
  assert.deepEqual(r.collisionFor(weekly, week).choices, ['swap']);
  const free = edited(open(null, week), { type: 'setScope', scope: 'weekly' }, { type: 'pickWeekday', weekday: 2 }).draft;
  assert.equal(r.collisionFor(free, week), null);
  // The occupant is named even when no day of that plan is in the loaded window.
  const sparse = view({ days: [sd('2026-12-09', 'pb')] });
  const named = r.collisionFor(edited(open(sparse.days[0], sparse), { type: 'setScope', scope: 'weekly' }, { type: 'pickWeekday', weekday: 5 }).draft, sparse);
  assert.deepEqual({ planId: named.occupant.planId, status: named.occupant.status, date: named.occupant.date }, { planId: 'pc', status: 'planned', date: '2026-12-11' });
});

test('an older server refusing a time offers Keep current time, which puts the draft back on its own time and keeps the day', () => {
  const week = view();
  const opened = r.openReschedule(week, week.days[1]);
  const moved = r.reduceReschedule(r.reduceReschedule(opened, { type: 'pickDate', date: '2026-12-10' }),
    { type: 'pickTime', time: { kind: 'exact', at: '07:15' } });
  const notice = r.failureNotice({ status: 422, code: 'schedule_time_unsupported', message: '', effectUnknown: false }, () => 'fallback');
  assert.deepEqual(notice, { tone: 'error', text: SC.timeUnsupported, action: 'keepTime' });
  assert.deepEqual(r.keptTime(moved.draft), { kind: 'evening' });
  const failed = { step: 'failed', draft: moved.draft, error: { status: 422, code: 'schedule_time_unsupported', message: '', effectUnknown: false }, terminal: false };
  const kept = r.reduceReschedule(failed, { type: 'pickTime', time: r.keptTime(moved.draft) });
  assert.equal(kept.step, 'edit');
  assert.equal(kept.notice, null);
  assert.equal(kept.draft.date, '2026-12-10');
  assert.equal(r.primaryLabel(kept.draft), 'Move to Thu');
  // The weekly scope keeps the template entry's time; a session without one keeps any time.
  assert.deepEqual(r.keptTime({ ...moved.draft, scope: 'weekly' }), { kind: 'evening' });
  assert.deepEqual(r.keptTime({ ...moved.draft, source: { ...moved.draft.source, time: undefined } }), { kind: 'any' });
  // Other codes keep their own actions.
  assert.equal(r.failureNotice({ status: 422, code: 'schedule_change_limit', message: '', effectUnknown: false }, () => '').action, 'weekly');
  assert.equal('action' in r.failureNotice({ status: 409, code: 'plan_archived', message: '', effectUnknown: false }, () => ''), false);
});
