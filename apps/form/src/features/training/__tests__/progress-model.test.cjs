const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const ts = require('typescript');

// Compile the actual training model (with its two external imports stubbed) and then the pure progress model with that
// model injected: progressModel.ts has no other runtime import, so anything else fails the load. Nothing here renders.
function compile(file, requireModule) {
  const mod = { exports: {} };
  const code = ts.transpileModule(readFileSync(resolve(__dirname, file), 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  }).outputText;
  new Function('require', 'module', 'exports', code)(requireModule, mod, mod.exports);
  return mod.exports;
}
const model = compile('../model.ts', (name) => {
  if (name === '../../api/client') return { ApiError: class ApiError extends Error {} };
  if (name === '../cues/CuesScreen') return { normalizeCues: () => { throw new Error('Not used by the progress model'); } };
  throw new Error(`Unexpected import: ${name}`);
});
const p = compile('../progressModel.ts', (name) => {
  assert.equal(name, './model', `Unexpected progress model dependency: ${name}`);
  return model;
});

// Local-time dates, so every assertion holds in any time zone. 2026-12-04 is a Friday; its week starts Monday Nov 30.
const local = (month, day, hour = 12) => new Date(2026, month - 1, day, hour).toISOString();
const NOW = new Date(2026, 11, 4, 12);

let counter = 0;
function session({ id = `s${++counter}`, status = 'completed', startedAt, completedAt, plan = 'Lower body A', sets = [], exercises = ['squat'] } = {}) {
  const occurrences = exercises.map((exerciseId, position) => ({ id: `${id}-o${position}`, itemId: `i${position}`, exerciseId, position,
    target: { id: `i${position}`, exerciseId, setTarget: 3, repMin: 6, repMax: 10, targetKg: 0 } }));
  return { id, planId: 'plan', planRevision: 1, revision: 1, status, startedAt, completedAt: completedAt ?? (status === 'completed' ? startedAt : null),
    planSnapshot: { name: plan, minutes: 40, items: [] }, occurrences,
    sets: sets.map((entry, i) => ({ id: `${id}-set${i}`, occurrenceId: `${id}-o${entry.at ?? 0}`, setNumber: entry.n ?? i + 1, revision: 1,
      reps: entry.reps, weightKg: entry.kg ?? 0, status: entry.status ?? 'confirmed', createdAt: startedAt, updatedAt: startedAt })) };
}
const history = (items, nextBefore = null) => ({ items, nextBefore });

test('rangeSince anchors on the Monday of the current week and counts it as week one', () => {
  const four = p.rangeSince('4w', NOW);
  assert.deepEqual([four.getFullYear(), four.getMonth(), four.getDate(), four.getHours(), four.getDay()], [2026, 10, 9, 0, 1]);
  assert.equal(p.rangeSince('all', NOW), null);
  // A Sunday night still belongs to the week that began the Monday before.
  const sunday = p.rangeSince('4w', new Date(2026, 11, 6, 23, 30));
  assert.deepEqual([sunday.getMonth(), sunday.getDate()], [10, 9]);
  // The Monday itself, at midnight, is in its own week.
  const monday = p.rangeSince('4w', new Date(2026, 10, 30, 0, 0));
  assert.deepEqual([monday.getMonth(), monday.getDate()], [10, 9]);
});

test('rangeSince for 12 weeks lands on a Monday midnight even when daylight saving changed in between', () => {
  // 2026-11-01 ends US daylight saving; calendar arithmetic keeps the start at local midnight rather than 23:00 or 01:00.
  const twelve = p.rangeSince('12w', NOW);
  assert.deepEqual([twelve.getFullYear(), twelve.getMonth(), twelve.getDate(), twelve.getHours(), twelve.getMinutes(), twelve.getDay()],
    [2026, 8, 14, 0, 0, 1]);
});

test('rangeCoverage is complete with no more pages, covered once the oldest loaded workout is older than the range, else partial', () => {
  const recent = session({ startedAt: local(12, 3) });
  const old = session({ startedAt: local(10, 1) });
  assert.deepEqual(p.rangeCoverage(history([recent]), '4w', NOW), { kind: 'complete' });
  assert.deepEqual(p.rangeCoverage(history([recent]), 'all', NOW), { kind: 'complete' });
  const covered = p.rangeCoverage(history([recent, old], 'cursor'), '4w', NOW);
  assert.equal(covered.kind, 'covered');
  assert.equal(covered.since.getDate(), 9);
  assert.deepEqual(p.rangeCoverage(history([recent], 'cursor'), '4w', NOW), { kind: 'partial', oldestLoaded: recent.startedAt });
  assert.deepEqual(p.rangeCoverage(history([], 'cursor'), '4w', NOW), { kind: 'partial', oldestLoaded: null });
  // All time with more pages is never covered, however far back the loaded pages reach.
  assert.equal(p.rangeCoverage(history([recent, old], 'cursor'), 'all', NOW).kind, 'partial');
  // The same pages cover 4 weeks but not 12.
  const mid = session({ startedAt: local(11, 2) });
  assert.equal(p.rangeCoverage(history([recent, mid], 'cursor'), '4w', NOW).kind, 'covered');
  assert.equal(p.rangeCoverage(history([recent, mid], 'cursor'), '12w', NOW).kind, 'partial');
});

