// Audits every movement of the 3D person with the shared engine's own audit, on the very clip that is played.
// Run from apps/form: node --test src/features/onboarding-why/body/tests/moves.test.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { existsSync, readFileSync, readdirSync } = require('node:fs');
const { dirname, join, resolve } = require('node:path');
const ts = require('typescript');

const root = join(__dirname, '..'), shared = resolve(root, '../../shared/figure3d'), modules = new Map();
function load(file) {
  if (file.endsWith('.json')) return JSON.parse(readFileSync(file, 'utf8'));
  if (modules.has(file)) return modules.get(file).exports;
  const mod = { exports: {} };
  modules.set(file, mod);
  const code = ts.transpileModule(readFileSync(file, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true } }).outputText;
  new Function('require', 'module', 'exports', code)((name) => {
    const target = resolve(dirname(file), name);
    assert.ok(name.startsWith('.') && (target.startsWith(root) || target.startsWith(shared)), `the figure must stay free of outside imports: ${name}`);
    return load(target.endsWith('.json') ? target : existsSync(`${target}.ts`) ? `${target}.ts` : join(target, 'index.ts'));
  }, mod, mod.exports);
  return mod.exports;
}
const { audit } = load(join(shared, 'audit.ts')), { createBody } = load(join(shared, 'body.ts')), { STRIDE } = load(join(shared, 'track.ts'));
const { FIGURE_MOVES, fileOf, moveInfo, cuesOf } = load(join(root, 'moves.ts')), { clipOf, exerciseOf, trackOf, waived } = load(join(root, 'clips.ts'));
const body = createBody(JSON.parse(readFileSync(resolve(root, '../../../../assets/figure/anatomy.json'), 'utf8')));

test('every movement has its own file, and every file here is used', () => {
  for (const id of FIGURE_MOVES) assert.equal(fileOf(id).id, id);
  for (const f of readdirSync(join(root, 'exercises'))) assert.ok(FIGURE_MOVES.includes(f.replace('.json', '')), f);
});

for (const id of FIGURE_MOVES) test(`${id} is a movement a body can do`, () => {
  const e = exerciseOf(fileOf(id)), clip = clipOf(body, e), result = audit(body, e, clip);
  if (process.env.SHOW) console.log(id, JSON.stringify(result.stats, (k, v) => typeof v === 'number' ? +v.toFixed(1) : v), JSON.stringify(result.targets.map((t) => `${t.name} ${t.value.toFixed(0)}`)), result.findings);
  // A check that is only true for hands on the floor is named in clips.ts with its reason, and replaced by one below.
  assert.deepEqual(result.findings.filter((f) => !(waived[id] ?? []).includes(f.code)), []);
  assert.ok(cuesOf(id).length > 0);
});

test('someone who sits down reaches the seat, and never goes through the chair', () => {
  const { chair } = moveInfo('chair-squat').around, track = trackOf(body, fileOf('chair-squat')), hip = body.names.indexOf('femL') * STRIDE + 4; let low = 9, at = 0;
  for (let s = 0; s < track.samples; s += 1) { const y = track.data[s * track.row + hip + 1]; if (y < low) { low = y; at = track.data[s * track.row + hip + 2]; } }
  if (process.env.SHOW) console.log('hip', low, at, chair);
  // The skin of the buttocks lies 8 to 11 cm below the hip joint when it is bent.
  assert.ok(low - chair.height > 0.075 && low - chair.height < 0.115, `hip joint ${((low - chair.height) * 100).toFixed(1)} cm above the seat`);
  assert.ok(at < chair.at + 0.205 - 0.08, 'the hips are over the seat, not on its edge');
});
