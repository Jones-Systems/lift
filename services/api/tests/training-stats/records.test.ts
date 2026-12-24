import assert from 'node:assert/strict';
import test from 'node:test';
import { createTrainingStatsService } from '../../src/training-stats/service.js';
import { withFixture } from './fixture.js';

const now = () => Date.parse('2026-11-04T12:00:00.000Z');
const zone = 'America/New_York';
const brief = (items: { kind: string; date: string; weightKg: number; reps: number; e1rmKg: number | null; previousKg: number | null }[]) =>
  items.map(x => [x.date, x.kind, x.weightKg, x.reps, x.e1rmKg, x.previousKg]);

test('records are detected in logged order, newest first, so a later lighter set is not a record', () => withFixture(f => {
  const one = f.account('one'), stats = createTrainingStatsService(f.db, { now });
  const a = f.session(one, '2026-10-01T14:00:00.000Z');
  a.set('goblet-squat', '2026-10-01T14:01:00.000Z', 10, 20); // baseline: weight 20, e1RM 26.67
  a.set('goblet-squat', '2026-10-01T14:02:00.000Z', 12, 20); // same weight, more reps: e1RM 28 only
  const b = f.session(one, '2026-10-08T14:00:00.000Z');
  b.set('goblet-squat', '2026-10-08T14:01:00.000Z', 3, 24); // heavier: weight record, e1RM 26.4 is not
  b.set('goblet-squat', '2026-10-08T14:02:00.000Z', 15, 22); // lighter than 24, reps above the cap: nothing
  const c = f.session(one, '2026-10-15T14:00:00.000Z');
  c.set('goblet-squat', '2026-10-15T14:01:00.000Z', 2, 20); // later and lighter: nothing
  c.set('goblet-squat', '2026-10-15T14:02:00.000Z', 15, 26); // heavier, but no e1RM above 12 reps
  c.set('goblet-squat', '2026-10-15T14:03:00.000Z', 8, 25); // e1RM 31.67
  c.set('goblet-squat', '2026-10-15T14:04:00.000Z', 8, 25, 'voided');
  c.set('goblet-squat', '2026-10-15T14:05:00.000Z', 1, 40, 'draft');
  const result = stats.records(one, { zone, limit: 50 });
  assert.deepEqual(brief(result.items), [
    ['2026-10-15', 'e1rm', 25, 8, 31.67, 28],
    ['2026-10-15', 'weight', 26, 15, null, 24],
    ['2026-10-08', 'weight', 24, 3, 26.4, 20],
    ['2026-10-01', 'e1rm', 20, 12, 28, 26.67],
    ['2026-10-01', 'e1rm', 20, 10, 26.67, null],
    ['2026-10-01', 'weight', 20, 10, 26.67, null],
  ]);
  assert.equal(result.nextBefore, null);
  assert.deepEqual(result.e1rm, { formula: 'epley', maxReps: 12, label: 'estimated' });
  assert.equal('coverage' in result, false);
}));

test('records are tracked per movement and paged with an opaque cursor', () => withFixture(f => {
  const one = f.account('one'), stats = createTrainingStatsService(f.db, { now });
  const s = f.session(one, '2026-11-02T14:00:00.000Z');
  s.set('floor-press', '2026-11-02T14:01:00.000Z', 5, 30);
  s.set('supported-row', '2026-11-02T14:02:00.000Z', 5, 20);
  s.set('floor-press', '2026-11-02T14:03:00.000Z', 5, 32.5);
  s.set('calf-raise', '2026-11-02T14:04:00.000Z', 15, 0); // unloaded sets never set a load record
  const all = stats.records(one, { zone, limit: 50 }).items;
  assert.deepEqual(all.map(x => [x.exerciseId, x.kind, x.weightKg]), [
    ['floor-press', 'e1rm', 32.5], ['floor-press', 'weight', 32.5], ['supported-row', 'e1rm', 20], ['supported-row', 'weight', 20],
    ['floor-press', 'e1rm', 30], ['floor-press', 'weight', 30]]);
  const { version } = stats.records(one, { zone, limit: 1 });
  const pages: typeof all[] = []; let before: string | undefined;
  do {
    const page = stats.records(one, { zone, limit: 4, before });
    assert.equal(page.version, version); pages.push(page.items); before = page.nextBefore ?? undefined;
  } while (before);
  assert.deepEqual(pages.map(page => page.length), [4, 2]);
  assert.deepEqual(pages.flat(), all);
  for (const cursor of ['%%%', Buffer.from('{"setId":"x"}').toString('base64url'), Buffer.from('{"setId":"missing","kind":"weight"}').toString('base64url')])
    assert.throws(() => stats.records(one, { zone, limit: 4, before: cursor }), { status: 422, code: 'invalid_cursor' });
}));

test('removing or editing a record changes the version on every page, even when the cursor still exists', () => withFixture(f => {
  const one = f.account('one'), stats = createTrainingStatsService(f.db, { now });
  const s = f.session(one, '2026-11-02T14:00:00.000Z');
  s.set('floor-press', '2026-11-02T14:01:00.000Z', 15, 48); s.set('floor-press', '2026-11-02T14:02:00.000Z', 15, 50);
  const top = s.set('floor-press', '2026-11-02T14:03:00.000Z', 15, 54);
  const first = stats.records(one, { zone, limit: 2 }), next = () => stats.records(one, { zone, limit: 2, before: first.nextBefore! });
  assert.deepEqual(first.items.map(x => x.weightKg), [54, 50]); assert.equal(next().version, first.version);
  f.db.prepare('UPDATE performed_sets SET weight_kg=53 WHERE id=?').run(top);
  assert.notEqual(next().version, first.version);
  f.db.prepare("UPDATE performed_sets SET status='voided' WHERE id=?").run(top);
  assert.deepEqual(next().items.map(x => x.weightKg), [48]); assert.notEqual(next().version, first.version);
}));

test('source sets with unknown load are excluded from records and reported by coverage', () => withFixture(f => {
  const one = f.account('one'), stats = createTrainingStatsService(f.db, { now });
  const s = f.session(one, '2026-11-02T14:00:00.000Z');
  s.sourceSet('dumbbell-hinge', '2026-11-02T14:01:00.000Z', 8);
  s.set('dumbbell-hinge', '2026-11-02T14:02:00.000Z', 8, 30);
  const result = stats.records(one, { zone, limit: 10 });
  assert.deepEqual(result.items.map(x => x.kind), ['e1rm', 'weight']);
  assert.deepEqual(result.coverage, { repetitionSets: 2, loadSets: 1, practiceSets: 0 });
}, { sourceSets: true }));
