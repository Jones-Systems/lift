import assert from 'node:assert/strict';
import test from 'node:test';
import { estimateOneRepMax } from '../../src/training-stats/e1rm.js';
import { createMovementGroupStats } from '../../src/training-stats/groups.js';
import { bucketStart, civilDates, createTrainingStatsService } from '../../src/training-stats/service.js';
import { withFixture } from './fixture.js';

// Two years of invented training, checked against a plain walk over every set. The service totals in SQL.
const zone = 'America/New_York', now = Date.parse('2026-11-04T12:00:00.000Z'), day = 86_400_000;
let seed = 7;
const random = (max: number) => { seed = (seed * 48271) % 2147483647; return seed % max; };

test('SQL totals, weekly groups and records equal a plain walk over every set', () => withFixture(f => {
  const one = f.account('one'), stats = createTrainingStatsService(f.db, { now: () => now }), date = civilDates(zone);
  const exercises = ['goblet-squat', 'floor-press', 'supported-row', 'calf-raise'];
  const sets: { id: string; exerciseId: string; at: string; reps: number; kg: number }[] = [], finished: string[] = [];
  f.db.transaction(() => {
    for (let back = 730; back >= 0; back -= 1 + random(4)) {
      const start = now - back * day - random(day), iso = (ms: number) => new Date(ms).toISOString();
      // Some workouts stay open past midnight, or for several days.
      const step = random(12) === 0 ? 20 * 3_600_000 : 120_000, count = 4 + random(8);
      const end = Math.min(iso(start + count * step) > iso(now) ? now : start + count * step, now);
      const session = f.session(one, iso(start), iso(end)); finished.push(date(iso(end)));
      for (let i = 0; i < count; i++) {
        const at = iso(Math.min(start + i * step, end)), exerciseId = exercises[random(4)]!, reps = 1 + random(15), kg = random(5) === 0 ? 0 : 20 + random(80) / 2;
        const status = random(9) === 0 ? 'voided' as const : 'confirmed' as const, id = session.set(exerciseId, at, reps, kg, status);
        if (status === 'confirmed') sets.push({ id, exerciseId, at, reps, kg });
      }
    }
  })();
  const volume = (rows: typeof sets) => Math.round(rows.reduce((n, x) => n + x.reps * x.kg, 0) * 100) / 100;
  for (const [bucket, count] of [['week', 104], ['month', 24], ['year', 3]] as const) {
    const result = stats.series(one, { bucket, zone, count });
    for (const item of result.items) {
      const rows = sets.filter(x => bucketStart(date(x.at), bucket) === item.start);
      assert.deepEqual(item, { start: item.start, completedSessions: finished.filter(x => bucketStart(x, bucket) === item.start).length,
        confirmedSets: rows.length, repetitions: rows.reduce((n, x) => n + x.reps, 0), volumeKg: volume(rows) });
    }
    assert.deepEqual([result.allTime.confirmedSets, result.allTime.volumeKg, result.allTime.completedSessions], [sets.length, volume(sets), finished.length]);
  }
  for (const week of ['2026-11-02', '2026-10-26', '2026-03-09', '2025-11-03']) {
    const quads = sets.filter(x => x.exerciseId === 'goblet-squat' && bucketStart(date(x.at), 'week') === week).length;
    assert.equal(createMovementGroupStats(f.db).week(one, { zone, week }).items[0]!.confirmedSets, quads, week);
  }
  const best = new Map<string, { weight: number; e1rm: number }>(), expected: [string, string, number | null][] = [];
  for (const set of [...sets].sort((a, b) => a.at < b.at ? -1 : a.at > b.at ? 1 : a.id < b.id ? -1 : 1)) {
    if (set.kg <= 0) continue;
    const seen = best.get(set.exerciseId) ?? { weight: 0, e1rm: 0 }, e1rm = estimateOneRepMax(set.kg, set.reps); best.set(set.exerciseId, seen);
    if (set.kg > seen.weight) { expected.unshift([set.id, 'weight', seen.weight || null]); seen.weight = set.kg; }
    if (e1rm !== null && e1rm > seen.e1rm) { expected.unshift([set.id, 'e1rm', seen.e1rm || null]); seen.e1rm = e1rm; }
  }
  const actual = stats.records(one, { zone, limit: 5_000 }).items.map((x): [string, string, number | null] => [x.setId, x.kind, x.previousKg]);
  assert.ok(expected.length > 15); assert.deepEqual(actual, expected);
}));

test('a weekly read reaches sets through the time-ordered workout index, not the whole history', () => withFixture(f => {
  const one = f.account('one'), seen: string[] = [], prepare = f.db.prepare.bind(f.db);
  const db = new Proxy(f.db, { get: (target, key) => key === 'prepare' ? (sql: string) => { seen.push(sql); return prepare(sql); } : typeof Reflect.get(target, key) === 'function' ? Reflect.get(target, key).bind(target) : Reflect.get(target, key) });
  createMovementGroupStats(db, { now: () => now }).week(one, { zone });
  const sql = seen.find(text => text.includes('performed_sets'))!;
  const plan = (f.db.prepare(`EXPLAIN QUERY PLAN ${sql}`).all({ accountId: one, from: '2026-11-02', to: '2026-11-09' }) as { detail: string }[]).map(row => row.detail).join('\n');
  assert.match(plan, /SEARCH w USING COVERING INDEX workout_history \(account_id=\? AND started_at<\?\)/);
  assert.match(plan, /SEARCH set_revisions USING INDEX sqlite_autoindex_set_revisions_1 \(account_id=\? AND session_id=\? AND set_id=\? AND revision=\?\)/);
  assert.match(plan, /SEARCH s USING INDEX confirmed_sets \(account_id=\? AND status=\? AND session_id=\?\)/);
}));
