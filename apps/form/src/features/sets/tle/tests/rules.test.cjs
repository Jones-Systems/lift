// The shared rules of "Log something you did elsewhere", without a screen.
// Run from apps/form: node --test src/features/sets/tle/tests/rules.test.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const ts = require('typescript');

const mod = { exports: {} };
const source = fs.readFileSync(path.join(__dirname, '..', 'core.ts'), 'utf8');
new Function('module', 'exports', ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(mod, mod.exports);
const c = mod.exports;

test('a sentence is read, and what was not said stays unsaid', () => {
  const a = c.read('Moved boxes all day yesterday, legs and back are tired', 0);
  assert.deepEqual([a.kind, a.day, a.minutes, a.effort, a.parts], ['boxes', -1, 360, 'hard', ['legs', 'back']]);
  const b = c.read('Tennis this morning for an hour and a half', 0);
  assert.deepEqual([b.kind, b.day, b.minutes, b.effort], ['tennis', 0, 90, null]);
  assert.equal(c.read('long walk on Sunday, 45 min, easy', 0).day, -2);
  assert.equal(c.read('Built a stone wall yesterday for two hours', 0).name, 'Built a stone wall');
  assert.equal(c.read('Physio exercises every day', 0).weekly, true);
});

test('a hard day makes the next workout lighter, says why, and goes back when its reason goes', () => {
  let s = c.addEntry(c.START, c.boxes());
  const a = c.answer(s, c.boxes());
  assert.equal(a.kind, 'change');
  assert.equal(a.workout.id, 'wed');
  assert.ok(a.to < a.from);
  assert.match(a.why, /legs and lower back yesterday/);
  s = c.accept(s, 'e1', 'lighter');
  assert.equal(c.total(c.workoutNow(s, 'wed')), a.to);
  assert.equal(c.total(c.workoutNow(c.removeEntry(s, 'e1'), 'wed')), a.from);
  assert.equal(c.total(c.workoutNow(c.editEntry(s, 'e1', { effort: 'easy' }), 'wed')), a.from);
  assert.equal(c.workoutNow(c.accept(s, 'e1', 'later'), 'wed').day, 2);
});

test('nothing changes without an effort, for an easy thing, or around pain', () => {
  const e = c.boxes();
  assert.equal(c.answer(c.START, { ...e, effort: null }).kind, 'none');
  assert.equal(c.answer(c.START, { ...e, effort: 'easy' }).kind, 'none');
  const p = c.read('Moved boxes yesterday and now a sharp pain in my back', 0);
  assert.equal(p.pain, true);
  assert.deepEqual(p.painAt, ['back']);
  assert.match(c.answer(c.START, c.entryOfReading(p, 'x', 0)).why, /doctor or physiotherapist/);
});

test('the same walk from Apple Health counts once, and comes apart again', () => {
  let s = c.addEntry(c.START, c.entryFrom({ kind: 'walk', name: 'Long walk', day: -1, minutes: 90 }, 'w', 0));
  assert.equal(c.twinOf(s, s.entries.at(-1)).id, 'h-walk');
  const count = s.entries.length;
  s = c.sameThing(s, 'w', 'h-walk', true);
  assert.equal(s.entries.length, count);
  assert.equal(s.entries.at(-1).minutes, 84);
  assert.match(c.sources(s.entries.at(-1)), /Apple Health gave how long/);
  assert.equal(c.notSame(s, 'w').arrivals[0].state, 'new');
  assert.equal(c.twinOf({ ...s, health: false }, s.entries.at(-1)), null, 'nothing is read when it is off');
});

test('a weekly game gets a day of space from the workouts that share its parts', () => {
  assert.deepEqual(c.weekAround([]), { mon: 0, wed: 2, fri: 4, sun: 6 });
  const days = c.weekAround([{ weekday: 3, parts: ['legs', 'shoulders', 'arms'], effort: 'hard' }]);
  assert.ok(Math.abs(days.wed - 3) > 1, 'leg day is not next to tennis');
  assert.equal(new Set(Object.values(days)).size, 4);
});

test('something still to come is spoken of as still to come, and a taken day is not offered', () => {
  const e = c.entryFrom({ kind: 'tennis', name: 'Tennis', day: 4, minutes: 90, effort: 'hard' }, 'x', 0);
  const a = c.answer(c.START, e);
  assert.match(a.why, /^Tennis on Saturday works your legs/);
  assert.equal(a.laterDay, null, 'Monday already has its own workout');
});

test('tennis starts from the seven sets already planned after a walk', () => {
  const walk = c.entryOfReading(c.read('Long walk by the river, an hour and a half. Hilly and quite hard.', 0), 'walk', 0);
  const first = c.accept(c.addEntry(c.START, { ...walk, day: -1 }), 'walk', 'lighter');
  const tennis = c.entryFrom({ kind: 'tennis', name: 'Tennis', day: 0, effort: 'medium', minutes: 75 }, 'tennis', 0);
  const current = c.addEntry(first, tennis);
  const count = (s) => c.total(c.workoutNow(s, 'wed'));
  assert.equal(count(current), 7);
  const a = c.answer(current, tennis);
  assert.equal(a.from, 7);
  assert.equal(a.to, 4);
  assert.equal(count(c.keepPlan(current, tennis.id)), 7);
  assert.equal(count(c.accept(current, tennis.id, 'later')), 7);
  const lighter = c.accept(current, tennis.id, 'lighter');
  assert.equal(count(lighter), 4);
  assert.equal(c.answer(lighter, tennis).from, 7);
  assert.equal(count(c.keepPlan(lighter, tennis.id)), 7);
  assert.equal(count(c.removeEntry(lighter, tennis.id)), 7);
});
