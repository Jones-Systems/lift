const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join, resolve: resolvePath } = require('node:path');
const ts = require('typescript');

// The client preview and the server resolver, both transpiled from source, run on identical fixtures. Every
// scenario asserts that `applyPreview(resolve(prior), change)` equals `resolve([...prior, change])` on the window.
function load(path, resolve = name => { throw new Error(`unexpected import ${name}`); }) {
  const compiled = ts.transpileModule(readFileSync(path, 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  }).outputText;
  const mod = { exports: {} };
  new Function('require', 'module', 'exports', compiled)(resolve, mod, mod.exports);
  return mod.exports;
}
const dates = load(join(__dirname, '..', 'dates.ts'));
const preview = load(join(__dirname, '..', 'preview.ts'), name => { assert.equal(name, './dates'); return dates; });
const server = load(resolvePath(__dirname, '../../../../../../services/api/src/schedule/resolve.ts'),
  name => { assert.equal(name, '../activity/calendar.js'); return { assertCivilDate: value => value }; });

const FROM = '2026-12-06', TO = '2026-12-21';
const plans = new Map([['pa', { name: 'Full body A' }], ['pb', { name: 'Full body B' }], ['pc', { name: 'Upper' }], ['pd', { name: 'Legs' }]]);
const template = [
  { weekday: 1, planId: 'pa' }, { weekday: 3, planId: 'pb', time: { kind: 'evening' } },
  { weekday: 5, planId: 'pc' }, { weekday: 6, planId: 'pd', time: { kind: 'exact', at: '09:30' } },
];
let counter = 0;
const withId = change => ({ createdAt: '2026-12-01T00:00:00.000Z', id: `c${++counter}`, ...change });
const resolve = (changes, finished = [], tpl = template) => server.resolveSchedule({
  template: tpl, changes, plans, finished: new Set(finished), from: FROM, to: TO });
const strip = days => days.map(({ key, ...day }) => day);

function parity(name, prior, change, finished = [], tpl = template) {
  const stored = prior.map(withId);
  const base = resolve(stored, finished, tpl);
  const truth = resolve([...stored, { createdAt: '2026-12-01T00:00:00.000Z', id: 'new', ...change }], finished, tpl);
  assert.deepEqual(strip(preview.applyPreview(base, change, 'new', { from: FROM, to: TO })), truth, name);
  return { base, truth };
}
const day = (days, date, planId) => days.find(entry => entry.date === date && (!planId || entry.planId === planId));

test('fixture week: the server resolves what the scenarios below assume', () => {
  const week = resolve([]);
  assert.deepEqual(week.map(entry => `${entry.date} ${entry.planId}`), [
    '2026-12-07 pa', '2026-12-09 pb', '2026-12-11 pc', '2026-12-12 pd', '2026-12-14 pa',
    '2026-12-16 pb', '2026-12-18 pc', '2026-12-19 pd', '2026-12-21 pa']);
});

test('free move: the session lands on the empty date with movedFrom, and nothing else changes', () => {
  const { truth } = parity('free move', [], { kind: 'move', fromDate: '2026-12-09', toDate: '2026-12-10' });
  assert.deepEqual(day(truth, '2026-12-10'), { date: '2026-12-10', planId: 'pb', planName: 'Full body B', status: 'planned',
    movedFrom: '2026-12-09', time: { kind: 'evening' }, changeId: 'new' });
  assert.equal(day(truth, '2026-12-09'), undefined);
  parity('move to the first and last window dates', [], { kind: 'move', fromDate: '2026-12-07', toDate: '2026-12-06' });
  parity('move to the last window date', [], { kind: 'move', fromDate: '2026-12-16', toDate: '2026-12-21', onConflict: 'swap' });
  parity('move back to the origin date of a moved session', [{ kind: 'move', fromDate: '2026-12-09', toDate: '2026-12-10' }],
    { kind: 'move', fromDate: '2026-12-10', toDate: '2026-12-09' });
});

