const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const ts = require('typescript');

// Compile the pure plan-draft rules in memory (no scratch files). planDraft.ts has only type imports, so any runtime
// import fails the load. Synthetic plans only; this does not test rendering or any request.
function load(file) {
  const compiled = ts.transpileModule(readFileSync(join(__dirname, '..', file), 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  }).outputText;
  const mod = { exports: {} };
  new Function('require', 'module', 'exports', compiled)((name) => { throw new Error(`unexpected runtime import ${name}`); }, mod, mod.exports);
  return mod.exports;
}

const {
  LENGTH_PRESETS, MINUTES_MAX, MINUTES_MIN, MINUTES_STEP, NAME_MAX, createFields, draftFrom, isDirty, moveItem, nameError, planPatch,
  stepMinutes, swapItem,
} = load('planDraft.ts');

const item = (id, over = {}) => ({ id, exerciseId: `ex-${id}`, setTarget: 3, repMin: 8, repMax: 10, targetKg: 20, ...over });
const plan = (over = {}) => ({
  id: 'plan-1', revision: 2, name: 'Lower body A', minutes: 35, items: [item('a'), item('b'), item('c')], archived: false,
  createdAt: '2026-10-01T00:00:00Z', updatedAt: '2026-10-01T00:00:00Z', ...over,
});

test('the constants are the ones the screen shows', () => {
  assert.equal(NAME_MAX, 100);
  assert.equal(MINUTES_MIN, 5);
  assert.equal(MINUTES_MAX, 180);
  assert.equal(MINUTES_STEP, 5);
  assert.deepEqual([...LENGTH_PRESETS], [20, 30, 45, 60]);
});

test('an existing plan is drafted exactly as saved; a new one starts as "New plan" at the default length, in range', () => {
  const original = plan({ minutes: 7 });
  const draft = draftFrom(original, 30);
  assert.deepEqual(draft, { name: 'Lower body A', minutes: 7, items: original.items });
  assert.notEqual(draft.items, original.items);
  assert.deepEqual(draftFrom(null, 30), { name: 'New plan', minutes: 30, items: [] });
  assert.equal(draftFrom(null, 1).minutes, 5);
  assert.equal(draftFrom(null, 999).minutes, 180);
  assert.equal(draftFrom(null, 32.4).minutes, 32);
});

test('a name must have something other than spaces in it', () => {
  assert.equal(nameError(''), 'name_missing');
  assert.equal(nameError('   '), 'name_missing');
  assert.equal(nameError(' A '), null);
});

test('stepping the length moves along the 5-minute grid, snaps an off-grid length to the grid and stops at the ends', () => {
  assert.equal(stepMinutes(30, 1), 35);
  assert.equal(stepMinutes(30, -1), 25);
  assert.equal(stepMinutes(32, 1), 35);
  assert.equal(stepMinutes(32, -1), 30);
  assert.equal(stepMinutes(33, -1), 30);
  assert.equal(stepMinutes(5, -1), 5);
  assert.equal(stepMinutes(7, -1), 5);
  assert.equal(stepMinutes(180, 1), 180);
  assert.equal(stepMinutes(178, 1), 180);
  assert.equal(stepMinutes(3, 1), 5);
});

test('moveItem puts a movement at a clamped position and hands back the same array when nothing moves', () => {
  const items = [item('a'), item('b'), item('c')];
  const ids = (list) => list.map((entry) => entry.id).join('');
  assert.equal(ids(moveItem(items, 0, 2)), 'bca');
  assert.equal(ids(moveItem(items, 2, 0)), 'cab');
  assert.equal(ids(moveItem(items, 1, 0)), 'bac');
  assert.equal(ids(moveItem(items, 0, 99)), 'bca');
  assert.equal(ids(moveItem(items, 2, -4)), 'cab');
  assert.equal(moveItem(items, 1, 1), items);
  assert.equal(moveItem(items, 2, 99), items);
  assert.equal(moveItem(items, -1, 0), items);
  assert.equal(moveItem(items, 3, 0), items);
  assert.equal(ids(items), 'abc');
});