test('wantsMorePages asks only for a partial range, under the cap, while idle and without an error, and never for All time', () => {
  const partial = { kind: 'partial', oldestLoaded: null };
  const idle = { state: 'idle', error: null };
  assert.equal(p.wantsMorePages(partial, '4w', 0, idle), true);
  assert.equal(p.wantsMorePages(partial, '12w', p.RANGE_PAGE_CAP - 1, idle), true);
  assert.equal(p.RANGE_PAGE_CAP, 8);
  assert.equal(p.wantsMorePages(partial, '12w', p.RANGE_PAGE_CAP, idle), false, 'the cap stops it');
  assert.equal(p.wantsMorePages(partial, '4w', 0, { state: 'loading', error: null }), false, 'one page at a time');
  assert.equal(p.wantsMorePages(partial, '4w', 0, { state: 'idle', error: { status: 0 } }), false, 'a retry is the person’s to ask for');
  assert.equal(p.wantsMorePages(partial, 'all', 0, idle), false);
  assert.equal(p.wantsMorePages({ kind: 'complete' }, '4w', 0, idle), false);
  assert.equal(p.wantsMorePages({ kind: 'covered', since: NOW }, '4w', 0, idle), false);
});

test('rangeTotals counts confirmed sets only; voided and draft sets are excluded and a bodyweight range has zero volume', () => {
  const lifted = session({ id: 'lifted', startedAt: local(12, 3), sets: [
    { reps: 8, kg: 24 }, { reps: 8, kg: 24, status: 'draft' }, { reps: 6, kg: 20 }, { reps: 10, kg: 30, status: 'voided' }] });
  const totals = p.rangeTotals([lifted], p.rangeSince('4w', NOW));
  assert.deepEqual(totals, { completedSessions: 1, confirmedSets: 2, repetitions: 14, volumeKg: 8 * 24 + 6 * 20, includesActive: false });
  const bodyweight = session({ startedAt: local(12, 2), sets: [{ reps: 12 }, { reps: 10 }] });
  const plain = p.rangeTotals([bodyweight], null);
  assert.equal(plain.volumeKg, 0);
  assert.equal(plain.repetitions, 22);
});

test('rangeTotals attributes sets by startedAt and finished workouts by completedAt', () => {
  const since = p.rangeSince('4w', NOW); // Mon Nov 9
  // Started before the range, finished inside it: counts as finished, but its sets belong to the earlier range.
  const straddler = session({ id: 'straddler', startedAt: local(11, 8, 23), completedAt: local(11, 9, 1), sets: [{ reps: 5, kg: 10 }] });
  // Started inside, finished inside.
  const inside = session({ id: 'inside', startedAt: local(11, 10), sets: [{ reps: 5, kg: 10 }] });
  // Finished before the range.
  const before = session({ id: 'before', startedAt: local(11, 1), sets: [{ reps: 5, kg: 10 }] });
  const totals = p.rangeTotals([straddler, inside, before], since);
  assert.equal(totals.completedSessions, 2);
  assert.equal(totals.confirmedSets, 1);
  assert.equal(totals.repetitions, 5);
});

test('rangeTotals flags a workout in progress that has confirmed sets, and ignores one that has none', () => {
  const since = p.rangeSince('4w', NOW);
  const inProgress = session({ id: 'active', status: 'active', startedAt: local(12, 4, 9), sets: [{ reps: 8, kg: 20 }] });
  const empty = session({ id: 'empty', status: 'active', startedAt: local(12, 4, 9), sets: [{ reps: 8, kg: 20, status: 'draft' }] });
  const flagged = p.rangeTotals([inProgress], since);
  assert.equal(flagged.includesActive, true);
  assert.equal(flagged.completedSessions, 0, 'an unfinished workout is not a finished one');
  assert.equal(flagged.confirmedSets, 1);
  assert.equal(p.rangeTotals([empty], since).includesActive, false);
});