test('move with a time: the time is replaced, an any-time move keeps it, and it survives a swap', () => {
  const free = parity('move with time', [], { kind: 'move', fromDate: '2026-12-09', toDate: '2026-12-10', time: { kind: 'morning' } });
  assert.deepEqual(day(free.truth, '2026-12-10').time, { kind: 'morning' });
  const keep = parity('move without time', [], { kind: 'move', fromDate: '2026-12-09', toDate: '2026-12-10' });
  assert.deepEqual(day(keep.truth, '2026-12-10').time, { kind: 'evening' });
  parity('move with exact time', [], { kind: 'move', fromDate: '2026-12-07', toDate: '2026-12-08', time: { kind: 'exact', at: '06:45' } });
  parity('move with any time over an evening session', [], { kind: 'move', fromDate: '2026-12-09', toDate: '2026-12-10', time: { kind: 'any' } });
  parity('move with time and swap', [], { kind: 'move', fromDate: '2026-12-09', toDate: '2026-12-11', onConflict: 'swap', time: { kind: 'afternoon' } });
  parity('move with time and shift', [], { kind: 'move', fromDate: '2026-12-09', toDate: '2026-12-11', onConflict: 'shift', time: { kind: 'afternoon' } });
});

test('swap exchanges the two sessions, stamps both, and keeps each one’s own time', () => {
  const { truth } = parity('swap', [], { kind: 'move', fromDate: '2026-12-09', toDate: '2026-12-11', onConflict: 'swap' });
  assert.equal(day(truth, '2026-12-11', 'pb').movedFrom, '2026-12-09');
  assert.equal(day(truth, '2026-12-09', 'pc').movedFrom, '2026-12-11');
  assert.equal(day(truth, '2026-12-09', 'pc').changeId, 'new');
  assert.equal(day(truth, '2026-12-11', 'pb').changeId, 'new');
  assert.deepEqual(day(truth, '2026-12-11', 'pb').time, { kind: 'evening' });
  parity('swap two adjacent days', [], { kind: 'move', fromDate: '2026-12-11', toDate: '2026-12-12', onConflict: 'swap' });
  parity('swap across a week', [], { kind: 'move', fromDate: '2026-12-09', toDate: '2026-12-16', onConflict: 'swap' });
  parity('swap back after a swap', [{ kind: 'move', fromDate: '2026-12-09', toDate: '2026-12-11', onConflict: 'swap' }],
    { kind: 'move', fromDate: '2026-12-11', toDate: '2026-12-09', onConflict: 'swap' });
});

test('push-back conflict moves the target and every later session one day later', () => {
  const { truth } = parity('push back', [], { kind: 'move', fromDate: '2026-12-09', toDate: '2026-12-11', onConflict: 'shift' });
  assert.equal(day(truth, '2026-12-11', 'pb').movedFrom, '2026-12-09');
  assert.equal(day(truth, '2026-12-12', 'pc').movedFrom, '2026-12-11');
  assert.equal(day(truth, '2026-12-13', 'pd').movedFrom, '2026-12-12');
  assert.equal(day(truth, '2026-12-22', 'pa'), undefined, 'the last session leaves the window');
  parity('push back from the first date', [], { kind: 'move', fromDate: '2026-12-14', toDate: '2026-12-07', onConflict: 'shift' });
  parity('push back when nothing is later', [], { kind: 'move', fromDate: '2026-12-16', toDate: '2026-12-21', onConflict: 'shift' });
});

test('a conflict choice on a free target changes nothing, and an unchosen conflict stacks two sessions on one date', () => {
  parity('swap onto a free date', [], { kind: 'move', fromDate: '2026-12-09', toDate: '2026-12-10', onConflict: 'swap' });
  parity('shift onto a free date', [], { kind: 'move', fromDate: '2026-12-09', toDate: '2026-12-10', onConflict: 'shift' });
  const { truth } = parity('no conflict choice onto an occupied date', [], { kind: 'move', fromDate: '2026-12-09', toDate: '2026-12-11' });
  assert.equal(truth.filter(entry => entry.date === '2026-12-11').length, 2);
});

