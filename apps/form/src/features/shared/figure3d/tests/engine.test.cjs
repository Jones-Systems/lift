const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync, readdirSync } = require('node:fs');
const { dirname, join, resolve } = require('node:path');
const ts = require('typescript');
const { transpileCached } = require('../../../../integration/tests/fixtures/transpile-cache.cjs');

// Compile the engine in memory. It has no imports outside its own folder, and this loader keeps it that way.
const root = join(__dirname, '..');
const modules = new Map();
function load(file) {
  if (file.endsWith('.json')) return JSON.parse(readFileSync(file, 'utf8'));
  if (modules.has(file)) return modules.get(file).exports;
  const mod = { exports: {} };
  modules.set(file, mod);
  const code = transpileCached(ts, file, readFileSync(file, 'utf8'), { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true });
  new Function('require', 'module', 'exports', code)(name => {
    const target = resolve(dirname(file), name);
    assert.ok(name.startsWith('.') && target.startsWith(root), `the engine must stay free of outside imports: ${name}`);
    return load(target.endsWith('.json') ? target : `${target}.ts`);
  }, mod, mod.exports);
  return mod.exports;
}
const part = name => load(join(root, `${name}.ts`));
const { audit } = part('audit');
const { createBody } = part('body');
const { parseExercise } = part('exercise');
const { createClip } = part('motion');
const { MotionPlayer } = part('player');
const { compileTrack, sampleTrack, STRIDE } = part('track');
const files = part('exercises/index').EXERCISE_FILES;

const assets = join(__dirname, '../../../../../assets/figure');
const header = JSON.parse(readFileSync(join(assets, 'anatomy.json'), 'utf8'));
const figure = JSON.parse(readFileSync(join(assets, 'figure.json'), 'utf8'));
const body = createBody(header);
const ids = Object.keys(files);
const copy = id => structuredClone(files[id]);

// Largest distance any joint moved between two poses, in millimetres.
function jump(a, b) {
  let worst = 0;
  for (let n = 0; n < body.names.length; n += 1) {
    const o = n * STRIDE + 4;
    worst = Math.max(worst, Math.hypot(a[o] - b[o], a[o + 1] - b[o + 1], a[o + 2] - b[o + 2]));
  }
  return worst * 1000;
}

test('the mesh and its index belong together', () => {
  const mesh = readFileSync(join(assets, 'figure.bin'));
  assert.equal(mesh.length, figure.bytes);
  let a = 1, b = 0;
  for (const byte of mesh) { a = (a + byte) % 65521; b = (b + a) % 65521; }
  assert.equal(((b << 16) | a) >>> 0, figure.adler);
  assert.deepEqual(figure.bones, body.names, 'the figure is bound to this skeleton');
  for (const file of [header, figure]) assert.match(file.attribution, /BodyParts3D.*CC Attribution 4\.0/);
});

test('every main and helping muscle has a place on both sides of the body', () => {
  const mesh = readFileSync(join(assets, 'figure.bin')), [at, count] = figure.views.label;
  const points = new Array(figure.labels.length).fill(0);
  for (const label of mesh.subarray(at, at + count)) points[label] += 1;
  for (const id of ids) for (const muscle of [...files[id].muscles.primary, ...files[id].muscles.secondary]) for (const side of ['L', 'R']) {
    const area = figure.labels.reduce((n, l, i) => n + (l.side === side && (l.group === muscle || l.over === muscle) ? points[i] : 0), 0);
    assert.ok(area >= 40, `${id}: ${muscle} ${side} covers ${area} points`);
  }
});

test('every exercise file is in the catalog under its own id', () => {
  const onDisk = readdirSync(join(root, 'exercises')).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)).sort();
  assert.deepEqual([...ids].sort(), onDisk);
});

