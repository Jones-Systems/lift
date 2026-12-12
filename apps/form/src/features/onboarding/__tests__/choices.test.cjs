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

const { toggleGoal, toggleEquipment, toggleArea, goalEcho, BODYWEIGHT } = loader()('v3/choices.ts');

test('toggleGoal adds up to three, refuses a fourth without changing anything, and always allows deselecting', () => {
  let goals = [];
  for (const key of ['stronger', 'build-muscle', 'independent']) {
    const result = toggleGoal(goals, key);
    assert.equal(result.changed, true); assert.equal(result.refused, false);
    goals = result.goals;
  }
  assert.deepEqual(goals, ['stronger', 'build-muscle', 'independent']);
  const fourth = toggleGoal(goals, 'less-pain');
  assert.deepEqual(fourth, { goals, changed: false, refused: true });
  assert.notEqual(fourth.goals, goals, 'a copy, never the input');
  const off = toggleGoal(goals, 'build-muscle');
  assert.deepEqual(off, { goals: ['stronger', 'independent'], changed: true, refused: false });
  const again = toggleGoal(off.goals, 'less-pain');
  assert.deepEqual(again.goals, ['stronger', 'independent', 'less-pain'], 'order of picking is kept');
});

test('toggleGoal ignores an unknown key without a haptic or a refusal', () => {
  assert.deepEqual(toggleGoal(['stronger'], 'nope'), { goals: ['stronger'], changed: false, refused: false });
});

test('toggleEquipment: body weight only is exclusive in both directions', () => {
  assert.equal(BODYWEIGHT, 'bodyweight');
  assert.deepEqual(toggleEquipment(['dumbbells', 'bands'], 'bodyweight'), { equipment: ['bodyweight'], changed: true });
  assert.deepEqual(toggleEquipment(['bodyweight'], 'dumbbells'), { equipment: ['dumbbells'], changed: true });
  assert.deepEqual(toggleEquipment(['dumbbells'], 'bands'), { equipment: ['dumbbells', 'bands'], changed: true });
  assert.deepEqual(toggleEquipment(['dumbbells', 'bands'], 'dumbbells'), { equipment: ['bands'], changed: true });
  assert.deepEqual(toggleEquipment(['bodyweight'], 'bodyweight'), { equipment: [], changed: true });
  assert.deepEqual(toggleEquipment(['bands'], 'nope'), { equipment: ['bands'], changed: false });
});

test('toggleArea keeps pick order and has no cap', () => {
  let areas = [];
  for (const key of ['knee', 'hip', 'neck', 'shoulder', 'upper-back', 'lower-back', 'elbow-wrist', 'ankle-foot', 'other']) {
    const result = toggleArea(areas, key);
    assert.equal(result.changed, true);
    areas = result.areas;
  }
  assert.equal(areas.length, 9);
  assert.deepEqual(areas.slice(0, 3), ['knee', 'hip', 'neck']);
  assert.deepEqual(toggleArea(['knee', 'hip'], 'knee'), { areas: ['hip'], changed: true });
  assert.deepEqual(toggleArea(['knee'], 'nope'), { areas: ['knee'], changed: false });
});

test('goalEcho gives the sentence fragment for a goal and null otherwise', () => {
  assert.equal(goalEcho('stronger'), 'get stronger');
  assert.equal(goalEcho('independent'), 'stay independent as you age');
  assert.equal(goalEcho(null), null);
  assert.equal(goalEcho('nope'), null);
});
