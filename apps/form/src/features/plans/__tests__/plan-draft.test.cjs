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
  LENGTH_PRESETS, MINUTES_MAX, MINUTES_MIN, MINUTES_STEP, NAME_MAX, clampDrag, createFields, draftChanges, draftFrom, dropIndex, isDirty,
  moveItem, nameError, planPatch, restoreItem, rowBounds, settleOffset, shiftFor, slotPitch, stepMinutes, swapItem,
} = load('planDraft.ts');
const { PLAN_COPY } = load('planCopy.ts');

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

/* ---------------- FPL-13: undo, what a discard loses, and the geometry of a drag ---------------- */

test('an undone removal goes back where it was, or last when the list has shrunk, and never twice', () => {
  const items = [item('a'), item('c')];
  const ids = (list) => list.map((entry) => entry.id).join('');
  assert.equal(ids(restoreItem(items, item('b'), 1)), 'abc');
  assert.equal(ids(restoreItem(items, item('b'), 0)), 'bac');
  assert.equal(ids(restoreItem(items, item('b'), 9)), 'acb');
  assert.equal(ids(restoreItem(items, item('b'), -3)), 'bac');
  assert.equal(ids(restoreItem(items, item('b'), Number.NaN)), 'acb');
  assert.equal(restoreItem(items, item('a'), 0), items);
  assert.equal(ids(items), 'ac');
});

test('what a discard would lose: a new name or length, added, removed and edited movements, and a new order', () => {
  const original = plan();
  const same = draftFrom(original, 30);
  assert.deepEqual(draftChanges(original, same), { name: null, minutes: null, added: 0, removed: 0, edited: 0, reordered: false });
  assert.deepEqual(draftChanges(original, { ...same, name: '  Lower body A ' }).name, null);
  const changed = draftChanges(original, {
    name: ' Upper ', minutes: 45,
    items: [{ ...same.items[2], repMax: 12 }, same.items[0], item('z')],
  });
  assert.deepEqual(changed, { name: 'Upper', minutes: 45, added: 1, removed: 1, edited: 1, reordered: true });
  // A swap keeps the position but has a new id: one removed and one added, and the others did not move.
  assert.deepEqual(draftChanges(original, { ...same, items: swapItem(same.items, 'b', 'press', 'b2') }),
    { name: null, minutes: null, added: 1, removed: 1, edited: 0, reordered: false });
  assert.deepEqual(draftChanges(null, { name: 'New plan', minutes: 30, items: [item('a')] }),
    { name: null, minutes: null, added: 1, removed: 0, edited: 0, reordered: false });
  assert.deepEqual([...PLAN_COPY.changes(changed)], [
    'Name changed to “Upper”', 'Length changed to 45 min', '1 movement added', '1 movement removed', '1 movement edited', 'Order changed',
  ]);
  assert.deepEqual([...PLAN_COPY.changes({ name: null, minutes: null, added: 2, removed: 3, edited: 0, reordered: false })],
    ['2 movements added', '3 movements removed']);
});

const box = (y, height) => ({ y, height });
const stack = (...heights) => { let y = 0; return heights.map((height) => { const b = box(y, height); y += height; return b; }); };

test('rows measured in order are used as measured; a gap between rows is kept', () => {
  const measured = [box(0, 64), box(72, 140), box(220, 64)];
  assert.deepEqual(rowBounds(measured, 3, 64), measured);
  assert.notEqual(rowBounds(measured, 3, 64)[0], measured[0], 'the bounds are copies, safe to freeze for a drag');
  // Edges a fraction of a point apart still count as touching.
  assert.deepEqual(rowBounds([box(0, 64.4), box(64.2, 64)], 2, 64), [box(0, 64.4), box(64.2, 64)]);
});

test('unmeasured, partly measured or out-of-order rows are stacked from the top with measured or estimated heights', () => {
  assert.deepEqual(rowBounds([], 3, 64), stack(64, 64, 64));
  assert.deepEqual(rowBounds([null, box(500, 140), undefined], 3, 64), stack(140, 140, 140));
  assert.deepEqual(rowBounds([box(0, 100), null, box(300, 60)], 3, 64), stack(100, 80, 60));
  // Measurements from before a reorder overlap: their heights are kept, their old places are not.
  assert.deepEqual(rowBounds([box(140, 64), box(0, 140)], 2, 64), stack(64, 140));
  assert.deepEqual(rowBounds([box(0, 0), box(0, Number.NaN)], 2, 64), stack(64, 64));
  assert.deepEqual(rowBounds([], 2, 0), stack(1, 1), 'a broken fallback still gives rows a size');
  assert.deepEqual(rowBounds([box(0, 64), box(64, 64), box(128, 64)], 2, 64), stack(64, 64), 'only the rows that are there count');
});

