const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join, resolve: resolvePath } = require('node:path');
const ts = require('typescript');

// Exact TS source transpiled in memory; the modules under test import only types, so nothing else loads.
function load(path, resolve = name => { throw new Error(`unexpected import ${name}`); }) {
  const compiled = ts.transpileModule(readFileSync(path, 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  }).outputText;
  const mod = { exports: {} };
  new Function('require', 'module', 'exports', compiled)(resolve, mod, mod.exports);
  return mod.exports;
}
const dates = load(join(__dirname, '..', 'dates.ts'));
const server = load(resolvePath(__dirname, '../../../../../../services/api/src/schedule/resolve.ts'),
  name => { assert.equal(name, '../activity/calendar.js'); return { assertCivilDate: value => value }; });

test('day numbers round trip, count from 1970-01-01 and match the server formula over a decade', () => {
  assert.equal(dates.dayNumber('1970-01-01'), 0);
  assert.equal(dates.dayNumber('1970-01-02'), 1);
  assert.equal(dates.dayNumber('1969-12-31'), -1);
  assert.equal(dates.civilFromDay(0), '1970-01-01');
  assert.equal(dates.civilFromDay(dates.dayNumber('2028-02-29')), '2028-02-29');
  for (let day = dates.dayNumber('2024-01-01'); day <= dates.dayNumber('2034-12-31'); day++) {
    const date = dates.civilFromDay(day);
    assert.equal(dates.dayNumber(date), day, date);
    assert.equal(dates.dayNumber(date), server.dayNumber(date), date);
    assert.equal(server.civilFromDay(day), date, date);
    // Same weekday as the server's formula, Monday 1 to Sunday 7.
    assert.equal(dates.isoWeekday(date), server.weekdayOf(day), date);
  }
});

test('malformed and impossible civil dates throw a RangeError instead of rolling over', () => {
  for (const bad of ['', '2026-1-1', '26-01-01', '2026-13-01', '2026-00-10', '2026-02-30', '2027-02-29', '2026-04-31',
    '2026-12-32', '2026/12/09', ' 2026-12-09', '2026-12-09T00:00:00Z', 'today']) {
    assert.throws(() => dates.dayNumber(bad), RangeError, JSON.stringify(bad));
    assert.throws(() => dates.addDays(bad, 1), RangeError, JSON.stringify(bad));
    assert.throws(() => dates.isoWeekday(bad), RangeError, JSON.stringify(bad));
  }
  assert.equal(dates.dayNumber('2028-02-29') - dates.dayNumber('2028-02-28'), 1);
  assert.equal(dates.dayNumber('2100-02-28') + 1, dates.dayNumber('2100-03-01'));
});

test('weekday and Monday arithmetic: ISO weeks start on Monday and Sunday belongs to the week before the next Monday', () => {
  assert.equal(dates.isoWeekday('1970-01-01'), 4);
  assert.equal(dates.isoWeekday('2026-12-07'), 1);
  assert.equal(dates.isoWeekday('2026-12-09'), 3);
  assert.equal(dates.isoWeekday('2026-12-13'), 7);
  assert.equal(dates.mondayOf('2026-12-07'), '2026-12-07');
  assert.equal(dates.mondayOf('2026-12-09'), '2026-12-07');
  assert.equal(dates.mondayOf('2026-12-13'), '2026-12-07');
  assert.equal(dates.mondayOf('2026-12-14'), '2026-12-14');
  assert.equal(dates.mondayOf('2027-01-01'), '2026-12-28', 'a week that spans the new year');
  assert.equal(dates.mondayOf('2025-12-31'), '2025-12-29');
});