test('statsTotals maps the server totals and its active flag', () => {
  const stats = { completedSessions: 6, confirmedSets: 52, repetitions: 418, volumeKg: 4210, byExercise: [],
    units: { load: 'kg', volume: 'kg-repetitions' }, includesActiveConfirmedSets: true };
  assert.deepEqual(p.statsTotals(stats), { completedSessions: 6, confirmedSets: 52, repetitions: 418, volumeKg: 4210, includesActive: true });
});

test('movementSummaries sorts by sets then latest, picks the best set with the tie order, and omits movements with no confirmed set', () => {
  const older = session({ id: 'older', startedAt: local(11, 12), exercises: ['squat', 'row'], sets: [
    { reps: 8, kg: 20, at: 0 }, { reps: 8, kg: 20, at: 0 }, { reps: 10, kg: 30, at: 1 }] });
  const newer = session({ id: 'newer', startedAt: local(12, 3), exercises: ['squat', 'press', 'curl'], sets: [
    { reps: 10, kg: 20, at: 0 }, { reps: 8, kg: 24, at: 0 }, { reps: 8, kg: 24, at: 0 },
    { reps: 5, kg: 40, at: 1, status: 'draft' }, { reps: 5, kg: 40, at: 2, status: 'voided' }, { reps: 6, kg: 12, at: 1 }] });
  const list = p.movementSummaries([newer, older], null);
  assert.deepEqual(list.map((x) => x.exerciseId), ['squat', 'press', 'row'], '5 sets, then press (1, newest) before row (1, older); curl has none');
  const squat = list[0];
  assert.equal(squat.confirmedSets, 5);
  assert.equal(squat.repetitions, 8 + 8 + 10 + 8 + 8);
  assert.equal(squat.sessions, 2);
  assert.equal(squat.lastAt, newer.startedAt);
  assert.equal(squat.bestKg, 24);
  // Two 24 kg × 8 sets tie on weight and reps: the later set number of the newer session wins.
  assert.deepEqual(squat.bestSet, { reps: 8, weightKg: 24, sessionId: 'newer', startedAt: newer.startedAt });
  // Most reps: the 10 reps at 20 kg (newer) beats the 10 reps at 30 kg? No: 30 kg is heavier on the tie, so it is in the row, not squat.
  assert.deepEqual(squat.bestRepsSet, { reps: 10, weightKg: 20, sessionId: 'newer', startedAt: newer.startedAt });
  assert.equal(list.find((x) => x.exerciseId === 'row').bestKg, 30);
});

test('movementSummaries prefers more reps, then the latest, on a weight tie, and honours the range start', () => {
  const a = session({ id: 'a', startedAt: local(11, 2), sets: [{ reps: 8, kg: 30 }] });
  const b = session({ id: 'b', startedAt: local(11, 20), sets: [{ reps: 10, kg: 30 }] });
  const c = session({ id: 'c', startedAt: local(12, 1), sets: [{ reps: 10, kg: 30 }] });
  assert.equal(p.movementSummaries([a, b, c], null)[0].bestSet.sessionId, 'c');
  assert.equal(p.movementSummaries([a, b], null)[0].bestSet.sessionId, 'b', 'more reps wins before recency');
  const ranged = p.movementSummaries([a, b, c], p.rangeSince('4w', NOW));
  assert.equal(ranged[0].sessions, 2, 'the November 2 workout is before the range');
  assert.equal(ranged[0].confirmedSets, 2);
});

test('statsMovementSummaries maps the server rows, sorts, and has no per-set identity', () => {
  const stats = { completedSessions: 3, confirmedSets: 9, repetitions: 72, volumeKg: 1, byExercise: [
    { exerciseId: 'b-press', confirmedSets: 3, repetitions: 24, volumeKg: 0, maxWeightKg: 0 },
    { exerciseId: 'a-squat', confirmedSets: 6, repetitions: 48, volumeKg: 960, maxWeightKg: 24 },
    { exerciseId: 'c-none', confirmedSets: 0, repetitions: 0, volumeKg: 0, maxWeightKg: 0 },
    { exerciseId: 'a-curl', confirmedSets: 3, repetitions: 30, volumeKg: 150, maxWeightKg: 5 }],
  units: { load: 'kg', volume: 'kg-repetitions' }, includesActiveConfirmedSets: false };
  const list = p.statsMovementSummaries(stats);
  assert.deepEqual(list.map((x) => x.exerciseId), ['a-squat', 'a-curl', 'b-press']);
  assert.equal(list[0].bestKg, 24);
  assert.equal(list[0].bestSet, null);
  assert.equal(list[0].bestRepsSet, null);
  assert.equal(list[0].lastAt, null);
});