test('elbows and knees bend at the joint, not along the limb', () => {
  const mesh = readFileSync(join(assets, 'figure.bin')), v = figure.views, bone = n => figure.bones.indexOf(n);
  const pos = new Uint16Array(mesh.buffer.slice(mesh.byteOffset + v.pos[0], mesh.byteOffset + v.pos[0] + v.pos[1] * 2));
  for (const S of ['L', 'R']) for (const [upper, lower, half, end, reach] of [['hum', ['ulna', 'rad'], 'elbH', 'hand', 0.06], ['fem', ['tib'], 'kneeH', 'foot', 0.08]]) {
    const top = body.rest[upper + S], joint = body.rest[lower[0] + S], line = body.rest[end + S].map((x, k) => x - top[k]), l = Math.hypot(...line);
    let above = 0, below = 0;
    for (let i = 0; i < figure.count; i += 1) {
      const w = {}; for (let k = 0; k < 4; k += 1) w[mesh[v.bone[0] + i * 4 + k]] = mesh[v.weight[0] + i * 4 + k] / 255;
      const share = n => w[bone(n + S)] ?? 0, low = lower.reduce((n, b) => n + share(b), 0), limb = share(upper) + low + share(half);
      if (limb < 0.95) continue;
      const along = [0, 1, 2].reduce((n, k) => n + (figure.lo[k] + pos[i * 3 + k] / 65535 * (figure.hi[k] - figure.lo[k]) - joint[k]) * line[k] / l, 0);
      // Past 6 cm from the elbow, or 8 cm from the knee and its kneecap, the skin follows one bone alone.
      if (along < -reach) { above += 1; assert.ok(share(upper) > 0.9, `${upper}${S} skin ${(along * 100).toFixed(1)} cm above the joint bends with it`); }
      if (along > reach) { below += 1; assert.ok(low > 0.9, `${lower[0]}${S} skin ${(along * 100).toFixed(1)} cm below the joint lags behind it`); }
    }
    assert.ok(above > 300 && below > 300, `${upper}${S}: ${above} points above and ${below} below`);
  }
});

for (const id of ids) test(`${id} is physically possible and matches its targets`, () => {
  const parsed = parseExercise(files[id]);
  assert.ok(parsed.ok, parsed.ok ? '' : parsed.errors.join(' '));
  assert.equal(files[id].id, id);
  const result = audit(body, parsed.exercise);
  assert.deepEqual(result.findings.filter(f => f.level === 'fail'), []);
  assert.ok(result.stats.fileBytes < 2048, 'an exercise stays under 2 KB');
});

test('the audit catches movements a body cannot do', () => {
  const far = copy('reverse-lunge');
  far.feet.rear.back = [[0, 0], [0.3, 1.2], [1, 1.2]];
  assert.ok(audit(body, far).findings.some(f => f.code === 'joint'));
  const quick = copy('biceps-curl');
  quick.tempo.back = 0.25; quick.tempo.out = 0.25;
  assert.ok(audit(body, quick).findings.some(f => f.code === 'snap'));
  // Hands far outside elbows that are pinned to the ribs, then elbows folded in front of the chest.
  const rack = copy('back-squat');
  rack.hands.grip = 1.75; rack.elbows = [[0.35, -1, -0.42], [0.35, -1, -0.42]];
  Object.assign(rack.pose, { retract: 14, elevate: 0, wrist: 22 });
  assert.ok(audit(body, rack).findings.some(f => f.code === 'forearm'));
  const press = copy('overhead-press');
  press.hands.grip = 1.3; press.hands.from = { chest: [0.262, 0.015] }; press.elbows[0] = [0.4, -1, 0.8]; press.pose.wrist = [26, 10];
  assert.ok(audit(body, press).findings.some(f => f.code === 'elbow-in'));
});