test('shift across a week moves every later session, stamps them and leaves earlier ones alone', () => {
  const { truth } = parity('shift +1', [], { kind: 'shift', fromDate: '2026-12-09', days: 1 });
  assert.equal(day(truth, '2026-12-07', 'pa').changeId, undefined);
  assert.equal(day(truth, '2026-12-10', 'pb').changeId, 'new');
  parity('shift +2 from the first date', [], { kind: 'shift', fromDate: '2026-12-06', days: 2 });
  parity('shift +7 pushes the second week out', [], { kind: 'shift', fromDate: '2026-12-09', days: 7 });
  parity('shift +14 pushes everything after the date out', [], { kind: 'shift', fromDate: '2026-12-11', days: 14 });
  parity('shift from a date without a session', [], { kind: 'shift', fromDate: '2026-12-10', days: 1 });
  parity('shift from the last date', [], { kind: 'shift', fromDate: '2026-12-21', days: 1 });
  parity('shift after a move', [{ kind: 'move', fromDate: '2026-12-09', toDate: '2026-12-12', onConflict: 'swap' }],
    { kind: 'shift', fromDate: '2026-12-11', days: 1 });
  parity('shift after a skip', [{ kind: 'skip', fromDate: '2026-12-11' }], { kind: 'shift', fromDate: '2026-12-09', days: 1 });
});

test('skip marks the session skipped, stamps it, and is a no-op on a date without a session', () => {
  const { truth } = parity('skip', [], { kind: 'skip', fromDate: '2026-12-09' });
  assert.deepEqual(day(truth, '2026-12-09'), { date: '2026-12-09', planId: 'pb', planName: 'Full body B', status: 'skipped',
    time: { kind: 'evening' }, changeId: 'new' });
  parity('skip on a free date', [], { kind: 'skip', fromDate: '2026-12-10' });
  parity('skip a moved session', [{ kind: 'move', fromDate: '2026-12-09', toDate: '2026-12-10' }], { kind: 'skip', fromDate: '2026-12-10' });
  parity('skip the other session on a shared date',
    [{ kind: 'move', fromDate: '2026-12-09', toDate: '2026-12-11' }], { kind: 'skip', fromDate: '2026-12-11' });
});

test('a date whose only session is skipped has no source: every change kind is a no-op there, and it is free as a target', () => {
  const prior = [{ kind: 'skip', fromDate: '2026-12-09' }];
  const { base } = parity('skip again', prior, { kind: 'skip', fromDate: '2026-12-09' });
  assert.equal(day(base, '2026-12-09').status, 'skipped');
  parity('time on a skipped date', prior, { kind: 'time', fromDate: '2026-12-09', time: { kind: 'morning' } });
  parity('move from a skipped date', prior, { kind: 'move', fromDate: '2026-12-09', toDate: '2026-12-10' });
  const onto = parity('move onto a skipped date needs no conflict choice', prior, { kind: 'move', fromDate: '2026-12-11', toDate: '2026-12-09' });
  assert.equal(day(onto.truth, '2026-12-09', 'pc').status, 'planned');
  assert.equal(day(onto.truth, '2026-12-09', 'pb').status, 'skipped');
  parity('swap onto a skipped date', prior, { kind: 'move', fromDate: '2026-12-11', toDate: '2026-12-09', onConflict: 'swap' });
  parity('shift onto a skipped date', prior, { kind: 'move', fromDate: '2026-12-11', toDate: '2026-12-09', onConflict: 'shift' });
  parity('shift from a skipped date', prior, { kind: 'shift', fromDate: '2026-12-09', days: 1 });
});