test('movementSeries runs oldest to newest, one point per workout, and keeps only the latest `limit`', () => {
  const sessions = Array.from({ length: 15 }, (_, i) => session({ id: `w${i}`, startedAt: new Date(2026, 8, 1 + i * 3, 12).toISOString(),
    sets: [{ reps: 8, kg: 10 + i }, { reps: 6, kg: 5 + i }, { reps: 99, kg: 99, status: 'voided' }] }));
  const shuffled = [...sessions].reverse();
  const all = p.movementSeries(shuffled, 'squat', null, 100);
  assert.equal(all.length, 15);
  assert.deepEqual(all.map((x) => x.sessionId), sessions.map((x) => x.id));
  assert.deepEqual(all[0], { sessionId: 'w0', startedAt: sessions[0].startedAt, sets: 2, reps: 14, bestKg: 10, bestReps: 8, volumeKg: 8 * 10 + 6 * 5 });
  const latest = p.movementSeries(shuffled, 'squat', null);
  assert.equal(p.TREND_LIMIT, 12);
  assert.equal(latest.length, 12);
  assert.equal(latest[0].sessionId, 'w3');
  assert.equal(latest.at(-1).sessionId, 'w14');
  assert.deepEqual(p.movementSeries(shuffled, 'press', null), [], 'a movement the workouts never had');
  const since = new Date(2026, 8, 20);
  assert.ok(p.movementSeries(shuffled, 'squat', since, 100).every((x) => Date.parse(x.startedAt) >= since.getTime()));
});

test('movementSessions lists the workouts that have a confirmed set of the movement, newest first', () => {
  const a = session({ id: 'a', startedAt: local(11, 12), sets: [{ reps: 5 }] });
  const b = session({ id: 'b', startedAt: local(12, 3), sets: [{ reps: 5 }] });
  const none = session({ id: 'none', startedAt: local(12, 2), sets: [{ reps: 5, status: 'draft' }] });
  const other = session({ id: 'other', startedAt: local(12, 1), exercises: ['row'], sets: [{ reps: 5 }] });
  assert.deepEqual(p.movementSessions([a, none, other, b], 'squat', null).map((x) => x.id), ['b', 'a']);
  assert.deepEqual(p.movementSessions([a, b], 'squat', p.rangeSince('4w', NOW)).map((x) => x.id), ['b', 'a']);
  assert.deepEqual(p.movementSessions([a, b], 'squat', new Date(2026, 11, 1)).map((x) => x.id), ['b']);
});

test('movementFocal: Advanced shows the heaviest set, a bodyweight movement its most reps, Basic only sets', () => {
  const loaded = { exerciseId: 'squat', confirmedSets: 6, repetitions: 48, volumeKg: 960, bestKg: 24, sessions: 2, lastAt: 'x',
    bestSet: { reps: 8, weightKg: 24, sessionId: 's', startedAt: 'Z' }, bestRepsSet: { reps: 10, weightKg: 20, sessionId: 's', startedAt: 'Y' } };
  assert.deepEqual(p.movementFocal(loaded, 'advanced'), { kind: 'load', kg: 24, reps: 8, at: 'Z' });
  const bodyweight = { ...loaded, bestKg: 0, bestSet: { reps: 12, weightKg: 0, sessionId: 's', startedAt: 'Z' }, bestRepsSet: { reps: 12, weightKg: 0, sessionId: 's', startedAt: 'Z' } };
  assert.deepEqual(p.movementFocal(bodyweight, 'advanced'), { kind: 'reps', reps: 12, at: 'Z' });
  assert.deepEqual(p.movementFocal(loaded, 'basic'), { kind: 'sets', sets: 6 });
  // Server totals: a load with no reps; a bodyweight movement with no per-set identity falls back to sets.
  assert.deepEqual(p.movementFocal({ ...loaded, bestSet: null, bestRepsSet: null }, 'advanced'), { kind: 'load', kg: 24, reps: null, at: null });
  assert.deepEqual(p.movementFocal({ ...loaded, bestKg: 0, bestSet: null, bestRepsSet: null }, 'advanced'), { kind: 'sets', sets: 6 });
});

test('trendMetric: heaviest set in Advanced with any load, reps otherwise', () => {
  const point = (bestKg) => ({ sessionId: 's', startedAt: 'x', sets: 1, reps: 8, bestKg, bestReps: 8, volumeKg: 0 });
  assert.equal(p.trendMetric([point(0), point(20)], 'advanced'), 'bestKg');
  assert.equal(p.trendMetric([point(0), point(0)], 'advanced'), 'reps');
  assert.equal(p.trendMetric([point(20), point(30)], 'basic'), 'reps');
  assert.equal(p.trendMetric([], 'advanced'), 'reps');
});

