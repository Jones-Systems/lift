const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const ts = require('typescript');

// Compile the pure library model in memory (no scratch files). library.ts has only type imports, so any runtime import
// fails the load. This tests the model with synthetic movements; it does not test rendering.
function load(file) {
  const compiled = ts.transpileModule(readFileSync(join(__dirname, '..', file), 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  }).outputText;
  const mod = { exports: {} };
  new Function('require', 'module', 'exports', compiled)((name) => { throw new Error(`unexpected runtime import ${name}`); }, mod, mod.exports);
  return mod.exports;
}

const { libraryEmpty, libraryRows, matchesQuery, normalizeQuery } = load('library.ts');

const exercise = (id, name, extra = {}) => ({
  id, name, loadLabel: 'One dumbbell', retired: false, provenance: {}, requiredConstraints: [], cues: [], ...extra,
});
const catalogue = [
  exercise('goblet-squat', 'Goblet squat'),
  exercise('db-rdl', 'Dumbbell Romanian deadlift'),
  exercise('floor-press', 'Dumbbell floor press'),
  exercise('farmer-carry', 'Farmer’s carry'),
  exercise('old-lift', 'Retired lift', { retired: true }),
  exercise('overhead-press', 'Überhead press'),
];
const demoIds = new Set(['goblet-squat', 'db-rdl']);
const demoFor = ({ id }) => (demoIds.has(id) ? 'squat' : null);
const rows = (over = {}) => libraryRows({
  exercises: catalogue, query: '', filter: 'all', planExerciseIds: new Set(), currentExerciseId: null, demoFor, order: 'alphabetical', ...over,
});
const ids = (list) => list.map((row) => row.exercise.id);

test('normalizeQuery folds accents and case, turns punctuation into single spaces and trims', () => {
  assert.equal(normalizeQuery('  Über-Head   PRESS! '), 'uber head press');
  assert.equal(normalizeQuery('Farmer’s carry'), 'farmer s carry');
  assert.equal(normalizeQuery('Crème brûlée'), 'creme brulee');
  assert.equal(normalizeQuery('   '), '');
  assert.equal(normalizeQuery('3x5'), '3x5');
});

test('every typed word must begin a word of the name, or the whole query must sit inside it', () => {
  assert.equal(matchesQuery('Dumbbell Romanian deadlift', 'rom dead'), true);
  assert.equal(matchesQuery('Dumbbell Romanian deadlift', 'dead rom'), true);
  assert.equal(matchesQuery('Dumbbell Romanian deadlift', 'lift'), true);
  assert.equal(matchesQuery('Dumbbell Romanian deadlift', 'bell roman'), true);
  assert.equal(matchesQuery('Dumbbell Romanian deadlift', 'squat'), false);
  assert.equal(matchesQuery('Dumbbell Romanian deadlift', 'rom squat'), false);
  assert.equal(matchesQuery('Farmer’s carry', 'farmers'), false);
  assert.equal(matchesQuery('Farmer’s carry', 'farmer s'), true);
  assert.equal(matchesQuery('Überhead press', 'uber'), true);
});

test('an empty or blank query matches everything', () => {
  assert.equal(matchesQuery('Goblet squat', ''), true);
  assert.equal(matchesQuery('Goblet squat', '   '), true);
  assert.equal(matchesQuery('Goblet squat', '!!'), true);
});

test('retired movements never appear, and the default order is A to Z ignoring case and accents', () => {
  assert.deepEqual(ids(rows()), ['floor-press', 'db-rdl', 'farmer-carry', 'goblet-squat', 'overhead-press']);
  assert.equal(ids(rows({ filter: 'all', query: 'retired' })).length, 0);
});

test('each row says whether it is in a plan, has a demo and is the movement being replaced', () => {
  const list = rows({ planExerciseIds: new Set(['goblet-squat']), currentExerciseId: 'db-rdl' });
  const byId = Object.fromEntries(list.map((row) => [row.exercise.id, row]));
  assert.deepEqual([byId['goblet-squat'].inPlan, byId['goblet-squat'].demo, byId['goblet-squat'].current], [true, 'squat', false]);
  assert.deepEqual([byId['db-rdl'].inPlan, byId['db-rdl'].demo, byId['db-rdl'].current], [false, 'squat', true]);
  assert.deepEqual([byId['floor-press'].inPlan, byId['floor-press'].demo, byId['floor-press'].current], [false, null, false]);
});

test('the filters are plan membership and "has a demo", and combine with the query', () => {
  const inPlan = new Set(['goblet-squat', 'floor-press']);
  assert.deepEqual(ids(rows({ filter: 'plan', planExerciseIds: inPlan })), ['floor-press', 'goblet-squat']);
  assert.deepEqual(ids(rows({ filter: 'demo' })), ['db-rdl', 'goblet-squat']);
  assert.deepEqual(ids(rows({ filter: 'demo', query: 'squat' })), ['goblet-squat']);
  assert.deepEqual(ids(rows({ filter: 'plan', planExerciseIds: inPlan, query: 'press' })), ['floor-press']);
});

test('plan-first lists movements already in a plan first, each group A to Z', () => {
  const list = rows({ order: 'plan-first', planExerciseIds: new Set(['goblet-squat', 'overhead-press']) });
  assert.deepEqual(ids(list), ['goblet-squat', 'overhead-press', 'floor-press', 'db-rdl', 'farmer-carry']);
});

test('the demo lookup receives only the id and the name', () => {
  const seen = [];
  rows({ demoFor: (arg) => { seen.push(Object.keys(arg).sort().join(',')); return null; } });
  assert.ok(seen.length > 0);
  assert.ok(seen.every((keys) => keys === 'id,name'));
});

test('an empty list says why: nothing to list, no match for the words, or nothing for the filter', () => {
  assert.equal(libraryEmpty(3, 5, '', 'all'), 'none');
  assert.equal(libraryEmpty(0, 0, '', 'all'), 'catalog-empty');
  assert.equal(libraryEmpty(0, 0, 'squat', 'plan'), 'catalog-empty');
  assert.equal(libraryEmpty(0, 5, 'zzz', 'all'), 'no-match');
  assert.equal(libraryEmpty(0, 5, 'zzz', 'demo'), 'no-match');
  assert.equal(libraryEmpty(0, 5, '  ', 'plan'), 'filter-empty');
  assert.equal(libraryEmpty(0, 5, '', 'demo'), 'filter-empty');
  assert.equal(libraryEmpty(0, 5, '', 'all'), 'catalog-empty');
});