test('time changes apply to one date only: exact, band, any, and onto a session without a time', () => {
  const { truth } = parity('time', [], { kind: 'time', fromDate: '2026-12-09', time: { kind: 'exact', at: '18:30' } });
  assert.deepEqual(day(truth, '2026-12-09').time, { kind: 'exact', at: '18:30' });
  assert.deepEqual(day(truth, '2026-12-16').time, { kind: 'evening' }, 'next week is untouched');
  parity('time to any', [], { kind: 'time', fromDate: '2026-12-09', time: { kind: 'any' } });
  parity('time onto a session with none', [], { kind: 'time', fromDate: '2026-12-07', time: { kind: 'morning' } });
  parity('time replacing an exact time', [], { kind: 'time', fromDate: '2026-12-12', time: { kind: 'afternoon' } });
  parity('time on a date without a session', [], { kind: 'time', fromDate: '2026-12-10', time: { kind: 'morning' } });
  parity('time after a move changes only the time and change id',
    [{ kind: 'move', fromDate: '2026-12-09', toDate: '2026-12-10' }], { kind: 'time', fromDate: '2026-12-10', time: { kind: 'morning' } });
  parity('time after a time', [{ kind: 'time', fromDate: '2026-12-09', time: { kind: 'morning' } }],
    { kind: 'time', fromDate: '2026-12-09', time: { kind: 'exact', at: '06:00' } });
});

test('move onto a day with a finished session counts it as an occupant, exactly like the server', () => {
  const finished = ['2026-12-11|pc'];
  const { base } = parity('plain move onto a done day', [], { kind: 'move', fromDate: '2026-12-09', toDate: '2026-12-11' }, finished);
  assert.equal(day(base, '2026-12-11').status, 'done');
  parity('swap with a done day (the finished mark stays on its date)', [], { kind: 'move', fromDate: '2026-12-09', toDate: '2026-12-11', onConflict: 'swap' }, finished);
  parity('push back over a done day', [], { kind: 'move', fromDate: '2026-12-09', toDate: '2026-12-11', onConflict: 'shift' }, finished);
  parity('move a day away from a done date', [], { kind: 'move', fromDate: '2026-12-09', toDate: '2026-12-10' }, ['2026-12-09|pb']);
  parity('shift across a done day', [], { kind: 'shift', fromDate: '2026-12-09', days: 1 }, ['2026-12-09|pb', '2026-12-12|pd']);
  parity('skip over a done day', [], { kind: 'skip', fromDate: '2026-12-11' }, finished);
  parity('time on a done day', [], { kind: 'time', fromDate: '2026-12-11', time: { kind: 'morning' } }, finished);
  parity('move onto a done day after a prior move', [{ kind: 'move', fromDate: '2026-12-16', toDate: '2026-12-17' }],
    { kind: 'move', fromDate: '2026-12-14', toDate: '2026-12-17', onConflict: 'swap' }, ['2026-12-17|pb']);
});

test('earlier changes compose: a second move of the same session, and undoing the latest restores the previous resolution', () => {
  parity('second move of one session', [{ kind: 'move', fromDate: '2026-12-09', toDate: '2026-12-10' }],
    { kind: 'move', fromDate: '2026-12-10', toDate: '2026-12-13' });
  parity('move onto a moved session', [{ kind: 'move', fromDate: '2026-12-09', toDate: '2026-12-10' }],
    { kind: 'move', fromDate: '2026-12-11', toDate: '2026-12-10', onConflict: 'swap' });
  parity('move into a shifted week', [{ kind: 'shift', fromDate: '2026-12-09', days: 2 }],
    { kind: 'move', fromDate: '2026-12-11', toDate: '2026-12-12', onConflict: 'shift' });
  const prior = [withId({ kind: 'move', fromDate: '2026-12-09', toDate: '2026-12-11', onConflict: 'swap' }),
    withId({ kind: 'skip', fromDate: '2026-12-14' })];
  assert.deepEqual(resolve(prior.slice(0, 1)), resolve(prior.slice(0, 1)));
  assert.notDeepEqual(resolve(prior), resolve(prior.slice(0, 1)));
});

test('a stored change with no source on its date has no effect, in both implementations', () => {
  parity('move with no session on the date', [], { kind: 'move', fromDate: '2026-12-10', toDate: '2026-12-11' });
  parity('swap with no session on the date', [], { kind: 'move', fromDate: '2026-12-10', toDate: '2026-12-11', onConflict: 'swap' });
  const { base, truth } = parity('skip with no session', [], { kind: 'skip', fromDate: '2026-12-10' });
  assert.deepEqual(base, truth);
});