test('monthGroups groups consecutive sessions by local month, labels them, and keeps the input order', () => {
  const dec2 = session({ id: 'dec2', startedAt: local(12, 3) });
  const dec1 = session({ id: 'dec1', startedAt: local(12, 1) });
  const nov = session({ id: 'nov', startedAt: local(11, 30) });
  const dec0 = session({ id: 'dec0', startedAt: local(12, 28) });
  const groups = p.monthGroups([dec2, dec1, nov, dec0]);
  assert.deepEqual(groups.map((g) => [g.key, g.label, g.items.map((x) => x.id)]), [
    ['2026-12', 'December 2026', ['dec2', 'dec1']], ['2026-11', 'November 2026', ['nov']], ['2026-12', 'December 2026', ['dec0']]]);
  assert.deepEqual(p.monthGroups([]), []);
});

test('inRange keeps sessions that began in the range, and everything when there is no start', () => {
  const a = session({ startedAt: local(11, 1) }), b = session({ startedAt: local(12, 1) });
  assert.deepEqual(p.inRange([a, b], p.rangeSince('4w', NOW)), [b]);
  assert.deepEqual(p.inRange([a, b], null), [a, b]);
});

test('totalsAnnouncement names the range and the totals, and leaves volume out in Basic and when it is zero', () => {
  const totals = { completedSessions: 6, confirmedSets: 52, repetitions: 418, volumeKg: 4210, includesActive: false };
  assert.equal(p.totalsAnnouncement('4w', totals, 'advanced', 'kg'), 'Last 4 weeks: 6 workouts finished, 52 confirmed sets, 418 reps, 4,210 kg volume.');
  assert.equal(p.totalsAnnouncement('4w', totals, 'basic', 'kg'), 'Last 4 weeks: 6 workouts finished, 52 confirmed sets, 418 reps.');
  assert.equal(p.totalsAnnouncement('12w', { ...totals, volumeKg: 0 }, 'advanced', 'kg'), 'Last 12 weeks: 6 workouts finished, 52 confirmed sets, 418 reps.');
  assert.equal(p.totalsAnnouncement('all', { ...totals, completedSessions: 1, confirmedSets: 1, repetitions: 1 }, 'basic', 'lb'),
    'All time: 1 workout finished, 1 confirmed set, 1 rep.');
  assert.match(p.totalsAnnouncement('all', totals, 'advanced', 'lb'), /9,281\.5 lb volume\.$/);
});

test('rangeHeading and weeklyBarCount', () => {
  assert.deepEqual(p.RANGE_IDS.map(p.rangeHeading), ['Last 4 weeks', 'Last 12 weeks', 'All time']);
  assert.deepEqual(p.RANGE_IDS.map(p.weeklyBarCount), [4, 12, 4]);
});

test('rangeLoad offers numbers only when the loaded pages provably cover the range, and says why otherwise', () => {
  const idle = { state: 'idle', error: null };
  const recent = session({ id: 'recent', startedAt: local(12, 3) });
  const mid = session({ id: 'mid', startedAt: local(11, 2) });
  const old = session({ id: 'old', startedAt: local(10, 1) });
  const ready = (items, nextBefore = null) => ({ status: 'ready', value: history(items, nextBefore), refreshing: false, refreshError: null });
  assert.deepEqual(p.rangeLoad({ status: 'loading' }, '4w', NOW, idle, 0), { state: 'loading', sessions: [] });
  assert.deepEqual(p.rangeLoad({ status: 'error', error: {} }, '4w', NOW, idle, 0), { state: 'error', sessions: [] });
  // Everything loaded: the sessions in the range, and none from before it.
  assert.deepEqual(p.rangeLoad(ready([recent, mid, old]), '4w', NOW, idle, 0).sessions.map((x) => x.id), ['recent']);
  // More pages exist, and the oldest loaded workout is before the range: covered.
  const covered = p.rangeLoad(ready([recent, mid], 'c1'), '4w', NOW, idle, 1);
  assert.equal(covered.state, 'ready');
  assert.deepEqual(covered.sessions.map((x) => x.id), ['recent']);
  // Not yet reaching the range start: loading, then failed on an error, then too many at the cap.
  assert.equal(p.rangeLoad(ready([recent], 'c1'), '4w', NOW, idle, 1).state, 'partial-loading');
  assert.equal(p.rangeLoad(ready([recent], 'c1'), '4w', NOW, { state: 'loading', error: null }, 1).state, 'partial-loading');
  assert.equal(p.rangeLoad(ready([recent], 'c1'), '4w', NOW, { state: 'idle', error: { status: 0 } }, 1).state, 'partial-failed');
  assert.equal(p.rangeLoad(ready([recent], 'c1'), '4w', NOW, idle, p.RANGE_PAGE_CAP).state, 'too-many');
  assert.equal(p.rangeLoad(ready([recent], 'c1'), '4w', NOW, { state: 'loading', error: null }, p.RANGE_PAGE_CAP).state, 'partial-loading');
  assert.equal(p.rangeLoad(ready([recent], 'c1'), '4w', NOW, { state: 'idle', error: { status: 0 } }, p.RANGE_PAGE_CAP).state, 'partial-failed');
  // The same pages cover 4 weeks and not 12.
  assert.equal(p.rangeLoad(ready([recent, mid], 'c1'), '12w', NOW, idle, 1).state, 'partial-loading');
});

