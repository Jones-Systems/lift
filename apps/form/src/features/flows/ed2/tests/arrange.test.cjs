// The main path of arranging a workout: add a set, change one set, move, remove, add, see what differs, put it back.
// Run from apps/form: node --test src/features/flows/ed2/tests/arrange.test.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const ts = require('typescript');

const mod = { exports: {} };
new Function('module', 'exports', ts.transpileModule(readFileSync(join(__dirname, '..', 'model.ts'), 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText)(mod, mod.exports);
const { add, addSet, balance, changes, describe, find, LIBRARY, minutes, move, PLAN, putBack, remove, removeSet, same, stepAmount, stepLoad, total, trim, trims, verdict } = mod.exports;
const at = (w, id) => w.find((i) => i.id === id);

test('a normal run: edits show in the words, the minutes and the balance, and each can be put back', () => {
  let w = addSet(PLAN, 'back-squat', null);
  w = stepLoad(w, 'back-squat', 3, 1);
  assert.equal(describe(at(w, 'back-squat')), '4 sets of 8, 95 to 100 lb');
  assert.ok(total(w) > total(PLAN));
  w = add(remove(w, 'bent-over-row'), 'push-up');
  assert.deepEqual(verdict(w), { text: 'No pull exercises', add: 'pull' });
  w = move(w, 0, 1);
  const list = changes(PLAN, w, ['back-squat']);
  assert.deepEqual(list.map((c) => `${c.kind} ${c.id}`).sort(), ['added push-up', 'edited back-squat', 'moved back-squat', 'removed bent-over-row']);
  assert.ok(same(list.reduce((now, c) => putBack(PLAN, now, c), w), PLAN));
});

test('the rows and the balance always add up to the total', () => {
  for (const w of [PLAN, add(PLAN, 'plank'), stepAmount(PLAN, 'calf-raise', null, 1)]) {
    assert.equal(w.reduce((n, i) => n + minutes(i), 0), total(w));
    assert.equal(Object.values(balance(w)).reduce((a, b) => a + b, 0), total(w));
  }
});

test('every trim saves what it says, alone or together', () => {
  const long = add(add(PLAN, 'overhead-press'), 'biceps-curl'), options = trims(long);
  assert.ok(options.length >= 4);
  for (const t of options) assert.equal(total(long) - total(trim(long, t)), t.saves);
  assert.ok(options.reduce(trim, long).length >= 1);
});

test('edits stop at sensible ends and never touch another exercise or the plan', () => {
  const before = JSON.stringify(PLAN); let w = PLAN;
  for (let i = 0; i < 40; i += 1) { w = removeSet(w, 'bench-press', null); w = stepLoad(w, 'bench-press', null, -1); w = stepAmount(w, 'bench-press', null, -1); }
  assert.deepEqual(at(w, 'bench-press').sets, [{ amount: 1, load: 45 }]);
  for (let i = 0; i < 20; i += 1) w = addSet(w, 'bench-press', null);
  assert.equal(at(w, 'bench-press').sets.length, 8);
  assert.deepEqual(at(w, 'back-squat'), at(PLAN, 'back-squat'));
  assert.equal(add(w, 'back-squat'), w);
  assert.equal(JSON.stringify(PLAN), before);
});

test('moving names the exercise the person moved, and undoing it leaves no change', () => {
  assert.deepEqual(changes(PLAN, move(PLAN, 1, 0), ['bench-press']).map((c) => c.id), ['bench-press']);
  assert.deepEqual(changes(PLAN, move(PLAN, 1, 0), ['back-squat']).map((c) => c.id), ['back-squat']);
  assert.deepEqual(changes(PLAN, move(move(PLAN, 4, 0), 0, 4)), []);
});

test('search reads names, muscles, equipment and everyday words', () => {
  assert.ok(find('back', null).some((e) => e.id === 'lat-pulldown'));
  assert.ok(find('dumbbell', 'pull').every((e) => e.kind === 'pull' && /dumbbell/i.test(`${e.name} ${e.gear}`)));
  assert.ok(find('abs', null).some((e) => e.id === 'plank'));
  assert.equal(find('rowing machine', null).length, 0);
  assert.equal(find('', null).length, LIBRARY.length);
});
