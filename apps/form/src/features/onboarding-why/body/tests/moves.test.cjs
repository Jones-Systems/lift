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
const { at } = load(join(shared, 'solve.ts')), { railAt } = load(join(root, 'held.ts'));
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
  assert.ok(low - chair.level > 0.075 && low - chair.level < 0.115, `hip joint ${((low - chair.level) * 100).toFixed(1)} cm above the seat`);
  assert.ok(at < chair.at + 0.205 - 0.08, 'the hips are over the seat, not on its edge');
});

const N = 60, far = (a, b) => Math.hypot(...a.map((x, i) => x - b[i])) * 1000;
/** Every pose of one repetition, with the extra fields of its file. */
const played = (id) => { const e = exerciseOf(fileOf(id)), clip = clipOf(body, e); return { e, around: moveInfo(id).around, poses: Array.from({ length: N }, (_, i) => clip.pose(i / N)) }; };
const palm = (p, S, hold) => at(body, p.bones, `hand${S}`, body.arm[S][hold]);

/** The lowest place on the real skin of every fingertip of a pose. */
const { readFigure } = load(join(root, 'asset.ts')), { inv, mul, rotate } = load(join(shared, 'math.ts'));
const files = join(__dirname, '../../../../../assets/figure'), bin = readFileSync(join(files, 'figure.bin'));
const skin = readFigure(JSON.parse(readFileSync(join(files, 'figure.json'), 'utf8')), bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length));
const fingertips = (bones) => {
  const turns = skin.joints.map((n, i) => ({ r: mul(bones[n].r, inv(skin.bind[i].slice(3, 7))), p: bones[n].p, c: skin.bind[i].slice(0, 3) })), low = {};
  for (let v = 0; v < skin.count; v += 1) {
    const w = [0, 1, 2, 3].map((j) => skin.weights[v * 4 + j]), name = skin.joints[skin.bones[v * 4 + w.indexOf(Math.max(...w))]]; if (!/^[imrl]3[LR]$/.test(name)) continue;
    const at3 = [0, 0, 0], sum = w.reduce((a, x) => a + x, 0);
    for (let j = 0; j < 4; j += 1) if (w[j]) { const m = turns[skin.bones[v * 4 + j]], q = rotate(m.r, [0, 1, 2].map((c) => skin.base[v * 3 + c] - m.c[c])); for (let c = 0; c < 3; c += 1) at3[c] += w[j] / sum * (q[c] + m.p[c]); }
    if (!low[name] || at3[1] < low[name][1]) low[name] = at3;
  }
  return low;
};

for (const id of ['held-calf-raise', 'one-leg-stand']) test(`${id}: every fingertip rests on the counter and stays there`, () => {
  const { around: { counter }, poses } = played(id), first = fingertips(poses[0].bones); assert.equal(Object.keys(first).length, 8);
  for (const i of [0, 12, 18, 24, 30, 45]) for (const [name, tip] of Object.entries(fingertips(poses[i].bones))) {
    const above = (tip[1] - counter.level) * 1000; assert.ok(Math.abs(above) < 3, `${name} is ${above.toFixed(1)} mm off the counter`);
    assert.ok(tip[2] > counter.edge && tip[2] < counter.edge + 0.3, 'the fingertip is over the counter'); assert.ok(far(tip, first[name]) < 2, 'the fingertip does not slide');
  }
});

test('one-leg-stand: the body is over the standing foot while the other one is up, and the knee clears the counter', () => {
  const { around: { counter }, poses } = played('one-leg-stand'); let up = 0;
  for (const p of poses) {
    up = Math.max(up, p.bones.toeR.p[1] - poses[0].bones.toeR.p[1]); assert.ok(Math.abs(p.com[2] - p.midfoot[2]) < 0.02, 'balanced from front to back'); assert.ok(p.bones.tibR.p[2] + 0.075 < counter.edge + 0.03, 'the knee clears the cabinet');
    if (p.bones.toeR.p[1] - poses[0].bones.toeR.p[1] > 0.005) assert.ok(Math.abs(p.com[0] - p.midfoot[0]) < 0.055, 'balanced from side to side');
  }
  assert.ok(up > 0.12, 'the foot is clearly off the floor');
});