test('twelve weekly bars start at local Monday midnight even across a daylight-saving change, so a Monday-morning workout lands in its own week', () => {
  const bars = model.completedPerWeek([
    session({ startedAt: local(11, 2, 0), completedAt: new Date(2026, 10, 2, 0, 30).toISOString() }), // just after midnight on the Monday after the change
    session({ startedAt: local(10, 30, 23), completedAt: new Date(2026, 10, 1, 23, 30).toISOString() }), // Sunday night, before it
  ], NOW, 12);
  assert.equal(bars.length, 12);
  assert.ok(bars.every((bar) => bar.start.getDay() === 1 && bar.start.getHours() === 0 && bar.start.getMinutes() === 0), 'every bar starts Monday 00:00');
  const week = (month, day) => bars.find((bar) => bar.start.getMonth() === month && bar.start.getDate() === day);
  assert.equal(week(10, 2).count, 1, 'the workout after midnight Monday is in the week that begins that Monday');
  assert.equal(week(9, 26).count, 1, 'the Sunday-night workout is in the week before');
});

test('rangePending is true only while a page is on its way, and heldCaption names the range still on screen', () => {
  assert.deepEqual(['loading', 'partial-loading', 'ready', 'error', 'partial-failed', 'too-many'].map(p.rangePending),
    [true, true, false, false, false, false]);
  assert.equal(p.heldCaption('4w'), 'Showing last 4 weeks while this range loads.');
  assert.equal(p.heldCaption('all'), 'Showing all time while this range loads.');
});

test('trendHeights scales to the tallest, keeps a small value visible, and draws nothing for zero', () => {
  assert.deepEqual(p.trendHeights([40, 30, 20], 120, 4), [120, 90, 60]);
  assert.deepEqual(p.trendHeights([100, 1, 0], 120, 4), [120, 4, 0]);
  assert.deepEqual(p.trendHeights([0, 0], 120, 4), [0, 0]);
  assert.deepEqual(p.trendHeights([], 120, 4), []);
});

test('setAtLoad finds the confirmed set at exactly that load, most reps then the latest, and claims nothing otherwise', () => {
  const older = session({ id: 'old', startedAt: local(8, 1), sets: [{ reps: 5, kg: 40 }, { reps: 3, kg: 40 }, { reps: 9, kg: 40, status: 'voided' }] });
  const newer = session({ id: 'new', startedAt: local(10, 5), sets: [{ reps: 5, kg: 40 }, { reps: 8, kg: 30 }] });
  const other = session({ id: 'press', startedAt: local(11, 1), exercises: ['press'], sets: [{ reps: 12, kg: 40 }] });
  // Five reps twice: the later workout wins the tie. The voided nine never counts, and another movement's set is not this one's.
  assert.deepEqual(p.setAtLoad([older, newer, other], 'squat', 40), { reps: 5, weightKg: 40, sessionId: 'new', startedAt: newer.startedAt });
  assert.equal(p.setAtLoad([older], 'squat', 40).reps, 5);
  assert.equal(p.setAtLoad([older, newer], 'squat', 45), null);
  assert.equal(p.setAtLoad([older, newer], 'squat', 0), null);
  // A load that made a round trip through floating point still matches.
  const fraction = session({ id: 'f', startedAt: local(9, 1), sets: [{ reps: 4, kg: 0.1 + 0.2 }] });
  assert.equal(p.setAtLoad([fraction], 'squat', 0.3).reps, 4);
});

