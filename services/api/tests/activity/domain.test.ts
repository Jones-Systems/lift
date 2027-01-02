import test from 'node:test';
import assert from 'node:assert/strict';
import { addCalendarDays, assertCivilDate, dayBoundaries, localDate, replayAdherence, metricIssues,
  distanceMetres, kilogramsPerPound, paceMetresPerSecond, speedMetresPerSecond } from '../../src/activity/index.js';
import * as s from '../../src/activity/schemas.js';
import { dateRange, isoWeekday, monthKey } from '../../src/activity/calendar.js';
import { DomainError } from '../../src/errors.js';
import { entryInput } from './fixture.js';

test('civil arithmetic, strict month lengths and frozen capture reference cross DST', () => {
  assert.equal(localDate('2026-03-09T04:30:00Z', 'America/New_York'), '2026-03-09');
  assert.equal(addCalendarDays('2026-03-09', -1), '2026-03-08');
  assert.equal(addCalendarDays('2028-03-01', -1), '2028-02-29');
  assert.equal(addCalendarDays('2026-01-01', -1), '2025-12-31');
  assert.throws(() => assertCivilDate('2027-02-29'));
  assert.throws(() => assertCivilDate('2026-04-31'));
  assert.equal(localDate('2026-10-01T18:30:00Z', 'Asia/Kathmandu'), '2026-10-02');
});
test('next local day has 23 or 25 hours; skipped civil dates reject', () => {
  const spring = dayBoundaries('2026-03-08', 'America/New_York');
  assert.deepEqual(spring, { dayStartAt: '2026-03-08T05:00:00.000Z', dayEndAt: '2026-03-09T04:00:00.000Z' });
  const fall = dayBoundaries('2026-11-01', 'America/New_York');
  assert.deepEqual(fall, { dayStartAt: '2026-11-01T04:00:00.000Z', dayEndAt: '2026-11-02T05:00:00.000Z' });
  const kathmandu = dayBoundaries('2026-10-01', 'Asia/Kathmandu');
  assert.equal(kathmandu.dayStartAt, '2026-09-30T18:15:00.000Z');
  assert.throws(() => dayBoundaries('2011-12-30', 'Pacific/Apia'), /nonexistent_activity_date/);
});
test('load missing, zero, unknown and not applicable are distinct; strict payloads reject transcripts', () => {
  assert.equal(s.load.parse({ state: 'knownValue', value: 0, unit: 'kg', basis: 'unspecified' }).state, 'knownValue');
  assert.equal(s.load.parse({ state: 'unknown', confirmed: true }).state, 'unknown');
  assert.equal(s.load.parse({ state: 'notApplicable', reason: 'unloaded' }).state, 'notApplicable');
  assert.equal(s.activityItem.safeParse({ id: 'item', exercise: { source: 'global', id: 'global-press' } }).success, false);
  for (const value of [-1, NaN, Infinity, 501]) assert.equal(s.load.safeParse({ state: 'knownValue', value, unit: 'kg', basis: 'total' }).success, false);
  assert.equal(s.load.safeParse({ state: 'unknown', confirmed: true, value: 0 }).success, false);
  assert.equal(s.activityWrite.safeParse({ ...entryInput('draft'), transcript: 'synthetic forbidden' }).success, false);
});
test('exact unit factors and sexagesimal pace survive; contradictory metrics require review', () => {
  assert.equal(distanceMetres({ value: 1, unit: 'mi' }), 1609.344);
  assert.equal(kilogramsPerPound, 0.45359237);
  assert.equal(paceMetresPerSecond({ secondsPerUnit: 510, unit: 'mi' }), 1609.344 / 510);
  assert.equal(speedMetresPerSecond({ value: 1, unit: 'mi/h' }), 1609.344 / 3600);
  const item = s.activityItem.parse({ id: 'run', exercise: { source: 'global', id: 'global-press' },
    load: { state: 'notApplicable', reason: 'timedActivity' }, durationSeconds: 3360, pace: { secondsPerUnit: 510, unit: 'mi' } });
  assert.deepEqual(metricIssues(item, 'items[0]'), []);
  assert.equal(item.distance, undefined);
  assert.deepEqual(metricIssues({ ...item, distance: { value: 1, unit: 'mi' } }, 'items[0]'), ['items[0]']);
  assert.ok(metricIssues({ ...item, splits: [{ id: 'split', sequence: 1, durationSeconds: 3000 }], splitCoverage: 'complete' }, 'items[0]').includes('items[0].splits'));
  assert.deepEqual(metricIssues({ ...item, splits: [{ id: 'split', sequence: 1, durationSeconds: 3000 }], splitCoverage: 'partial' }, 'items[0]'), []);
});