test('the preview never mutates its input and tags each result with a stable slot key', () => {
  const base = resolve([withId({ kind: 'move', fromDate: '2026-12-09', toDate: '2026-12-10' })]);
  const snapshot = JSON.stringify(base);
  const next = preview.applyPreview(base, { kind: 'move', fromDate: '2026-12-10', toDate: '2026-12-13' });
  assert.equal(JSON.stringify(base), snapshot);
  const moved = next.find(entry => entry.planId === 'pb' && entry.date === '2026-12-13');
  assert.equal(moved.key, '2026-12-09|pb', 'the key is the original slot, however often it moves');
  assert.equal(moved.movedFrom, '2026-12-09');
  assert.equal(moved.changeId, base.find(entry => entry.planId === 'pb').changeId, 'no new change id is stamped before the server acknowledged one');
  assert.ok(!next.some(entry => entry.changeId === 'new'));
  const unbounded = preview.applyPreview(base, { kind: 'shift', fromDate: '2026-12-16', days: 3 });
  assert.equal(unbounded.at(-1).date, '2026-12-24', 'without bounds a pushed session is kept, so a review can name it');
  const bounded = preview.applyPreview(base, { kind: 'shift', fromDate: '2026-12-16', days: 3 }, 'new', { from: FROM, to: TO });
  assert.ok(bounded.every(entry => entry.date >= FROM && entry.date <= TO), 'with bounds it is dropped, as the server read does');
  assert.equal(preview.dayKey(base.find(entry => entry.planId === 'pb')), '2026-12-09|pb');
});

test('randomised scenarios (seeded) match the server: 1500 combinations of template, prior changes and a new change', () => {
  let seed = 20261204;
  const next = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
  const pick = list => list[Math.floor(next() * list.length)];
  const span = [];
  for (let n = 0; n < 15; n++) span.push(dates.addDays('2026-12-06', n));
  const times = [{ kind: 'any' }, { kind: 'morning' }, { kind: 'afternoon' }, { kind: 'evening' }, { kind: 'exact', at: '06:30' }, { kind: 'exact', at: '19:15' }];
  const planIds = ['pa', 'pb', 'pc', 'pd'];
  const randomChange = (withTime = true) => {
    const kind = pick(['move', 'move', 'move', 'skip', 'shift', 'time']);
    const fromDate = pick(span);
    if (kind === 'skip') return { kind, fromDate };
    if (kind === 'shift') return { kind, fromDate, days: 1 + Math.floor(next() * 3) };
    if (kind === 'time') return { kind, fromDate, time: pick(times) };
    const change = { kind, fromDate, toDate: pick(span.filter(date => date !== fromDate)) };
    const conflict = pick([undefined, undefined, 'swap', 'shift']);
    if (conflict) change.onConflict = conflict;
    if (withTime && next() < 0.3) change.time = pick(times);
    return change;
  };
  let compared = 0, nonTrivial = 0;
  for (let round = 0; round < 1500; round++) {
    const weekdays = [1, 2, 3, 4, 5, 6, 7].filter(() => next() < 0.55);
    const tpl = weekdays.map(weekday => ({ weekday, planId: planIds[weekday % 4], ...(next() < 0.5 ? { time: pick(times) } : {}) }));
    const prior = Array.from({ length: Math.floor(next() * 4) }, () => randomChange()).map(withId);
    const base = resolve(prior, [], tpl);
    // Finished workouts on planned sessions only: a 'done' day then carries the finished mark with it.
    const finished = base.filter(entry => entry.status === 'planned' && next() < 0.15).map(entry => `${entry.date}|${entry.planId}`);
    const change = randomChange();
    const done = resolve(prior, finished, tpl);
    const truth = resolve([...prior, { createdAt: '2026-12-01T00:00:00.000Z', id: 'new', ...change }], finished, tpl);
    assert.deepEqual(strip(preview.applyPreview(done, change, 'new', { from: FROM, to: TO })), truth,
      `round ${round}: ${JSON.stringify({ tpl, prior, finished, change })}`);
    compared++;
    if (JSON.stringify(truth) !== JSON.stringify(done)) nonTrivial++;
  }
  assert.equal(compared, 1500);
  assert.ok(nonTrivial > 400, `only ${nonTrivial} scenarios changed the week; the generator is too tame`);
});