test('historyEntries flattens month groups into headers and rows with unique keys, marking each month\'s last row', () => {
  const groups = p.monthGroups([
    session({ id: 'd1', startedAt: local(12, 3) }), session({ id: 'd2', startedAt: local(12, 1) }), session({ id: 'n1', startedAt: local(11, 20) }),
  ]);
  const entries = p.historyEntries(groups);
  assert.deepEqual(entries.map((entry) => [entry.kind, entry.key, entry.kind === 'row' ? entry.last : entry.month]), [
    ['month', 'month-2026-12-0', '2026-12'], ['row', 'row-d1', false], ['row', 'row-d2', true],
    ['month', 'month-2026-11-1', '2026-11'], ['row', 'row-n1', true],
  ]);
  assert.equal(entries[0].label, 'December 2026');
  assert.deepEqual(p.historyEntries([]), []);
});

test('historyWindow draws the first entries, grows near the end, drops only far and measured entries, and restores them', () => {
  const all = (count, height) => Array.from({ length: count }, () => height);
  const W = p.HISTORY_WINDOW;
  assert.deepEqual(W, { initial: 40, step: 30, overscan: 1.5 });
  // Nothing measured yet: the current slice stands (it is the initial one), never shrinking below a step.
  assert.deepEqual(p.historyWindow({ count: 200, heights: [], top: 0, bottom: 800, current: { start: 0, end: 40 } }), { start: 0, end: 40 });
  // Forty measured at 50 each reach 2000; the screen plus 1.5 screens below reaches 2000 too: enough, nothing more to draw.
  assert.deepEqual(p.historyWindow({ count: 200, heights: all(40, 50), top: 0, bottom: 800, current: { start: 0, end: 40 } }), { start: 0, end: 40 });
  // Scrolled down 400: the measured part no longer reaches past the screen and its overscan, so a step more is drawn.
  assert.deepEqual(p.historyWindow({ count: 200, heights: all(40, 50), top: 400, bottom: 1200, current: { start: 0, end: 40 } }), { start: 0, end: 70 });
  // Never beyond the list.
  assert.deepEqual(p.historyWindow({ count: 45, heights: all(40, 50), top: 400, bottom: 1200, current: { start: 0, end: 40 } }), { start: 0, end: 45 });
  // Far down (all 200 measured, 10,000 tall; a screen is 800, an overscan 1,200): what ends more than two overscans above
  // the screen (before 3,600) is dropped, and what starts more than two below it (from 9,200).
  const at = (top, current) => p.historyWindow({ count: 200, heights: all(200, 50), top, bottom: top + 800, current });
  const deep = at(6000, { start: 0, end: 200 });
  assert.deepEqual(deep, { start: 72, end: 184 });
  // Scrolling back and forth by a little settles at once: the second pass changes nothing, in either direction.
  const back = at(5800, deep);
  assert.deepEqual(back, { start: 72, end: 180 });
  assert.deepEqual(at(6000, back), back);
  assert.deepEqual(at(5800, at(6000, back)), back);
  // Scrolling back to the top restores the dropped entries from their measured heights, and drops the far bottom.
  assert.deepEqual(at(0, deep), { start: 0, end: 64 });
  // Unmeasured entries are never dropped: only the measured prefix can be.
  assert.deepEqual(p.historyWindow({ count: 200, heights: all(10, 50), top: 6000, bottom: 6800, current: { start: 0, end: 40 } }), { start: 10, end: 40 });
  // A list that shrank (another range) clamps the slice; an empty list draws nothing.
  assert.deepEqual(p.historyWindow({ count: 12, heights: [], top: 0, bottom: 800, current: { start: 30, end: 90 } }), { start: 0, end: 12 });
  assert.deepEqual(p.historyWindow({ count: 0, heights: [], top: 0, bottom: 800, current: { start: 0, end: 40 } }), { start: 0, end: 0 });
});