test('low-step: one foot stays on the step, the other comes up to it through free air, and the hand keeps its place on the rail', () => {
  const { e, around: { stair }, poses } = played('low-step'), { rise, run, rail } = e.stair, rest = body.rest.toeL[1];
  assert.deepEqual([stair.rise, stair.run, stair.rail.x, stair.rail.above], [rise, run, rail.x, rail.above], 'the stair that is drawn is the stair that is climbed');
  for (const p of poses) {
    assert.ok(Math.abs(p.bones.toeL.p[1] - rise - rest) < 0.001, 'the left foot is on the step'); assert.ok(far(palm(p, 'R', 'grip'), [-rail.x, railAt(e.stair, rail.hand), rail.hand]) < 3, 'the hand is on the rail');
    // The tip of the shoe is about 10 cm in front of the toe joint. Past the edge of the step it has to be above it.
    const toe = p.bones.toeR.p; if (toe[2] + 0.1 > stair.edge + 0.005) assert.ok(toe[1] - rest > rise - 0.004, `the toe cuts ${((rise - toe[1] + rest) * 100).toFixed(1)} cm into the step`);
  }
  const top = poses.find((p) => p.depth === 1); assert.ok(far(top.bones.toeR.p, [-top.bones.toeL.p[0], top.bones.toeL.p[1], top.bones.toeL.p[2]]) < 5, 'both feet end side by side');
});

test('supported-row: the palm rests on the seat of the chair that is drawn', () => {
  const { around: { chair }, poses } = played('supported-row');
  for (const p of poses) {
    const hand = palm(p, 'R', 'palm'); assert.ok(Math.abs(hand[1] - chair.level) < 0.003, `the palm is ${((hand[1] - chair.level) * 1000).toFixed(0)} mm off the seat`); assert.ok(Math.abs(hand[0] - chair.aside) < 0.16 && Math.abs(hand[2] - chair.at) < 0.16, 'the palm is on the seat');
    // The dumbbell passes beside the chair, not through it.
    const bell = p.props.bells[0].at; assert.ok(bell[0] - 0.055 > chair.aside + 0.215 || bell[1] - 0.055 > chair.level, 'the weight clears the chair'); assert.ok(p.angles.R.elbow > 5 && p.angles.R.elbow < 45, 'the supporting arm is long but not locked');
  }
});

test('towel-row: the towel keeps its length, and the body stays one straight line that leans a little', () => {
  const { e, around, poses } = played('towel-row'); assert.equal(around.towel.level, e.towel.y); assert.ok(e.towel.z > around.towel.edge);
  for (const p of poses) for (const S of ['L', 'R']) {
    const hand = palm(p, S, 'grip'); assert.ok(Math.abs(Math.hypot(hand[1] - e.towel.y, hand[2] - e.towel.z) - e.towel.long) < 0.004, 'the towel does not stretch'); assert.ok(Math.abs(p.angles[S].hip) < 8 && p.angles[S].knee < 8);
    const back = Math.atan2(p.bones.footL.p[2] - p.bones.femL.p[2], p.bones.femL.p[1] - p.bones.footL.p[1]) * 180 / Math.PI; assert.ok(back > 0 && back < 25, `leans back ${back.toFixed(0)} degrees`);
  }
});

test('band-press: the band under the feet runs in front of the arm and never through it', () => {
  const { poses } = played('band-press'), less = (a, b) => a.map((x, i) => x - b[i]), dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
  for (const p of poses) {
    const hand = p.props.bells[0].at, toe = p.bones.toeL.p, foot = [toe[0] + 0.035, 0.012, toe[2] - 0.01], shoulder = p.bones.humL.p, elbow = p.bones.ulnaL.p, wrist = p.bones.handL.p;
    // Half of the arm's own thickness: with its sleeve above the elbow, and bare below it, where the band starts 12 cm from the handle.
    for (const [a, b, thick] of [[shoulder, elbow, 0.06], [elbow, wrist, 0.045]]) for (let s = 0.12; s < 0.45; s += 0.01) {
      const q = hand.map((x, i) => x + (foot[i] - x) * s), way = less(b, a), k = dot(less(q, a), way) / dot(way, way); if (k < 0 || k > 0.8) continue;
      const off = less(q, a.map((x, i) => x + way[i] * k)); assert.ok(off[2] > 0 && Math.hypot(...off) > thick, `the band is ${(Math.hypot(...off) * 1000).toFixed(0)} mm from the middle of the arm`);
    }
  }
});