test('regression: partial-split distance exceeding declared item distance flags metric review', () => {
  const base = s.activityItem.parse({
    id: 'run', exercise: { source: 'global', id: 'global-press' },
    load: { state: 'notApplicable', reason: 'timedActivity' },
    durationSeconds: 1800, distance: { value: 5, unit: 'km' },
  });
  const excessivePartial = s.activityItem.parse({
    ...base,
    splitCoverage: 'partial',
    splits: [
      { id: 's1', sequence: 1, durationSeconds: 900, distance: { value: 10, unit: 'km' } },
      { id: 's2', sequence: 2, durationSeconds: 900 },
    ],
  });
  assert.deepEqual(metricIssues(excessivePartial, 'items[0]'), ['items[0].splits']);

  const validPartial = s.activityItem.parse({
    ...base,
    splitCoverage: 'partial',
    splits: [
      { id: 's1', sequence: 1, durationSeconds: 900, distance: { value: 2, unit: 'km' } },
      { id: 's2', sequence: 2, durationSeconds: 900 },
    ],
  });
  assert.deepEqual(metricIssues(validPartial, 'items[0]'), []);

  const validComplete = s.activityItem.parse({
    ...base,
    splitCoverage: 'complete',
    splits: [
      { id: 's1', sequence: 1, durationSeconds: 900, distance: { value: 2, unit: 'km' } },
      { id: 's2', sequence: 2, durationSeconds: 900, distance: { value: 3, unit: 'km' } },
    ],
  });
  assert.deepEqual(metricIssues(validComplete, 'items[0]'), []);
});
const replay = (activityDates: string[]) => replayAdherence({ timeZone: 'America/New_York', asOf: '2026-10-06T16:00:00Z',
  days: ['01', '02', '03', '04', '05'].map(day => ({ localDate: `2026-10-${day}`, expectation: day === '02' ? 'rest' : 'workout', hasActivity: activityDates.includes(day) })) });
test('replay oracle backfill and void move the sole monthly allowance deterministically', () => {
  const first = replay(['01', '04']);
  assert.deepEqual(first.days.map(x => x.state), ['activityRecorded', 'plannedRest', 'protectedMiss', 'activityRecorded', 'missed']);
  assert.equal(first.currentPlanDays, 0); assert.equal(first.longestPlanDays, 4);
  const repaired = replay(['01', '03', '04']);
  assert.equal(repaired.currentPlanDays, 5); assert.equal(repaired.longestPlanDays, 5);
  assert.equal(repaired.monthlyAllowance.protectedDate, '2026-10-05');
  assert.equal(repaired.satisfiedDaysInCurrentStreak, 4); assert.equal(repaired.protectedDaysInCurrentStreak, 1);
  assert.deepEqual(replay(['01', '04']), first);
  assert.deepEqual(replay(['04', '03', '01']), repaired);
  assert.equal(repaired.days.at(-1)?.actual, 'not_met');
});
test('no starting grace, next calendar month renews without banking, pending rest does not accrue', () => {
  const result = replayAdherence({ timeZone: 'UTC', asOf: '2026-11-02T12:00:00Z', days: [
    { localDate: '2026-10-29', expectation: 'workout', hasActivity: false },
    { localDate: '2026-10-30', expectation: 'rest', hasActivity: true },
    { localDate: '2026-10-31', expectation: 'workout', hasActivity: false },
    { localDate: '2026-11-01', expectation: 'workout', hasActivity: false },
    { localDate: '2026-11-02', expectation: 'rest', hasActivity: true },
    { localDate: '2026-11-03', expectation: 'rest', hasActivity: true },
  ] });
  assert.deepEqual(result.days.map(x => x.state), ['missed', 'plannedRest', 'protectedMiss', 'protectedMiss', 'pending']);
  assert.equal(result.currentPlanDays, 3); assert.equal(result.monthlyAllowance.remaining, 0);
  assert.deepEqual(result.allocations, Object.assign(Object.create(null), { '2026-10': '2026-10-31', '2026-11': '2026-11-01' }));
});
test('unknown coverage and skipped input dates break continuity and longest recomputes', () => {
  const result = replayAdherence({ timeZone: 'UTC', asOf: '2026-10-04T12:00:00Z', days: [
    { localDate: '2026-10-01', expectation: 'rest', hasActivity: false },
    { localDate: '2026-10-03', expectation: null, hasActivity: true },
    { localDate: '2026-10-04', expectation: 'workout', hasActivity: true },
  ] });
  assert.equal(result.currentPlanDays, 1); assert.equal(result.longestPlanDays, 1);
  assert.throws(() => replayAdherence({ timeZone: 'UTC', asOf: '2026-10-04T12:00:00Z', days: [result.days[0]!, result.days[0]!].map(x => ({ localDate: x.localDate, expectation: null, hasActivity: false })) }));
});