test('bad files are refused with a reason, and never throw', () => {
  const bad = [
    ['version', e => { e.version = 1; }],
    ['tempo', e => { delete e.tempo; }],
    ['tempo', e => { e.tempo.out = 0; }],
    ['knee', e => { e.pose.knee = [0, 400]; }],
    ['knee', e => { e.pose.knee = NaN; }],
    ['depths', e => { e.pose.knee = [[0, 1], [0, 2]]; }],
    ['channel', e => { e.pose.wing = 3; }],
    ['muscle', e => { e.muscles.primary = ['wings']; }],
    ['plank', e => { e.root = { mode: 'plank' }; }],
    ['back', e => { e.hands.to = 'hang'; }],
    ['https', e => { e.sources[0].url = 'javascript:alert(1)'; }],
  ];
  for (const [word, change] of bad) {
    const file = copy('back-squat');
    change(file);
    const parsed = parseExercise(file);
    assert.equal(parsed.ok, false, word);
    assert.match(parsed.errors.join(' '), new RegExp(word));
  }
  const junk = [null, undefined, 3, 'x', [], {}, { root: null, hands: 4, feet: [], pose: 'a', muscles: 2 }];
  for (const value of junk) assert.equal(parseExercise(value).ok, false);
});

test('any file the parser accepts solves to finite numbers', () => {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const shake = (value, key = '') => {
    if (typeof value === 'number') return key === 'version' || key === 'source' ? value : value * (0.4 + random() * 1.3);
    if (Array.isArray(value)) return value.map(x => shake(x));
    if (!value || typeof value !== 'object') return value;
    return Object.fromEntries(Object.entries(value).map(([k, x]) => [k, k === 'targets' || k === 'sources' ? x : shake(x, k)]));
  };
  let solved = 0;
  for (let i = 0; i < 220; i += 1) {
    const parsed = parseExercise(shake(files[ids[i % ids.length]]));
    if (!parsed.ok) continue;
    const clip = createClip(body, parsed.exercise);
    for (const t of [0, 0.2, 0.45, 0.8]) {
      const { bones } = clip.pose(t);
      for (const n of body.names) assert.ok([...bones[n].r, ...bones[n].p].every(Number.isFinite), `${parsed.exercise.id} ${n}`);
    }
    solved += 1;
  }
  assert.ok(solved > 40, `only ${solved} variants were valid`);
});

test('the loop has no seam', () => {
  for (const id of ids) {
    const track = compileTrack(body, files[id]), a = new Float32Array(track.row), b = new Float32Array(track.row);
    sampleTrack(track, 0.99999, a);
    sampleTrack(track, 0, b);
    assert.ok(jump(a, b) < 0.5, id);
  }
});

function run(player, steps) {
  let now = 0;
  player.advance(now);
  for (const step of steps) player.advance(now += step);
  return player;
}

test('uneven frames land in the same place as even ones', () => {
  const a = new MotionPlayer(body), b = new MotionPlayer(body);
  a.load(files['back-squat']); b.load(files['back-squat']);
  run(a, Array(120).fill(10));
  run(b, Array(20).fill([4, 31, 7, 18]).flat());
  assert.ok(Math.abs(a.frame.t - b.frame.t) < 1e-6);
  assert.ok(jump(a.frame.row, b.frame.row) < 0.01);
});

test('a long stall, a clock that runs backwards and time in the background do not jump the rep', () => {
  const player = new MotionPlayer(body);
  player.load(files['back-squat']); player.advance(0); player.advance(16);
  const before = player.frame.t;
  player.advance(60000);
  assert.ok((player.frame.t - before) * player.frame.track.seconds <= 0.101);
  const held = player.frame.t;
  player.advance(100); assert.equal(player.frame.t, held);
  player.advance(NaN); assert.equal(player.frame.t, held);
  player.suspend(); player.advance(9e6); assert.equal(player.frame.t, held);
});