test('movementTrends: heaviest set per workout in Advanced, reps for bodyweight and in Basic, finished workouts only', () => {
  const items = [
    session({ id: 't1', startedAt: local(10, 5), exercises: ['squat', 'push-up'], sets: [{ reps: 5, kg: 30 }, { reps: 12, at: 1 }] }),
    session({ id: 't2', startedAt: local(11, 20), exercises: ['squat', 'push-up'], sets: [{ reps: 6, kg: 35 }, { reps: 4, kg: 40 }, { reps: 14, at: 1 }] }),
    session({ id: 't3', startedAt: local(12, 3), exercises: ['squat'], sets: [{ reps: 8, kg: 32.5 }, { reps: 9, kg: 99, status: 'draft' }] }),
    // In progress: its confirmed set must not end the line.
    session({ id: 't4', status: 'active', startedAt: local(12, 4), exercises: ['squat'], sets: [{ reps: 2, kg: 80 }] }),
  ];
  const advanced = p.movementTrends([...items].reverse(), ['squat', 'push-up', 'row'], 'advanced');
  assert.deepEqual(advanced.get('squat'), { metric: 'bestKg', values: [30, 40, 32.5], first: 30, last: 32.5, workouts: 3 });
  // A bodyweight movement has no load to chart, so it trends by reps even in Advanced.
  assert.deepEqual(advanced.get('push-up'), { metric: 'reps', values: [12, 14], first: 12, last: 14, workouts: 2 });
  assert.equal(advanced.has('row'), false, 'a movement the workouts never had');
  // Basic never charts a weight: the same squat workouts trend by their reps.
  const basic = p.movementTrends(items, ['squat'], 'basic');
  assert.deepEqual(basic.get('squat'), { metric: 'reps', values: [5, 10, 8], first: 5, last: 8, workouts: 3 });
  // One finished workout is a value, not a trend.
  assert.equal(p.movementTrends([items[2], items[3]], ['squat'], 'advanced').size, 0);
  assert.equal(p.TREND_MIN_POINTS, 2);
  // Only the latest TREND_LIMIT workouts are drawn.
  const many = Array.from({ length: p.TREND_LIMIT + 3 }, (_, i) => session({ startedAt: local(6, 1 + i), sets: [{ reps: 5, kg: 20 + i }] }));
  const capped = p.movementTrends(many, ['squat'], 'advanced').get('squat');
  assert.equal(capped.workouts, p.TREND_LIMIT);
  assert.equal(capped.first, 23);
  assert.equal(capped.last, 20 + p.TREND_LIMIT + 2);
});

test('sparkPoints lays a series out oldest-left and largest-top inside the inset; a flat series runs along the middle', () => {
  const points = p.sparkPoints([10, 20, 15], 64, 24, 4);
  assert.deepEqual(points, [{ x: 4, y: 20 }, { x: 32, y: 4 }, { x: 60, y: 12 }]);
  assert.deepEqual(p.sparkPoints([7, 7], 64, 24, 4), [{ x: 4, y: 12 }, { x: 60, y: 12 }]);
  assert.deepEqual(p.sparkPoints([7], 64, 24, 4), [{ x: 32, y: 12 }]);
  assert.deepEqual(p.sparkPoints([], 64, 24, 4), []);
  for (const point of p.sparkPoints([3, 9, 1, 4, 12, 0, 6], 64, 24, 4)) {
    assert.ok(point.x >= 4 && point.x <= 60 && point.y >= 4 && point.y <= 20, 'every point stays inside the inset');
  }
});

test('sparkPath is a smooth curve that never overshoots the values it joins', () => {
  assert.equal(p.sparkPath([]), '');
  assert.equal(p.sparkPath([{ x: 32, y: 12 }]), 'M32 12');
  // Two points: a straight segment (both control points sit on the line).
  assert.equal(p.sparkPath([{ x: 4, y: 20 }, { x: 60, y: 4 }]), 'M4 20 C22.67 14.67 41.33 9.33 60 4');
  // A peak: the tangent at the turning point is flat, so the curve cannot rise above the peak's own value.
  const numbers = (d) => d.replace(/[MC]/g, ' ').trim().split(/\s+/).map(Number);
  const series = [[10, 20, 15], [3, 9, 1, 4, 12, 0, 6], [5, 5, 5, 9], [40, 30, 24], [1, 100, 2, 99]];
  for (const values of series) {
    const points = p.sparkPoints(values, 64, 24, 4);
    const coordinates = numbers(p.sparkPath(points));
    // M x y, then per segment: c1x c1y c2x c2y x y. Each segment's control points stay between its two end values.
    for (let i = 0; i < points.length - 1; i += 1) {
      const [c1y, c2y] = [coordinates[2 + i * 6 + 1], coordinates[2 + i * 6 + 3]];
      const low = Math.min(points[i].y, points[i + 1].y) - 0.01;
      const high = Math.max(points[i].y, points[i + 1].y) + 0.01;
      assert.ok(c1y >= low && c1y <= high && c2y >= low && c2y <= high, `segment ${i} of ${values} overshoots`);
      const [c1x, c2x] = [coordinates[2 + i * 6], coordinates[2 + i * 6 + 2]];
      assert.ok(c1x > points[i].x && c2x < points[i + 1].x && c1x < c2x, 'time only moves forward');
    }
  }
  // Every point of the series is on the path.
  const path = numbers(p.sparkPath(p.sparkPoints([10, 20, 15], 64, 24, 4)));
  assert.deepEqual([path[0], path[1], path[6], path[7], path[12], path[13]], [4, 20, 32, 4, 60, 12]);
});