test('regression: a date range ending on 9999-12-31 is enumerated instead of rejected as an invalid date', () => {
  // Before the fix dateRange stepped past `to` and threw invalid_activity_date for these accepted civil dates.
  assert.deepEqual(dateRange('9999-12-31', '9999-12-31'), ['9999-12-31']);
  assert.deepEqual(dateRange('9999-12-30', '9999-12-31'), ['9999-12-30', '9999-12-31']);
  assert.equal(dateRange('9999-01-01', '9999-12-31', 365).at(-1), '9999-12-31');
});
test('regression: offsets beyond the ECMAScript date range fail as invalid_activity_date, not a RangeError', () => {
  // Before the fix these leaked `RangeError: Invalid time value` from Date#toISOString.
  for (const amount of [100_000_000, -100_000_000, 1e15, Number.MAX_SAFE_INTEGER, -Number.MAX_SAFE_INTEGER]) {
    assert.throws(() => addCalendarDays('2026-01-01', amount),
      (error: unknown) => error instanceof DomainError && error.status === 422 && error.code === 'invalid_activity_date');
  }
});

// Seeded property checks against an independent proleptic Gregorian day-number oracle (H. Hinnant's algorithms).
// Each case derives from PROPERTY_SEED + its index, so a failure message replays exactly.
const PROPERTY_SEED = 0x5eed2026;
const PROPERTY_CASES = 250;
type Random = ReturnType<typeof seeded>;
function seeded(seed: number) {
  let state = seed >>> 0;
  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (min: number, max: number): number => min + Math.floor(next() * (max - min + 1));
  return { int, pick: <T>(values: readonly T[]): T => values[int(0, values.length - 1)]!, chance: (p: number): boolean => next() < p };
}
function forCases(name: string, check: (r: Random) => void): void {
  for (let index = 0; index < PROPERTY_CASES; index++) {
    try { check(seeded(PROPERTY_SEED + index)); } catch (error) {
      throw new Error(`${name}: seed ${PROPERTY_SEED} case ${index}: ${(error as Error).message}`, { cause: error });
    }
  }
}
function daysFromCivil(year: number, month: number, day: number): number {
  const y = year - (month <= 2 ? 1 : 0), era = Math.floor(y / 400), yoe = y - era * 400;
  const doy = Math.floor((153 * (month + (month > 2 ? -3 : 9)) + 2) / 5) + day - 1;
  return era * 146097 + yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy - 719468;
}
function civilFromDays(days: number): string {
  const z = days + 719468, era = Math.floor(z / 146097), doe = z - era * 146097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100)), mp = Math.floor((5 * doy + 2) / 153);
  const day = doy - Math.floor((153 * mp + 2) / 5) + 1, month = mp + (mp < 10 ? 3 : -9), year = yoe + era * 400 + (month <= 2 ? 1 : 0);
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}
const dayNumber = (date: string): number => daysFromCivil(Number(date.slice(0, 4)), Number(date.slice(5, 7)), Number(date.slice(8, 10)));
const FIRST = daysFromCivil(1900, 1, 1), LAST = daysFromCivil(9999, 12, 31);
const arbitraryDay = (r: Random): number => r.pick([FIRST, LAST, FIRST + r.int(0, 3), LAST - r.int(0, 3), r.int(FIRST, LAST),
  daysFromCivil(r.int(1900, 2100), r.int(1, 12), 1) - r.int(0, 1)]);
// Guards against a vacuous generator: every named branch must actually occur at least `minimum` times.
function covered(seen: ReadonlyMap<string, number>, expected: readonly string[], minimum: number): void {
  for (const name of expected) assert.ok((seen.get(name) ?? 0) >= minimum, `generator covered ${name} ${seen.get(name) ?? 0} times`);
}
const tally = (seen: Map<string, number>, name: string) => seen.set(name, (seen.get(name) ?? 0) + 1);
const domainFailure = (effect: () => unknown, code?: string) => assert.throws(effect, (error: unknown) => {
  assert.ok(error instanceof DomainError, `expected a domain error, got ${String(error)}`);
  assert.equal(error.status, 422);
  if (code) assert.equal(error.code, code);
  return true;
});