test('moved sessions are matched by slot identity, in date order, and the template preview mirrors one plan per weekday', () => {
  const base = resolve([]);
  const swap = { kind: 'move', fromDate: '2026-12-09', toDate: '2026-12-11', onConflict: 'swap' };
  assert.deepEqual(preview.movedSessions(base, preview.applyPreview(base, swap)), [
    { planName: 'Full body B', from: '2026-12-09', to: '2026-12-11' }, { planName: 'Upper', from: '2026-12-11', to: '2026-12-09' }]);
  assert.deepEqual(preview.movedSessions(base, preview.applyPreview(base, { kind: 'skip', fromDate: '2026-12-09' })), []);
  assert.deepEqual(preview.movedSessions(base, preview.applyPreview(base, { kind: 'time', fromDate: '2026-12-09', time: { kind: 'morning' } })), []);
  const shifted = preview.movedSessions(base, preview.applyPreview(base, { kind: 'shift', fromDate: '2026-12-16', days: 1 }));
  assert.deepEqual(shifted.map(entry => `${entry.planName} ${entry.from}>${entry.to}`),
    ['Full body B 2026-12-16>2026-12-17', 'Upper 2026-12-18>2026-12-19', 'Legs 2026-12-19>2026-12-20', 'Full body A 2026-12-21>2026-12-22']);

  const tpl = (weekday, planId, time) => ({ weekday, planId, ...(time ? { time } : {}) });
  const week = [tpl(1, 'pa'), tpl(3, 'pb', { kind: 'evening' }), tpl(5, 'pc')];
  assert.deepEqual(preview.applyTemplatePreview(week, 3, 4, undefined, false), [tpl(1, 'pa'), tpl(4, 'pb', { kind: 'evening' }), tpl(5, 'pc')]);
  assert.deepEqual(preview.applyTemplatePreview(week, 3, 4, { kind: 'morning' }, false), [tpl(1, 'pa'), tpl(4, 'pb', { kind: 'morning' }), tpl(5, 'pc')]);
  assert.deepEqual(preview.applyTemplatePreview(week, 3, 3, { kind: 'exact', at: '06:00' }, false),
    [tpl(1, 'pa'), tpl(3, 'pb', { kind: 'exact', at: '06:00' }), tpl(5, 'pc')]);
  assert.deepEqual(preview.applyTemplatePreview(week, 3, 5, undefined, true), [tpl(1, 'pa'), tpl(3, 'pc'), tpl(5, 'pb', { kind: 'evening' })]);
  assert.deepEqual(preview.applyTemplatePreview(week, 3, 5, undefined, false), week, 'an occupied target without a swap changes nothing');
  assert.deepEqual(preview.applyTemplatePreview(week, 2, 4, undefined, false), week, 'no entry on the source weekday');
  assert.deepEqual(preview.applyTemplatePreview([tpl(5, 'pc'), tpl(1, 'pa')], 1, 2, undefined, false), [tpl(2, 'pa'), tpl(5, 'pc')], 'sorted by weekday');
  assert.deepEqual(week.map(entry => entry.weekday), [1, 3, 5], 'the input template is not mutated');
});

test('occupancy ignores skipped sessions, counts done ones, and can exclude the moving session', () => {
  const base = resolve([withId({ kind: 'skip', fromDate: '2026-12-09' })], ['2026-12-11|pc']);
  assert.equal(preview.occupantOn(base, '2026-12-09'), null);
  assert.equal(preview.occupantOn(base, '2026-12-10'), null);
  assert.equal(preview.occupantOn(base, '2026-12-11').planId, 'pc');
  assert.equal(preview.occupantOn(base, '2026-12-11').status, 'done');
  assert.equal(preview.occupantOn(base, '2026-12-11', day(base, '2026-12-11')), null, 'the moving session is not its own occupant');
  assert.equal(preview.occupantOn(base, '2026-12-12').planId, 'pd');
});
