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
const r = loader()('v3/readyModel.ts');

const exercises = [
  { id: 'goblet-squat', name: 'Goblet squat' }, { id: 'hip-hinge', name: 'Hip hinge' }, { id: 'row', name: 'Dumbbell row' },
  { id: 'press', name: 'Overhead press' }, { id: 'carry', name: 'Suitcase carry' }, { id: 'plank', name: 'Plank' },
];
const legacy = (ids, extra = {}) => ({ id: 'plan1', name: 'Strength basics', minutes: 35, archived: false, items: ids.map(exerciseId => ({ exerciseId })), ...extra });
const source = (ids, duration = { minMinutes: 30, maxMinutes: 40 }, extra = {}) => ({
  schema: 'form.source-prescription-plan/v1', id: 'plan2', name: 'Source plan', archived: false, duration,
  items: ids.map(exerciseId => ({ registeredDomain: { exerciseId } })), ...extra });
const summary = (plan, extra = {}) => r.readySummary({ name: 'Alex', plan, exercises, weekdays: [3, 5, 7], scheduled: true, ...extra });

test('a legacy plan has no schema field; a source plan does', () => {
  assert.equal(r.isLegacyPlan(legacy([])), true);
  assert.equal(r.isLegacyPlan(source([])), false);
});

test('duration shows the legacy minutes and the source range, collapsing an equal range', () => {
  assert.equal(r.planDuration(legacy([])), '35 min');
  assert.equal(r.planDuration(source([])), '30–40 min');
  assert.equal(r.planDuration(source([], { minMinutes: 35, maxMinutes: 35 })), '35 min');
});

test('the summary names the plan, its movements, its days and the injury note from verified fields only', () => {
  const s = summary(legacy(['goblet-squat', 'hip-hinge', 'row']), { injury: { areas: ['knee'], worsening: null, skipped: false } });
  assert.equal(s.title, 'Alex, your first plan is ready.');
  assert.equal(s.planName, 'Strength basics');
  assert.equal(s.duration, '35 min');
  assert.deepEqual(s.movements, ['Goblet squat', 'Hip hinge', 'Dumbbell row']);
  assert.equal(s.more, 0);
  assert.equal(s.days, 'Wed · Fri · Sun');
  assert.equal(s.injury, 'Your knee is noted.');
});

test('days appear only when the schedule stage finished, and an injury note only when an area was given', () => {
  const plan = legacy(['row']);
  assert.equal(summary(plan, { scheduled: false }).days, null);
  assert.equal(summary(plan, { weekdays: null }).days, null);
  assert.equal(summary(plan, { weekdays: [] }).days, null);
  assert.equal(summary(plan).injury, null);
  assert.equal(summary(plan, { injury: { areas: [], worsening: null, skipped: true } }).injury, null);
  assert.equal(summary(plan, { injury: { areas: ['knee', 'hip'], worsening: null, skipped: false } }).injury, 'Your hip and knee are noted.', 'areas read in chip order');
});

test('only five movements are listed; the rest, and any id the catalog does not know, count as "more"', () => {
  const s = summary(legacy(['goblet-squat', 'hip-hinge', 'row', 'press', 'carry', 'plank']));
  assert.equal(s.movements.length, r.MAX_MOVEMENTS);
  assert.equal(s.more, 1);
  const unknown = summary(source(['goblet-squat', 'mystery-move', 'hip-hinge']));
  assert.deepEqual(unknown.movements, ['Goblet squat', 'Hip hinge']);
  assert.equal(unknown.more, 1, 'an unknown id is never invented as a name');
  assert.equal(unknown.duration, '30–40 min');
});

test('Start my first workout needs a live plan, a Home that can start it and, for a source plan, a source renderer', () => {
  const both = { renderHome: true, renderSourceTraining: true };
  assert.equal(r.canStartFirstWorkout(legacy([]), both), true);
  assert.equal(r.canStartFirstWorkout(legacy([]), { renderHome: true, renderSourceTraining: false }), true);
  assert.equal(r.canStartFirstWorkout(source([]), both), true);
  assert.equal(r.canStartFirstWorkout(source([]), { renderHome: true, renderSourceTraining: false }), false);
  assert.equal(r.canStartFirstWorkout(legacy([]), { renderHome: false, renderSourceTraining: true }), false);
  assert.equal(r.canStartFirstWorkout(legacy([], { archived: true }), both), false);
  assert.equal(r.canStartFirstWorkout(null, both), false);
});

test('minutes read as hours and minutes', () => {
  assert.equal(r.formatMinutes(0), '0 min');
  assert.equal(r.formatMinutes(40), '40 min');
  assert.equal(r.formatMinutes(60), '1 hr');
  assert.equal(r.formatMinutes(105), '1 hr 45 min');
  assert.equal(r.formatMinutes(120), '2 hr');
  assert.equal(r.formatMinutes(104.6), '1 hr 45 min', 'a rolling number rounds to a whole minute');
  assert.equal(r.formatMinutes(-5), '0 min');
});

test('the week total reads "3 workouts a week" before a length, then the product', () => {
  assert.equal(r.formatWeekTotal(3), '3 workouts a week');
  assert.equal(r.formatWeekTotal(3, 35), '3 × 35 min = 1 hr 45 min a week');
  assert.equal(r.formatWeekTotal(2, 20), '2 × 20 min = 40 min a week');
  assert.equal(r.formatWeekTotal(3, 35, 70), '3 × 35 min = 1 hr 10 min a week', 'the shown total can still be rolling');
});

test('the summary carries the verified plan id: the continuity id of the workout Start opens is `today-workout:{planId}`', () => {
  assert.equal(summary(legacy(['row'])).planId, 'plan1');
  assert.equal(summary(source(['row'])).planId, 'plan2');
});