test('a change of exercise only ever shows real poses, and swaps while nothing is visible', () => {
  const player = new MotionPlayer(body, { cache: 12 }), { frame } = player, want = new Float32Array(frame.row.length);
  player.load(files[ids[0]]); player.advance(0);
  assert.equal(frame.opacity, 1, 'the first exercise is simply there');
  let now = 0, shown = frame.track, last = 1, changes = 0;
  for (let i = 0; i < 900; i += 1) {
    // Long waits, quick taps, and a change of mind half way.
    if (i % 60 === 0 || i % 60 === 4 || (i > 600 && i % 7 === 0)) player.load(files[ids[(i * 5 + 1) % ids.length]]);
    player.advance(now += 16.7);
    sampleTrack(frame.track, frame.t, want);
    assert.ok(jump(frame.row, want) < 0.001, 'no pose is ever a mix of two exercises');
    if (frame.track !== shown) { changes += 1; assert.equal(frame.opacity, 0, 'the swap is out of sight'); assert.equal(frame.t, 0); }
    else assert.ok(Math.abs(frame.opacity - last) < 0.12, 'opacity never flashes');
    shown = frame.track; last = frame.opacity;
  }
  assert.ok(changes > 14, `${changes} changes`);
});

test('a change of exercise finishes on the last one chosen, playing or paused', () => {
  for (const paused of [false, true]) {
    const player = new MotionPlayer(body);
    player.load(files['back-squat']); player.advance(0);
    if (paused) player.pause();
    for (const id of ['deadlift', 'bench-press', 'pull-up']) { player.load(files[id]); player.advance(20); }
    assert.equal(player.chosen.id, 'pull-up');
    for (let t = 40; t < 700; t += 16) player.advance(t);
    assert.equal(player.frame.track.id, 'pull-up');
    assert.equal(player.frame.opacity, 1);
    assert.equal(player.frame.t > 0, !paused);
  }
  const player = new MotionPlayer(body);
  player.load(files['back-squat']); player.advance(0); player.load(files.deadlift); player.advance(50); player.load(files['back-squat']);
  assert.equal(player.chosen.id, 'back-squat', 'changing back cancels the change');
  player.load(files.deadlift); player.seek(0.3);
  assert.deepEqual([player.frame.track.id, player.frame.opacity], ['deadlift', 1], 'asking for a moment shows it at once');
});

test('a bad file leaves the current exercise playing', () => {
  const seen = [], player = new MotionPlayer(body, { onError: id => seen.push(id) });
  player.load(files['push-up']);
  const { track } = player.frame;
  assert.equal(player.load({ id: 'broken' }), false);
  assert.equal(player.frame.track, track);
  assert.deepEqual(seen, ['broken']);
  player.advance(0);
  assert.equal(player.advance(16), true);
});

test('pause, seek and speed', () => {
  const player = new MotionPlayer(body);
  player.load(files.deadlift); player.seek(0.4);
  assert.ok(Math.abs(player.frame.t - 0.4) < 1e-9);
  player.pause(); player.advance(0); assert.equal(player.advance(50), false);
  player.seek(-0.25); assert.equal(player.frame.t, 0.75);
  player.seek(NaN); assert.equal(player.frame.t, 0.75);
  player.play(); player.setSpeed(0); player.advance(100); assert.equal(player.frame.t, 0.75);
  player.setSpeed(NaN); assert.equal(player.rate, 0);
  player.setSpeed(99); assert.equal(player.rate, 4);
});

test('the cache stays bounded and never serves an edited exercise from an old track', () => {
  const player = new MotionPlayer(body, { cache: 3, changeMs: 0 });
  for (const file of Object.values(files)) player.load(file);
  assert.ok(player.cached <= 3);
  const edited = copy('back-squat');
  player.load(edited);
  const first = player.frame.track;
  edited.pose.knee = [4, 90];
  player.load(edited);
  assert.notEqual(player.frame.track, first);
});

test('every view reads one pose buffer that playing never replaces', () => {
  const player = new MotionPlayer(body);
  player.load(files['back-squat']);
  const { row } = player.frame;
  run(player, Array(500).fill(16));
  assert.equal(player.frame.row, row);
});