test('a row below steps up once the dragged row’s bottom edge passes its middle, by each row’s real size', () => {
  const rows = stack(64, 140, 64, 64); // tops 0, 64, 204, 268
  assert.equal(dropIndex(rows, 0, 0), 0);
  assert.equal(dropIndex(rows, 0, 70), 0, 'bottom at 134 is exactly the tall row’s middle; not yet past it');
  assert.equal(dropIndex(rows, 0, 71), 1);
  assert.equal(dropIndex(rows, 0, 130), 1, 'two short rows of travel clears only the tall row');
  assert.equal(dropIndex(rows, 0, 173), 2);
  assert.equal(dropIndex(rows, 0, 1000), 3);
  // Dividing by the shortest row would have said position 3 for 130 pt.
  assert.equal(Math.round(130 / 64), 2);
});

test('a row above steps down once the dragged row’s top edge passes its middle', () => {
  const rows = stack(120, 120, 64, 64); // tops 0, 120, 240, 304
  assert.equal(dropIndex(rows, 3, -31), 3);
  assert.equal(dropIndex(rows, 3, -33), 2);
  assert.equal(dropIndex(rows, 3, -100), 2, 'past the short row, not yet the large one');
  assert.equal(dropIndex(rows, 3, -125), 1);
  assert.equal(dropIndex(rows, 3, -300), 0);
});

test('rows of one height drop at the nearest position, as the old step rule did except on an exact half', () => {
  const rows = stack(64, 64, 64, 64, 64);
  for (const dy of [-200, -97, -33, 10, 33, 95, 97, 160, 250]) {
    const expected = Math.min(4, Math.max(0, 2 + Math.round(dy / 64)));
    assert.equal(dropIndex(rows, 2, dy), expected, `dy ${dy}`);
  }
  assert.equal(dropIndex(rows, 2, 32), 2, 'an exact half stays put');
});

test('the drop index refuses nonsense quietly', () => {
  const rows = stack(64, 64);
  assert.equal(dropIndex(rows, 0, Number.NaN), 0);
  assert.equal(dropIndex(rows, 5, 100), 5);
  assert.equal(dropIndex(rows, -1, 100), -1);
  assert.equal(dropIndex([], 0, 100), 0);
});

test('a dragged row stays inside the list', () => {
  const rows = stack(64, 140, 64);
  assert.equal(clampDrag(rows, 0, -50), 0);
  assert.equal(clampDrag(rows, 0, 500), 204);
  assert.equal(clampDrag(rows, 1, -500), -64);
  assert.equal(clampDrag(rows, 1, 30), 30);
  assert.equal(clampDrag(rows, 2, 10), 0);
  assert.equal(clampDrag(rows, 9, 10), 0);
  assert.equal(clampDrag(rows, 1, Number.NaN), 0);
});

test('passed rows step aside by the dragged row’s height and gap; others stay', () => {
  const rows = stack(64, 140, 64, 64);
  assert.equal(slotPitch(rows, 1), 140);
  assert.equal(slotPitch([box(0, 64), box(72, 64)], 0), 72);
  assert.equal(slotPitch([box(0, 64), box(72, 64)], 1), 72);
  assert.equal(slotPitch([box(0, 64)], 0), 64);
  assert.equal(slotPitch(rows, 7), 0);
  // The tall row held over position 4: the two rows below it step up by its height.
  assert.deepEqual([0, 1, 2, 3].map((i) => shiftFor(rows, i, 1, 3)), [0, 0, -140, -140]);
  // The last row held over position 1: the rows it passed step down by its height.
  assert.deepEqual([0, 1, 2, 3].map((i) => shiftFor(rows, i, 3, 1)), [0, 64, 64, 0]);
  assert.deepEqual([0, 1, 2, 3].map((i) => shiftFor(rows, i, 1, 1)), [0, 0, 0, 0]);
  assert.equal(shiftFor(rows, 0, -1, 2), 0);
});

test('a dropped row comes to rest exactly in the gap the others opened', () => {
  const rows = stack(64, 140, 64, 64); // tops 0, 64, 204, 268
  assert.equal(settleOffset(rows, 0, 0), 0);
  assert.equal(settleOffset(rows, 0, 1), 140, 'below the tall row');
  assert.equal(settleOffset(rows, 0, 3), 268);
  assert.equal(settleOffset(rows, 3, 1), -204);
  assert.equal(settleOffset(rows, 1, 3), 128);
  // Where it rests is where the new order puts it: the rows before it, stacked.
  const moved = moveItem(['a', 'b', 'c', 'd'], 1, 3);
  assert.deepEqual(moved, ['a', 'c', 'd', 'b']);
  assert.equal(rows[1].y + settleOffset(rows, 1, 3), 64 + 64 + 64);
  assert.equal(settleOffset(rows, 0, 9), 0);
});