test('a swap keeps the position, sets and reps, gives the movement a new id and clears a weight that belonged to another lift', () => {
  const items = [item('a'), item('b', { exerciseId: 'goblet', setTarget: 4, repMin: 6, repMax: 8, targetKg: 24 }), item('c')];
  const swapped = swapItem(items, 'b', 'press', 'new-b');
  assert.deepEqual(swapped.map((entry) => entry.id), ['a', 'new-b', 'c']);
  assert.deepEqual(swapped[1], { id: 'new-b', exerciseId: 'press', setTarget: 4, repMin: 6, repMax: 8, targetKg: 0 });
  assert.equal(swapped[0], items[0]);
  assert.equal(items[1].exerciseId, 'goblet');
  // The same movement keeps its weight.
  assert.equal(swapItem(items, 'b', 'goblet', 'again')[1].targetKg, 24);
  // An id that is not there changes nothing.
  assert.deepEqual(swapItem(items, 'zzz', 'press', 'x'), items);
});

test('unsaved changes: name, length or movements; a trimmed name that is unchanged does not count', () => {
  const original = plan();
  const same = draftFrom(original, 30);
  assert.equal(isDirty(original, same), false);
  assert.equal(isDirty(original, { ...same, name: ' Lower body A  ' }), false);
  assert.equal(isDirty(original, { ...same, name: 'Upper body' }), true);
  assert.equal(isDirty(original, { ...same, minutes: 40 }), true);
  assert.equal(isDirty(original, { ...same, items: same.items.slice(1) }), true);
  assert.equal(isDirty(original, { ...same, items: [{ ...same.items[0], repMax: 12 }, ...same.items.slice(1)] }), true);
  assert.equal(isDirty(original, { ...same, items: moveItem(same.items, 0, 1) }), true);
});

test('a new plan is dirty only once it has a movement', () => {
  assert.equal(isDirty(null, draftFrom(null, 30)), false);
  assert.equal(isDirty(null, { name: 'Anything', minutes: 45, items: [] }), false);
  assert.equal(isDirty(null, { name: 'New plan', minutes: 30, items: [item('a')] }), true);
});

test('the patch holds only what changed, with a trimmed name', () => {
  const original = plan();
  const same = draftFrom(original, 30);
  assert.deepEqual(planPatch(original, same), {});
  assert.deepEqual(planPatch(original, { ...same, name: '  Upper body ' }), { name: 'Upper body' });
  assert.deepEqual(planPatch(original, { ...same, minutes: 45 }), { minutes: 45 });
  const edited = [{ ...same.items[0], repMax: 12 }, ...same.items.slice(1)];
  assert.deepEqual(planPatch(original, { ...same, items: edited }), { items: edited });
  assert.deepEqual(Object.keys(planPatch(original, { ...same, items: edited })), ['items']);
  assert.deepEqual(Object.keys(planPatch(original, { name: 'X', minutes: 20, items: edited })).sort(), ['items', 'minutes', 'name']);
});

test('the patch copies the movements it holds, so a later edit cannot reach a request already built', () => {
  const original = plan();
  const draft = { ...draftFrom(original, 30), items: [item('z')] };
  const patch = planPatch(original, draft);
  draft.items[0].repMax = 99;
  assert.equal(patch.items[0].repMax, 10);
});

test('a new plan is created with every field, a trimmed name and its own copy of the movements', () => {
  const draft = { name: '  Push day ', minutes: 45, items: [item('a')] };
  const fields = createFields(draft);
  assert.deepEqual(fields, { name: 'Push day', minutes: 45, items: [item('a')] });
  draft.items[0].setTarget = 9;
  assert.equal(fields.items[0].setTarget, 3);
});