test('property: civil-date admission matches the oracle for 1900-01-01 through 9999-12-31', () => {
  const seen = new Map<string, number>();
  forCases('assertCivilDate', r => {
    const year = r.pick([1899, 1900, 2000, 2100, 2024, 9999, r.int(1900, 9999), r.int(0, 1899)]);
    const month = r.int(0, 13), day = r.pick([0, 1, 28, 29, 30, 31, 32, r.int(1, 31)]);
    const date = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const valid = year >= 1900 && month >= 1 && month <= 12 && day >= 1 && civilFromDays(daysFromCivil(year, month, day)) === date;
    tally(seen, valid ? 'valid' : 'invalid');
    if (valid) assert.equal(assertCivilDate(date), date);
    else domainFailure(() => assertCivilDate(date), 'invalid_activity_date');
    domainFailure(() => assertCivilDate(r.pick([` ${date}`, `${date}T00:00`, date.replaceAll('-', '/'), date.slice(1), `+${date}`])));
  });
  covered(seen, ['valid', 'invalid'], 50);
});

test('property: calendar arithmetic matches the oracle, inverts exactly and fails only as a domain error', () => {
  const seen = new Map<string, number>();
  forCases('addCalendarDays', r => {
    const start = arbitraryDay(r), date = civilFromDays(start);
    const amount = r.pick([r.int(-3, 3), r.int(-400, 400), r.int(-60_000, 60_000), r.int(-4_000_000, 4_000_000),
      r.pick([1, -1]) * r.pick([LAST - FIRST, LAST - FIRST + 1, 100_000_000, 200_000_000, 1e15, Number.MAX_SAFE_INTEGER])]);
    const target = start + amount;
    tally(seen, target < FIRST || target > LAST ? 'out of range' : 'in range');
    if (target < FIRST || target > LAST) { domainFailure(() => addCalendarDays(date, amount), 'invalid_activity_date'); return; }
    const result = addCalendarDays(date, amount);
    assert.equal(result, civilFromDays(target));
    assert.equal(addCalendarDays(result, -amount), date);
    assert.equal(isoWeekday(result), ((isoWeekday(date) - 1 + amount) % 7 + 7) % 7 + 1);
    assert.equal(monthKey(result), result.slice(0, 7));
    domainFailure(() => addCalendarDays(date, r.pick([0.5, NaN, Infinity, -Infinity, Number.MAX_SAFE_INTEGER + 1])), 'invalid_calendar_offset');
  });
  covered(seen, ['in range', 'out of range'], 25);
});

test('property: date ranges enumerate each civil day once, inclusively, through the last supported date', () => {
  const seen = new Map<string, number>();
  forCases('dateRange', r => {
    const from = r.chance(0.3) ? LAST - r.int(0, 400) : arbitraryDay(r);
    const span = r.pick([0, 1, r.int(0, 365), 365, 366, r.int(367, 800)]);
    const to = Math.min(LAST, from + span), fromDate = civilFromDays(from), toDate = civilFromDays(to);
    tally(seen, to - from + 1 > 366 ? 'too large' : to === LAST ? 'ends on last date' : 'enumerated');
    if (to - from + 1 > 366) { domainFailure(() => dateRange(fromDate, toDate), 'activity_range_too_large'); return; }
    const days = dateRange(fromDate, toDate);
    assert.equal(days.length, to - from + 1);
    days.forEach((day, index) => assert.equal(day, civilFromDays(from + index)));
    if (to > from) domainFailure(() => dateRange(toDate, fromDate), 'invalid_activity_range');
  });
  covered(seen, ['too large', 'ends on last date', 'enumerated'], 10);
});

const ZONES = ['UTC', 'America/New_York', 'America/Sao_Paulo', 'America/Havana', 'America/St_Johns', 'Europe/Dublin', 'Africa/Casablanca',
  'Asia/Tehran', 'Asia/Kathmandu', 'Australia/Lord_Howe', 'Pacific/Chatham', 'Pacific/Apia', 'Pacific/Kiritimati'] as const;

test('property: every instant lies inside the local day whose boundaries it resolves to', () => {
  const seen = new Map<string, number>();
  forCases('dayBoundaries', r => {
    const zone = r.pick(ZONES);
    tally(seen, zone);
    const instant = r.chance(0.5) ? r.int(Date.UTC(1971, 0, 1), Date.UTC(2037, 11, 31))
      : Date.UTC(r.int(1990, 2030), r.pick([2, 3, 9, 10]), r.int(1, 28), r.int(0, 23), r.pick([0, 30, 59]));
    const date = localDate(instant, zone);
    const { dayStartAt, dayEndAt } = dayBoundaries(date, zone);
    const start = Date.parse(dayStartAt), end = Date.parse(dayEndAt);
    assert.ok(start <= instant && instant < end, `${new Date(instant).toISOString()} outside ${dayStartAt}..${dayEndAt} for ${date} ${zone}`);
    assert.equal(localDate(start, zone), date);
    assert.equal(localDate(end - 1, zone), date);
    assert.ok(localDate(start - 1, zone) < date && localDate(end, zone) > date);
    assert.ok(end - start > 0 && end - start <= 48 * 3_600_000);
  });
  covered(seen, ZONES, 5);
});
