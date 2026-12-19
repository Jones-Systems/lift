const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { dirname, resolve } = require('node:path');
const ts = require('typescript');

// Transpile the actual TypeScript modules in memory; native modules are stubbed.
function loader(stubs = {}) {
  const cache = new Map();
  const load = file => {
    if (cache.has(file)) return cache.get(file).exports;
    const mod = { exports: {} }; cache.set(file, mod);
    const out = ts.transpileModule(readFileSync(file, 'utf8'), { fileName: file,
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText;
    const req = name => {
      if (Object.hasOwn(stubs, name)) return stubs[name];
      if (name.startsWith('.')) return load(resolve(dirname(file), name) + '.ts');
      throw new Error(`Unexpected import ${name} from ${file}`);
    };
    new Function('require', 'module', 'exports', out)(req, mod, mod.exports);
    return mod.exports;
  };
  return relative => load(resolve(__dirname, '..', relative));
}

const wp = loader()('v3/weekPlacement.ts');

test('moveWorkoutDay: pick up a workout day, then place it on a rest day; the count never changes', () => {
  const start = [3, 5, 7];
  const pick = wp.moveWorkoutDay(start, null, 5);
  assert.deepEqual(pick, { weekdays: [3, 5, 7], picked: 5, refused: false, changed: true });
  const place = wp.moveWorkoutDay(start, 5, 2);
  assert.deepEqual(place, { weekdays: [2, 3, 7], picked: null, refused: false, changed: true });
  assert.equal(place.weekdays.length, 3);
});

test('moveWorkoutDay: tapping the picked day puts it down, another workout day moves the pick', () => {
  assert.deepEqual(wp.moveWorkoutDay([3, 5, 7], 5, 5), { weekdays: [3, 5, 7], picked: null, refused: false, changed: true });
  assert.deepEqual(wp.moveWorkoutDay([3, 5, 7], 5, 3), { weekdays: [3, 5, 7], picked: 3, refused: false, changed: true });
});

test('moveWorkoutDay: a rest day with nothing picked up is refused and nothing changes', () => {
  assert.deepEqual(wp.moveWorkoutDay([3, 5, 7], null, 1), { weekdays: [3, 5, 7], picked: null, refused: true, changed: false });
});

test('moveWorkoutDay sorts and never mutates the input', () => {
  const input = [7, 3, 5];
  const result = wp.moveWorkoutDay(input, 7, 1);
  assert.deepEqual(result.weekdays, [1, 3, 5]);
  assert.deepEqual(input, [7, 3, 5]);
});

test('weekGrid: seven equal columns from one width, so the ribbon and the card align', () => {
  const grid = wp.weekGrid(350);
  assert.equal(grid.length, 7);
  assert.equal(grid[0], 25);
  assert.equal(grid[6], 325);
  for (let i = 1; i < 7; i += 1) assert.ok(Math.abs(grid[i] - grid[i - 1] - 50) < 1e-9);
  assert.deepEqual(wp.weekGrid(Number.NaN), [0, 0, 0, 0, 0, 0, 0]);
  assert.deepEqual(wp.weekGrid(-10), [0, 0, 0, 0, 0, 0, 0]);
});

test('labels name the days in week order', () => {
  assert.equal(wp.weekLabel([7, 3, 5]), 'Wed · Fri · Sun');
  assert.equal(wp.weekLongLabel([5, 3]), 'Wednesday, Friday');
  assert.equal(wp.weekLabel([]), '');
});

test('weekDates gives the next occurrence of each weekday at local noon', () => {
  const today = new Date(2026, 11, 2, 18, 30); // Wednesday 2 December 2026
  const dates = wp.weekDates(today);
  assert.equal(dates.length, 7);
  assert.deepEqual(dates.map(date => date.getDate()), [7, 8, 2, 3, 4, 5, 6]);
  assert.ok(dates.every(date => date.getHours() === 12));
  assert.equal(wp.shortDay(dates[2]), 'Wed, Dec 2');
  assert.equal(wp.shortDay(dates[4]), 'Fri, Dec 4');
  assert.equal(wp.shortDay(dates[6]), 'Sun, Dec 6');
});

test('weekDates crosses a month and a year end', () => {
  const dates = wp.weekDates(new Date(2026, 11, 30, 9)); // Wednesday 30 December
  assert.equal(wp.shortDay(dates[2]), 'Wed, Dec 30');
  assert.equal(wp.shortDay(dates[3]), 'Thu, Dec 31');
  assert.equal(wp.shortDay(dates[4]), 'Fri, Jan 1');
});

test('longDate, shortDay and parseCivil agree on the civil day', () => {
  assert.equal(wp.longDate(new Date(2026, 11, 2, 12)), 'Wednesday, December 2');
  assert.equal(wp.shortDay('2026-12-02'), 'Wed, Dec 2');
  const parsed = wp.parseCivil('2026-03-08');
  assert.deepEqual([parsed.getFullYear(), parsed.getMonth(), parsed.getDate(), parsed.getHours()], [2026, 2, 8, 12]);
});

test('commitmentEnd is the start plus 27 days, across month ends and a leap day', () => {
  assert.equal(wp.shortDay(wp.commitmentEnd('2026-12-02')), 'Tue, Dec 29');
  assert.equal(wp.shortDay(wp.commitmentEnd('2026-12-10')), 'Wed, Jan 6');
  assert.equal(wp.shortDay(wp.commitmentEnd('2028-02-10')), 'Wed, Mar 8');
  assert.equal(wp.shortDay(wp.commitmentEnd('2026-12-02', 1)), 'Tue, Dec 8');
});
