const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const ts = require('typescript');

// The rules are plain TypeScript, compiled here in memory.
const loaded = new Map();
function load(name) {
  if (loaded.has(name)) return loaded.get(name).exports;
  const mod = { exports: {} }; loaded.set(name, mod);
  const code = ts.transpileModule(readFileSync(join(__dirname, '..', `${name}.ts`), 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText;
  new Function('require', 'module', 'exports', code)((path) => load(path.replace('./', '')), mod, mod.exports);
  return mod.exports;
}
const { apply, applyAll, combine, differences, has, NORMAL, normalPiece, normalScreen, readSentence, rows, same, swap } = load('model');
const ids = (arr, screen = 'today') => arr[screen].map((x) => x.id);
const away = (id) => ({ t: 'away', screen: 'today', id });
const add = (id, to = 1, size = 'm') => ({ t: 'add', screen: 'today', id, size, to });

test('today’s workout can shrink and move but never leaves, and adding a piece twice makes one', () => {
  assert.equal(apply(NORMAL, away('workout')), NORMAL);
  const small = applyAll(NORMAL, [{ t: 'size', screen: 'today', id: 'workout', size: 's' }, { t: 'move', screen: 'today', id: 'workout', to: 99 }]);
  assert.equal(ids(small).at(-1), 'workout');
  const twice = applyAll(NORMAL, [add('sleep'), add('sleep', 4)]);
  assert.equal(ids(twice).filter((id) => id === 'sleep').length, 1);
  assert.equal(ids(twice)[1], 'sleep');
  assert.deepEqual(apply(NORMAL, { t: 'tabs', tabs: ['history', 'history', 'plan'] }).tabs, ['today', 'history', 'plan']);
});

test('a sentence becomes changes you can take one by one, and the start of a workout is refused in words', () => {
  const both = readSentence('Put my shoulder work first and put walking away', NORMAL);
  assert.deepEqual(both.ops, [{ t: 'move', screen: 'today', id: 'shoulder', to: 0 }, away('walking')]);
  assert.equal(ids(applyAll(NORMAL, both.ops))[0], 'shoulder');
  const hide = readSentence('Hide the start button', NORMAL);
  assert.equal(hide.ops.length, 0);
  assert.match(hide.ask, /always stays/);
  assert.ok(readSentence('Make it nicer', NORMAL).choices.length >= 2);
  // Every tappable suggestion has to do something, or it is a dead end.
  for (const said of ['Put my shoulder work first', 'Less on this page', ...hide.choices, 'Make the text bigger']) assert.ok(readSentence(said, NORMAL).ops.length, said);
});

test('changes read as plain sentences, and neighbours that only shifted are not named', () => {
  assert.deepEqual(differences(NORMAL, apply(NORMAL, { t: 'move', screen: 'today', id: 'shoulder', to: 0 })).map((d) => d.text), ['Shoulder work moved up to first on Today']);
  assert.deepEqual(differences(NORMAL, apply(NORMAL, away('walking'))).map((d) => d.text), ['Walking put away from Today']);
  assert.deepEqual(differences(NORMAL, NORMAL), []);
});

test('two phones: what either one added stays, and a piece both changed is named', () => {
  const here = applyAll(NORMAL, [add('squat'), { t: 'move', screen: 'today', id: 'shoulder', to: 1 }]), there = applyAll(NORMAL, [add('sleep', 5, 's'), away('shoulder'), away('walking')]);
  const { result, clashes } = combine(NORMAL, here, there);
  assert.ok(has(result, 'today', 'squat') && has(result, 'today', 'sleep'));
  assert.ok(!has(result, 'today', 'walking'));
  assert.ok(has(result, 'today', 'shoulder'), 'a piece one phone put away and the other moved is kept until someone decides');
  assert.deepEqual(clashes.map((c) => c.id), ['shoulder']);
  assert.match(clashes[0].there, /put away/);
});

test('back to normal works for one piece, one screen or both, and swapping twice changes nothing', () => {
  const changed = applyAll(NORMAL, [{ t: 'move', screen: 'today', id: 'shoulder', to: 0 }, { t: 'size', screen: 'today', id: 'shoulder', size: 'l' }, { t: 'away', screen: 'progress', id: 'count' }]);
  assert.deepEqual(normalPiece(changed, 'today', 'shoulder').today, NORMAL.today);
  assert.equal(normalScreen(changed, 'today').progress, changed.progress);
  assert.ok(same(swap(swap(NORMAL, 'today', 'week', 'coach'), 'today', 'week', 'coach'), NORMAL));
});

test('a small piece with no small neighbour gets its row to itself', () => {
  const whole = (x) => x.size !== 's';
  assert.deepEqual(rows([{ id: 'sleep', size: 's' }, { id: 'week', size: 'm' }, { id: 'next', size: 's' }, { id: 'last', size: 's' }], whole).map((r) => r.length), [1, 1, 2]);
});