test('addDays and daysBetween cross months, years, leap days and daylight-saving changes without drift', () => {
  assert.equal(dates.addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(dates.addDays('2027-01-01', -1), '2026-12-31');
  assert.equal(dates.addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(dates.addDays('2028-02-29', 1), '2028-03-01');
  assert.equal(dates.addDays('2026-12-09', 0), '2026-12-09');
  assert.equal(dates.addDays('2026-12-09', 62), '2027-02-09');
  assert.equal(dates.daysBetween('2026-12-09', '2026-12-10'), 1);
  assert.equal(dates.daysBetween('2026-12-10', '2026-12-09'), -1);
  assert.equal(dates.daysBetween('2026-12-09', '2026-12-09'), 0);
  const previous = process.env.TZ;
  try {
    for (const zone of ['UTC', 'America/Los_Angeles', 'America/New_York', 'Europe/London', 'Australia/Lord_Howe', 'Pacific/Kiritimati', 'Pacific/Pago_Pago']) {
      process.env.TZ = zone;
      // Clocks change on these dates in at least one of the zones above; a civil date never moves.
      for (const [from, days, to] of [['2026-03-07', 1, '2026-03-08'], ['2026-03-08', 1, '2026-03-09'], ['2026-11-01', 1, '2026-11-02'],
        ['2026-10-03', 1, '2026-10-04'], ['2026-03-28', 2, '2026-03-30']]) {
        assert.equal(dates.addDays(from, days), to, `${zone} ${from}`);
        assert.equal(dates.daysBetween(from, to), days, `${zone} ${from}`);
      }
    }
  } finally {
    if (previous === undefined) delete process.env.TZ; else process.env.TZ = previous;
  }
});

test('formatting uses the civil date itself in every device zone', () => {
  const previous = process.env.TZ;
  try {
    for (const zone of ['UTC', 'America/Los_Angeles', 'Pacific/Kiritimati', 'Pacific/Pago_Pago', 'Asia/Kolkata']) {
      process.env.TZ = zone;
      assert.equal(dates.formatDay('2026-12-09', 'short'), 'Wed, Dec 9', zone);
      assert.equal(dates.formatDay('2026-12-09', 'weekday'), 'Wed', zone);
      assert.equal(dates.formatDay('2026-12-09', 'weekdayLong'), 'Wednesday', zone);
      assert.equal(dates.formatDay('2026-12-09', 'narrow'), 'W', zone);
      assert.equal(dates.formatDay('2026-12-09', 'monthDay'), 'Dec 9', zone);
      assert.equal(dates.formatDay('2026-12-09', 'long'), 'Wednesday, December 9', zone);
      assert.equal(dates.formatDay('2027-01-01', 'short'), 'Fri, Jan 1', zone);
    }
  } finally {
    if (previous === undefined) delete process.env.TZ; else process.env.TZ = previous;
  }
  assert.throws(() => dates.formatDay('2026-02-30', 'short'), RangeError);
});

test('week ranges are compact inside a month and spell both months across a boundary', () => {
  assert.equal(dates.formatRange('2026-12-07', '2026-12-13'), 'Dec 7–13');
  assert.equal(dates.formatRange('2026-12-28', '2027-01-03'), 'Dec 28–Jan 3');
  assert.equal(dates.formatRange('2026-11-30', '2026-12-06'), 'Nov 30–Dec 6');
  assert.equal(dates.formatRange('2026-12-14', '2026-12-20'), 'Dec 14–20');
});

test('exact times split into a 12-hour face and join back to the stored 24-hour value, including noon and midnight', () => {
  assert.deepEqual(dates.splitExact('00:00'), { hour: 12, minute: 0, pm: false });
  assert.deepEqual(dates.splitExact('00:15'), { hour: 12, minute: 15, pm: false });
  assert.deepEqual(dates.splitExact('06:30'), { hour: 6, minute: 30, pm: false });
  assert.deepEqual(dates.splitExact('11:45'), { hour: 11, minute: 45, pm: false });
  assert.deepEqual(dates.splitExact('12:00'), { hour: 12, minute: 0, pm: true });
  assert.deepEqual(dates.splitExact('12:30'), { hour: 12, minute: 30, pm: true });
  assert.deepEqual(dates.splitExact('18:30'), { hour: 6, minute: 30, pm: true });
  assert.deepEqual(dates.splitExact('23:59'), { hour: 11, minute: 59, pm: true });
  for (let hour = 0; hour < 24; hour++) for (const minute of [0, 15, 30, 45, 59]) {
    const at = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
    assert.equal(dates.joinExact(dates.splitExact(at)), at);
  }
  assert.equal(dates.joinExact({ hour: 12, minute: 0, pm: false }), '00:00');
  assert.equal(dates.joinExact({ hour: 12, minute: 0, pm: true }), '12:00');
  assert.equal(dates.joinExact({ hour: 1, minute: 5, pm: true }), '13:05');
  // Anything that is not HH:MM falls back to a usable evening face instead of throwing.
  for (const bad of ['', '6:30', '24:00', '12:60', 'noon']) assert.deepEqual(dates.splitExact(bad), { hour: 6, minute: 0, pm: true }, bad);
});

test('time labels: nothing for any time, the band name, or a 12-hour exact time', () => {
  assert.equal(dates.formatTime(undefined), null);
  assert.equal(dates.formatTime({ kind: 'any' }), null);
  assert.equal(dates.formatTime({ kind: 'morning' }), 'Morning');
  assert.equal(dates.formatTime({ kind: 'afternoon' }), 'Afternoon');
  assert.equal(dates.formatTime({ kind: 'evening' }), 'Evening');
  assert.equal(dates.formatTime({ kind: 'exact', at: '18:30' }), '6:30 PM');
  assert.equal(dates.formatTime({ kind: 'exact', at: '07:05' }), '7:05 AM');
  assert.equal(dates.formatTime({ kind: 'exact', at: '00:00' }), '12:00 AM');
  assert.equal(dates.formatTime({ kind: 'exact', at: '12:00' }), '12:00 PM');
});

test('sameTime treats a missing time as any time and compares exact values', () => {
  assert.equal(dates.sameTime(undefined, undefined), true);
  assert.equal(dates.sameTime(undefined, { kind: 'any' }), true);
  assert.equal(dates.sameTime({ kind: 'any' }, undefined), true);
  assert.equal(dates.sameTime({ kind: 'morning' }, { kind: 'morning' }), true);
  assert.equal(dates.sameTime({ kind: 'morning' }, { kind: 'evening' }), false);
  assert.equal(dates.sameTime({ kind: 'morning' }, undefined), false);
  assert.equal(dates.sameTime({ kind: 'exact', at: '18:30' }, { kind: 'exact', at: '18:30' }), true);
  assert.equal(dates.sameTime({ kind: 'exact', at: '18:30' }, { kind: 'exact', at: '18:45' }), false);
  assert.equal(dates.sameTime({ kind: 'exact', at: '18:00' }, { kind: 'evening' }), false);
});

test('the device date and zone come from the device clock and fall back safely', () => {
  assert.equal(dates.deviceCivilToday(new Date(2026, 11, 9, 23, 59, 59)), '2026-12-09');
  assert.equal(dates.deviceCivilToday(new Date(2026, 0, 1, 0, 0, 0)), '2026-01-01');
  assert.equal(dates.deviceCivilToday(new Date(2027, 1, 3, 12)), '2027-02-03');
  const zone = dates.deviceZone();
  assert.equal(typeof zone, 'string');
  assert.ok(zone.length > 0);
  const real = Intl.DateTimeFormat;
  try {
    Intl.DateTimeFormat = function broken() { throw new Error('no Intl'); };
    assert.equal(dates.deviceZone(), 'UTC');
    Intl.DateTimeFormat = function empty() { return { resolvedOptions: () => ({ timeZone: '' }) }; };
    assert.equal(dates.deviceZone(), 'UTC');
  } finally { Intl.DateTimeFormat = real; }
});
