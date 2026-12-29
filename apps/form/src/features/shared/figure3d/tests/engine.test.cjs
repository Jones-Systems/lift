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
const { audit, HEAD_OUTLINE, joltOf, SIDEWAYS, skinGap, THIGH, TRUNK_WIDTH } = part('audit');
const { BAR_RADIUS, createBody } = part('body');
const { parseExercise, read } = part('exercise');
const { inv, mix, mul, rotate, sub, turn, twist, unit } = part('math');
const { createClip, holdOf, LEG_OUTLINE, SKULL_BACK, straightPath } = part('motion');
const { MotionPlayer } = part('player');
const { at, closeHand, measure, seatOf, solveArm, solveHelpers } = part('solve');
const { barBend, compileTrack, sampleTrack, STRIDE } = part('track');
const files = part('exercises/index').EXERCISE_FILES;

const assets = join(__dirname, '../../../../../assets/figure');
const header = JSON.parse(readFileSync(join(assets, 'anatomy.json'), 'utf8'));
const figure = JSON.parse(readFileSync(join(assets, 'figure.json'), 'utf8'));
const body = createBody(header);
const ids = Object.keys(files);
const copy = id => structuredClone(files[id]);
// Hands with something in them, as against hands laid flat and empty ones.
const gripped = id => ['grip', 'press'].includes(holdOf(files[id]));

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
    const place = n => figure.bind[bone(n + S)].slice(0, 3), top = place(upper), joint = place(lower[0]), line = place(end).map((x, k) => x - top[k]), l = Math.hypot(...line);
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

// How each bone carries the skin from the sculpted pose to this one, as three rows of a matrix.
const boneMoves = row => figure.bind.map((bind, n) => {
  const now = [...row.subarray(n * STRIDE, n * STRIDE + 7)], r = mul(now.slice(0, 4), inv(bind.slice(3, 7)));
  const [x, y, z] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(axis => rotate(r, axis)), p = sub(now.slice(4), rotate(r, bind.slice(0, 3)));
  return [0, 1, 2].map(k => [x[k], y[k], z[k], p[k]]);
});

// A drawn muscle that is stretched to three times its length no longer looks like itself: that is where cracks, steps and
// smears begin. The hollow of the armpit is folded shut at rest and has to open, so there only a patch of about 4 by 4 cm
// on each side, one edge in thirty, may pass four times.
const OPEN_STRETCH = 3, HOLLOW = { at: [0.175, 1.22, -0.01], radius: 0.11, stretch: 4, share: 0.03 };
test('the skin of the neck, shoulders and back never tears or folds over a whole rep', () => {
  const mesh = readFileSync(join(assets, 'figure.bin')), v = figure.views, read = (view, Type) => new Type(mesh.buffer.slice(mesh.byteOffset + view[0], mesh.byteOffset + view[0] + view[1] * Type.BYTES_PER_ELEMENT));
  const packed = read(v.pos, Uint16Array), faces = read(v.idx, v.idx[2] === 'u2' ? Uint16Array : Uint32Array), rest = Float64Array.from(packed, (n, i) => figure.lo[i % 3] + n / 65535 * (figure.hi[i % 3] - figure.lo[i % 3]));
  const inside = i => Math.abs(rest[i * 3]) < 0.26 && rest[i * 3 + 1] > 1.15 && rest[i * 3 + 1] < 1.535, slot = new Map(), edges = new Map();
  const put = i => { if (!slot.has(i)) slot.set(i, slot.size); return slot.get(i); };
  for (let f = 0; f < faces.length; f += 3) for (let k = 0; k < 3; k += 1) {
    const a = faces[f + k], b = faces[f + (k + 1) % 3], key = Math.min(a, b) * figure.count + Math.max(a, b);
    if (edges.has(key) || !inside(a) || !inside(b)) continue;
    const mid = [0, 1, 2].map(n => (rest[a * 3 + n] + rest[b * 3 + n]) / 2), h = HOLLOW.at;
    // Edges of a millimetre or two come from the mesh, not the body. They count as 3 mm.
    edges.set(key, { a: put(a), b: put(b), length: Math.max(0.003, Math.hypot(...[0, 1, 2].map(n => rest[a * 3 + n] - rest[b * 3 + n]))), hollow: Math.hypot(Math.abs(mid[0]) - h[0], mid[1] - h[1], mid[2] - h[2]) < HOLLOW.radius, mid });
  }
  const points = [...slot.keys()], list = [...edges.values()], hollow = list.filter(e => e.hollow).length, posed = new Float64Array(points.length * 3), faults = [];
  assert.ok(list.length > 40000 && hollow > 8000, `${list.length} edges, ${hollow} of them in the armpits`);
  for (const id of ids) {
    const track = compileTrack(body, parseExercise(files[id]).exercise), row = new Float32Array(track.row);
    let worst = { x: 0 }, most = 0;
    for (let step = 0; step < 24; step += 1) {
      sampleTrack(track, step / 24, row);
      const moves = boneMoves(row);
      points.forEach((i, n) => {
        for (let k = 0; k < 3; k += 1) {
          let sum = 0;
          for (let j = 0; j < 4; j += 1) { const share = mesh[v.weight[0] + i * 4 + j], m = moves[mesh[v.bone[0] + i * 4 + j]][k]; if (share) sum += share / 255 * (m[0] * rest[i * 3] + m[1] * rest[i * 3 + 1] + m[2] * rest[i * 3 + 2] + m[3]); }
          posed[n * 3 + k] = sum;
        }
      });
      let over = 0;
      for (const e of list) {
        const x = Math.hypot(posed[e.a * 3] - posed[e.b * 3], posed[e.a * 3 + 1] - posed[e.b * 3 + 1], posed[e.a * 3 + 2] - posed[e.b * 3 + 2]) / e.length;
        if (e.hollow) over += x > HOLLOW.stretch ? 1 : 0; else if (x > worst.x) worst = { x, step, mid: e.mid };
      }
      most = Math.max(most, over / hollow);
    }
    if (worst.x > OPEN_STRETCH) faults.push(`${id}: skin at ${worst.mid.map(n => (n * 100).toFixed(0))} cm is stretched ${worst.x.toFixed(1)} times, ${Math.round(worst.step / 24 * 100)}% into the rep`);
    if (most > HOLLOW.share) faults.push(`${id}: ${(most * 100).toFixed(1)}% of the armpit is stretched over ${HOLLOW.stretch} times`);
  }
  assert.deepEqual(faults, []);
});

// The part of the drawing code that shapes the skin. It needs no screen, so it is held to the same rules here.
const view = name => load(join(root, '../../../journeys/harbor/figure', `${name}.ts`));
const drawn = () => { const mesh = readFileSync(join(assets, 'figure.bin')); return view('asset').readFigure(figure, mesh.buffer.slice(mesh.byteOffset, mesh.byteOffset + mesh.length)); };

test('no build folds the skin over where muscles grow', () => {
  const { buildSurface, EVERYDAY, PART } = view('surface'), fig = drawn();
  for (const { id, shape } of [{ id: 'Harbor', shape: EVERYDAY }]) {
    const { pos, nor: out, indices: f, part } = buildSurface(fig, figure.bones, shape), place = i => pos.subarray(i * 3, i * 3 + 3); let turned = 0;
    for (let i = 0; i < f.length; i += 3) {
      // Clothes and shoes are pieces of their own and may fold. This is about the skin.
      if (part[f[i]] !== PART.skin) continue;
      const [a, b, c] = [place(f[i]), place(f[i + 1]), place(f[i + 2])], u = [0, 1, 2].map(k => b[k] - a[k]), w = [0, 1, 2].map(k => c[k] - a[k]);
      const facing = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]].reduce((n, x, k) => n + x * (out[f[i] * 3 + k] + out[f[i + 1] * 3 + k] + out[f[i + 2] * 3 + k]), 0);
      if (facing < 0) turned += 1;
    }
    // A fold shows as a black speck, and in a lifted arm's pit as a black patch.
    assert.equal(turned, 0, `${id}: ${turned} triangles lie turned over`);
  }
});

test('in a hang the shoulder line climbs from the neck without a dip or a notch', () => {
  const { swell, swellAt } = view('surface'), fig = drawn(), track = compileTrack(body, parseExercise(files['pull-up']).exercise), row = new Float32Array(track.row);
  const push = id => { const t = compileTrack(body, parseExercise(files[id]).exercise); sampleTrack(t, 0, row); return ['L', 'R'].map(S => Math.hypot(...swell(row, figure.bind, figure.bones, S))); };
  for (const id of ['back-squat', 'biceps-curl', 'calf-raise', 'deadlift']) assert.deepEqual(push(id), [0, 0], `${id} starts with low shoulders and a flat trapezius`);
  sampleTrack(track, 0, row);
  const moves = boneMoves(row);
  for (const [side, S] of [[1, 'L'], [-1, 'R']]) {
    const up = swell(row, figure.bind, figure.bones, S), top = new Map();
    for (let i = 0; i < fig.count; i += 1) {
      const p = [...fig.base.subarray(i * 3, i * 3 + 3)]; if (p[0] * side < 0 || p[1] < 1.25 || p[1] > 1.47 || Math.abs(p[0]) > 0.2) continue;
      const now = [0, 1].map(k => { let sum = up[k] * swellAt(...p); for (let j = 0; j < 4; j += 1) { const m = moves[fig.bones[i * 4 + j]][k]; sum += fig.weights[i * 4 + j] / 255 * (m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3]); } return sum; });
      const at = Math.round(now[0] * side * 100); top.set(at, Math.max(top.get(at) ?? 0, now[1]));
    }
    // The side of the neck comes down until 6 to 7 cm from the midline. From there the line runs out to the top of the shoulder at 12 cm:
    // it never sinks, never jumps as it does at the edge of a notch, and ends clearly higher.
    for (let at = 8; at <= 12; at += 1) {
      const step = (top.get(at) - top.get(at - 1)) * 1000;
      assert.ok(step > -4, `${S}: the shoulder line dips by ${(-step).toFixed(0)} mm at ${at} cm`);
      assert.ok(step < 20, `${S}: the shoulder line jumps up by ${step.toFixed(0)} mm at ${at} cm, the edge of a notch`);
    }
    assert.ok(top.get(12) - top.get(7) > 0.015, `${S}: a flat shelf lies beside the neck, it climbs ${((top.get(12) - top.get(7)) * 1000).toFixed(0)} mm in 5 cm`);
  }
});

test('a lifted arm keeps the round of its muscles, with no corner between shoulder and elbow', () => {
  const fig = drawn(), at = name => figure.bind[figure.bones.indexOf(name)], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = a => a.map(x => x / Math.hypot(...a)), less = (a, b) => a.map((x, k) => x - b[k]);
  // Sixteen lines run down each upper arm with a point every centimetre, each point the middle of the skin around it.
  // Skin of the ribs that lies beside the arm is not part of it.
  const lines = [], ROUND = 16, FROM = 0.14, DOWN = 9;
  for (const S of ['L', 'R']) {
    const h = at(`hum${S}`).slice(0, 3), u = unit(less(at(`ulna${S}`).slice(0, 3), h)), x = unit(cross(u, [0, 0, 1])), y = cross(u, x), own = new Set(['hum', 'shoH', 'elbH', 'ulna'].map(n => figure.bones.indexOf(n + S))), knots = Array.from({ length: ROUND * DOWN }, () => ({ skin: [], sum: 0 }));
    for (let i = 0; i < fig.count; i += 1) {
      const p = [...fig.base.subarray(i * 3, i * 3 + 3)], d = less(p, h), a = dot(d, u), off = less(d, u.map(n => n * a));
      if (a < FROM - 0.015 || a > FROM + DOWN * 0.01 + 0.005 || Math.hypot(...off) > 0.08 || p[0] * h[0] < 0) continue;
      let share = 0; for (let j = 0; j < 4; j += 1) if (own.has(fig.bones[i * 4 + j])) share += fig.weights[i * 4 + j] / 255;
      if (share < 0.35) continue;
      const turn = Math.atan2(dot(off, y), dot(off, x)) * 180 / Math.PI;
      for (let r = 0; r < ROUND; r += 1) for (let n = 0; n < DOWN; n += 1) {
        const side = Math.abs(((turn - r * 360 / ROUND) % 360 + 540) % 360 - 180), w = Math.exp(-(((a - FROM - n * 0.01) / 0.004) ** 2 + (side / 7) ** 2) / 2);
        if (w > 0.02) { const k = knots[r * DOWN + n]; k.skin.push({ i, p, w }); k.sum += w; }
      }
    }
    for (let r = 0; r < ROUND; r += 1) { const line = knots.slice(r * DOWN, (r + 1) * DOWN); if (line.every(k => k.skin.length > 2)) lines.push({ S, line }); }
  }
  assert.ok(lines.length > 24, `${lines.length} lines down the arms`);
  const turns = moves => lines.map(({ line }) => {
    const q = line.map(({ skin, sum }) => { const c = [0, 0, 0]; for (const { i, p, w } of skin) for (let j = 0; j < 4; j += 1) { const share = fig.weights[i * 4 + j] / 255 * w / sum; if (share) { const m = moves[fig.bones[i * 4 + j]]; for (let k = 0; k < 3; k += 1) c[k] += share * (m[k][0] * p[0] + m[k][1] * p[1] + m[k][2] * p[2] + m[k][3]); } } return c; });
    return q.slice(4).map((end, n) => Math.acos(Math.min(1, dot(unit(less(q[n + 2], q[n])), unit(less(end, q[n + 2]))))) * 180 / Math.PI);
  });
  const rest = turns(figure.bones.map(() => [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0]])), faults = [];
  for (const id of ids) {
    const track = compileTrack(body, parseExercise(files[id]).exercise), row = new Float32Array(track.row); let worst = { x: 0 };
    for (let step = 0; step < 24; step += 1) { sampleTrack(track, step / 24, row); turns(boneMoves(row)).forEach((line, l) => line.forEach((x, n) => { if (x - rest[l][n] > worst.x) worst = { x: x - rest[l][n], step, S: lines[l].S, cm: FROM * 100 + n + 2 }; })); }
    // Up to about 20 degrees within 2 cm reads as a muscle. At 30 the outline shows a corner.
    if (worst.x > 22) faults.push(`${id}: the skin ${worst.cm.toFixed(0)} cm down the ${worst.S} arm bends ${worst.x.toFixed(0)} degrees, ${Math.round(worst.step / 24 * 100)}% into the rep`);
  }
  assert.deepEqual(faults, []);
});

test('the deltoid swings half-way with the arm but hardly twists with it', () => {
  for (const S of ['L', 'R']) {
    const limb = unit(sub(body.rest[`ulna${S}`], body.rest[`hum${S}`])), scap = `scap${S}`, hum = `hum${S}`;
    const helper = move => {
      const bones = structuredClone(createClip(body, files['calf-raise']).pose(0).bones);
      bones[hum] = { r: mul(bones[scap].r, move), p: bones[hum].p };
      return mul(inv(bones[scap].r), solveHelpers(body, bones)[`shoH${S}`].r);
    };
    const twisted = Math.abs(twist(helper(turn(limb, 90)), limb)), forward = rotate(helper(turn([1, 0, 0], -90)), limb), whole = rotate(turn([1, 0, 0], -90), limb);
    const between = (a, b) => Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])) * 180 / Math.PI;
    // An arm under a bar on the back turns about 100 degrees on its own axis. A deltoid that took half of it bulged like a cap.
    assert.ok(twisted > 5 && twisted < 30, `${S}: twists ${twisted.toFixed(0)} of 90 degrees`);
    assert.ok(Math.abs(between(limb, forward) - between(limb, whole) / 2) < 1, `${S}: swings ${between(limb, forward).toFixed(0)} of ${between(limb, whole).toFixed(0)} degrees`);
  }
});

test('the outline that keeps a bar out of the head is the skin of the figure', () => {
  const mesh = readFileSync(join(assets, 'figure.bin')), v = figure.views, carried = ['neckA', 'neckB', 'head'].map(n => figure.bones.indexOf(n)), skin = [];
  const pos = new Uint16Array(mesh.buffer.slice(mesh.byteOffset + v.pos[0], mesh.byteOffset + v.pos[0] + v.pos[1] * 2));
  const midline = [];
  for (let i = 0; i < figure.count; i += 1) {
    const shares = carried.map(bone => { let sum = 0; for (let k = 0; k < 4; k += 1) if (mesh[v.bone[0] + i * 4 + k] === bone) sum += mesh[v.weight[0] + i * 4 + k] / 255; return sum; });
    const [x, y, z] = [0, 1, 2].map(k => figure.lo[k] + pos[i * 3 + k] / 65535 * (figure.hi[k] - figure.lo[k]));
    if (shares[0] + shares[1] + shares[2] >= 0.5) skin.push([y, z]);
    if (Math.abs(x) < 0.012) midline.push({ y, z, upper: shares[1], head: shares[2] });
  }
  for (const [y, z, head, upper] of HEAD_OUTLINE) {
    assert.ok(Math.min(...skin.map(p => Math.hypot(p[0] - y, p[1] - z))) < 0.006, `no skin near ${y}, ${z}`);
    // It also has to move like that skin. From the lips up that is the skull alone, or the mouth gapes when the neck bends.
    const near = midline.filter(p => Math.hypot(p.y - y, p.z - z) < 0.007), mean = key => near.reduce((sum, p) => sum + p[key] / near.length, 0);
    assert.ok(near.length > 5 && Math.abs(mean('head') - head) < 0.06 && Math.abs(mean('upper') - upper) < 0.06, `skin at ${y}, ${z} follows the head by ${mean('head').toFixed(2)} and the upper neck by ${mean('upper').toFixed(2)}`);
  }
  const far = skin.filter(([y, z]) => {
    let inside = false, near = Infinity;
    HEAD_OUTLINE.forEach(([ay, az], i) => {
      const [by, bz] = HEAD_OUTLINE[(i + 1) % HEAD_OUTLINE.length], t = Math.max(0, Math.min(1, ((y - ay) * (by - ay) + (z - az) * (bz - az)) / ((by - ay) ** 2 + (bz - az) ** 2)));
      near = Math.min(near, Math.hypot(y - ay - t * (by - ay), z - az - t * (bz - az)));
      if (ay > y !== by > y && z < az + (y - ay) / (by - ay) * (bz - az)) inside = !inside;
    });
    return !inside && near > 0.006 && y > 1.425;
  });
  assert.equal(far.length, 0, `${far.length} points of skin stand outside it`);
});

test('the outlines that keep a weight out of the legs and trunk are the skin of the figure', () => {
  const mesh = readFileSync(join(assets, 'figure.bin')), v = figure.views, pos = new Uint16Array(mesh.buffer.slice(mesh.byteOffset + v.pos[0], mesh.byteOffset + v.pos[0] + v.pos[1] * 2));
  const skin = Array.from({ length: figure.count }, (_, i) => { let most = 0; for (let k = 1; k < 4; k += 1) if (mesh[v.weight[0] + i * 4 + k] > mesh[v.weight[0] + i * 4 + most]) most = k; return { bone: figure.bones[mesh[v.bone[0] + i * 4 + most]], p: [0, 1, 2].map(k => figure.lo[k] + pos[i * 3 + k] / 65535 * (figure.hi[k] - figure.lo[k])) }; });
  // The outlines are those of the Athletic build, which stands up to 12 mm outside the plain mesh.
  const fits = (outline, found, where) => assert.ok(outline - found > -0.004 && outline - found < 0.016, `${where}: outline ${(outline * 1000).toFixed(0)} mm, mesh ${(found * 1000).toFixed(0)} mm`);
  const { hip, knee, ankle } = body.leg.L;
  const cut = (from, to, share, bones) => {
    const d = to.map((x, k) => x - from[k]), l = Math.hypot(...d), down = d.map(x => x / l), out = [], long = Math.hypot(down[1], down[2]), ahead = [0, down[2] / long, -down[1] / long];
    for (const { bone, p } of skin) { if (!bones.test(bone)) continue; const q = p.map((x, k) => x - from[k]), t = q.reduce((s2, x, k) => s2 + x * down[k], 0); if (Math.abs(t - share * l) < 0.012) out.push([q.reduce((s2, x, k) => s2 + x * ahead[k], 0), q[0] - down[0] * t]); }
    return { front: Math.max(...out.map(o => o[0])), side: Math.max(...out.map(o => o[1])) };
  };
  for (const share of [0.2, 0.4, 0.6, 0.8]) {
    const at2 = cut(hip, knee, share, /^(fem|tib|pelvis)/);
    fits(read(THIGH.front, share), at2.front, `thigh front at ${share}`); fits(read(THIGH.side, share), at2.side, `thigh side at ${share}`);
  }
  for (const share of [0.25, 0.5, 0.75]) fits(read(LEG_OUTLINE.shin, share), cut(knee, ankle, share, /^tib/).front, `shin at ${share}`);
  for (const y of [0.98, 1.04, 1.12, 1.2, 1.28]) fits(read(TRUNK_WIDTH, y), Math.max(...skin.filter(q => /^(pelvis|L\d|thorax)$/.test(q.bone) && Math.abs(q.p[1] - y) < 0.012 && q.p[2] > 0).map(q => q.p[0])), `trunk width at ${y}`);
});

for (const id of ids) test(`${id} is physically possible and matches its targets`, () => {
  const parsed = parseExercise(files[id]);
  assert.ok(parsed.ok, parsed.ok ? '' : parsed.errors.join(' '));
  assert.equal(files[id].id, id);
  const result = audit(body, parsed.exercise);
  assert.deepEqual(result.findings.filter(f => f.level === 'fail'), []);
  assert.ok(result.stats.fileBytes < 2048, 'an exercise stays under 2 KB');
});

const heavy = ids.filter(id => files[id].load.kind === 'barbell');
test('a loaded bar moves like a loaded bar', () => {
  for (const id of heavy) {
    const clip = createClip(body, files[id]), { first, start, out, end, back, stick } = files[id].tempo, dt = 0.02;
    const [from, time] = first === 'lift' ? [start, out] : [start + out + end, back];
    const path = [], n = Math.round(time / dt);
    for (let i = 0; i <= n; i += 1) path.push(clip.pose(Math.min(0.99999, (from + time * i / n) / clip.seconds)).props.bar);
    const speed = path.slice(1).map((p, i) => Math.hypot(p[1] - path[i][1], p[2] - path[i][2]) * n / time);
    const rise = path.slice(1).map((p, i) => p[1] - path[i][1]);
    assert.ok(Math.min(...rise) > -0.001, `${id}: the bar never sinks on the way up`);
    assert.ok(Math.max(...speed) < 0.9, `${id}: ${Math.max(...speed).toFixed(2)} m/s is too quick for a heavy bar`);
    const jolt = Math.max(...speed.slice(1).map((v, i) => Math.abs(v - speed[i]) * n / time));
    assert.ok(jolt < 5, `${id}: the bar changes speed at ${jolt.toFixed(1)} m/s2`);
    assert.ok(speed[0] < 0.12 && speed.at(-1) < 0.12, `${id}: the bar starts and stops gently`);
    if (stick) {
      const at = Math.round(stick[0] * speed.length), slow = Math.min(...speed.slice(at - 6, at + 7));
      assert.ok(slow < 0.85 * Math.max(...speed.slice(0, at)) && slow < 0.95 * Math.max(...speed.slice(at)), `${id}: the bar slows at the sticking point`);
    }
  }
});

test('the deadlift is pushed by the legs, then finished by the hips', () => {
  const clip = createClip(body, files.deadlift), { start, out } = files.deadlift.tempo, at = x => clip.pose((start + out * x * 0.9999) / clip.seconds);
  const poses = Array.from({ length: 101 }, (_, i) => at(i / 100)), knee = p => p.angles.L.knee, bar = p => p.props.bar[1];
  const [floor, pass, top] = [poses[0], poses.find(p => bar(p) > p.bones.tibL.p[1] + 0.04), poses[100]];
  assert.ok(Math.abs(bar(floor) - 0.225) < 0.004, `the plates rest on the floor, not at ${bar(floor)}`);
  // The hips start well above the knees: the tracked lifters' thighs lean 48 to 58 degrees from upright there. It used to be 71, a squat.
  const thigh = p => Math.atan2(p.bones.tibL.p[2] - p.bones.femL.p[2], p.bones.femL.p[1] - p.bones.tibL.p[1]) * 180 / Math.PI;
  assert.ok(thigh(floor) > 46 && thigh(floor) < 62, `the thighs start ${thigh(floor).toFixed(0)} degrees from upright`);
  // When the bar passes the knee, the tracked lifters have done 46 to 53% of the knee's work and 23 to 38% of the back's.
  const share = (f, p) => (f(floor) - f(p)) / (f(floor) - f(top)), trunk = p => p.trunk;
  assert.ok(share(knee, pass) > 0.46, `the knees have done ${share(knee, pass).toFixed(2)} of their work at the knee`);
  assert.ok(share(trunk, pass) > 0.2 && share(trunk, pass) < 0.38, `the back has done ${share(trunk, pass).toFixed(2)} of its work at the knee`);
  // Hips and shoulders then rise together. Theirs has done 32 to 47% at 60% of the way up and 58 to 70% at 80%, read a little early. Ours had done 15 and 42%.
  const up = x => poses.find(p => bar(p) >= bar(floor) + x * (bar(top) - bar(floor)));
  for (const [x, least] of [[0.6, 0.28], [0.8, 0.5]]) assert.ok(share(trunk, up(x)) > least, `the back has done ${share(trunk, up(x)).toFixed(2)} of its work at ${x}`);
  assert.ok(top.trunk > -3 && top.trunk < 6, `it stands tall and does not lean back, not at ${top.trunk.toFixed(0)}`);
  // From there the hips travel forward to the bar while it stays against the legs.
  const hips = p => p.bones.femL.p[2];
  assert.ok(hips(top) - hips(pass) > 0.15, `the hips drive ${((hips(top) - hips(pass)) * 100).toFixed(0)} cm forward`);
  assert.ok(hips(pass) - hips(floor) < 0.1);
  for (const p of poses) assert.ok(Math.abs(p.props.bar[2] - p.midfoot[2]) < 0.075, 'the bar stays over the foot');
});

test('the pull and the way down are one sweep: the back neither stops half way nor starts flat', () => {
  const clip = createClip(body, files.deadlift), { start, out, end, back } = files.deadlift.tempo, lean = t => { const { femL, humL } = clip.pose(t / clip.seconds).bones; return Math.atan2(humL.p[2] - femL.p[2], humL.p[1] - femL.p[1]) * 180 / Math.PI; };
  // From hip to shoulder three tracked lifters start 65 to 86 degrees from upright. Ours was 74, with the hips all but level with the shoulders.
  assert.ok(lean(start) > 62 && lean(start) < 72, `the back starts ${lean(start).toFixed(0)} degrees from upright`);
  for (const [from, time] of [[start, out], [start + out + end, back]]) {
    const turn = Array.from({ length: 60 }, (_, i) => Math.abs(lean(from + time * (i + 1) / 60.001) - lean(from + time * i / 60.001)) * 60 / time);
    // The speed of the back may not fall and pick up again. It used to drop by 10 degrees a second on the way up, and by 40 on the way down.
    const stall = Math.max(...turn.slice(1, -1).map((v, i) => Math.min(Math.max(...turn.slice(0, i + 1)), Math.max(...turn.slice(i + 2))) - v));
    assert.ok(stall < 4, `the back slows by ${stall.toFixed(0)} degrees a second in the middle`);
  }
});

test('a hanging bar goes nearly straight and the knees make way for it', () => {
  // Legs with a kneecap that stands 12 mm out at 45 cm. The bar passes in front of all of it, without a bend the hips would feel.
  const bump = y => 0.03 + 0.012 * Math.exp(-(((y - 0.45) / 0.03) ** 2)), path = straightPath(Array.from({ length: 65 }, (_, i) => [0.2 + i / 64 * 0.6, bump(0.2 + i / 64 * 0.6)]));
  for (let y = 0.21; y < 0.79; y += 0.01) {
    assert.ok(path(y) > bump(y) - 0.006 && path(y) < bump(y) + 0.013, `${(y * 100).toFixed(0)} cm up, the bar is ${((path(y) - bump(y)) * 1000).toFixed(0)} mm off the legs`);
    assert.ok(Math.abs(path(y + 0.01) + path(y - 0.01) - 2 * path(y)) / 1e-4 < 8, `the path bends sharply ${(y * 100).toFixed(0)} cm up`);
  }
  assert.equal(straightPath([[0.5, 0.1], [0.5, 0.1]])(0.5), 0.1, 'a bar that never moves');
  // In the lifts themselves, sixty times a second: this was 16 m/s2 at the kneecap, going down.
  for (const id of ['deadlift', 'romanian-deadlift']) {
    const clip = createClip(body, files[id]), n = Math.round(clip.seconds * 60), hips = Array.from({ length: n }, (_, i) => [...clip.pose(i / n).bones.pelvis.p]);
    const { peak, at: when } = joltOf(hips, clip.seconds / n);
    assert.ok(peak < 4, `${id}: the hips change speed at ${peak.toFixed(1)} m/s2 ${(when / 60).toFixed(2)} s into the rep`);
  }
});

test('a squatter keeps the head over the shoulders', () => {
  const file = files['back-squat'], { start, out, end } = file.tempo, clip = createClip(body, file), low = clip.pose((start + out + end / 2) / clip.seconds);
  // Where a tracker marks the ear and the shoulder of this figure, as in design/form-figure-engine/match/lib.mjs, so it compares with the clips.
  const ear = at(body, low.bones, 'head', [0.079, 1.556, 0.046]), shoulder = at(body, low.bones, 'humL', body.rest.humL.map((x, k) => x + [-0.001, 0.005, 0.013][k]));
  const neck = Math.atan2(ear[2] - shoulder[2], ear[1] - shoulder[1]) * 180 / Math.PI;
  // From shoulder to ear, three of the four tracked lifters lean 33 to 41 degrees at the bottom, the fourth 69. Ours leaned 53.
  assert.ok(neck > 25 && neck < 48, `the neck leans ${neck.toFixed(0)} degrees forward`);
  const [, y, z] = rotate(low.bones.head.r, [0, 0, 1]);
  assert.ok(Math.abs(Math.atan2(y, z)) * 180 / Math.PI < 15, 'and the face looks ahead');
});

test('a row pulls the elbows back along the ribs, not out to the sides', () => {
  const clip = createClip(body, files['bent-over-row']), { start, out } = files['bent-over-row'].tempo;
  for (let i = 0; i <= 20; i += 1) {
    const p = clip.pose((start + out * i / 20 * 0.9999) / clip.seconds), u = [0, 1, 2].map(k => p.bones.ulnaL.p[k] - p.bones.humL.p[k]), side = Math.asin(u[0] / Math.hypot(...u)) * 180 / Math.PI;
    // The tracked lifters stay between 2 and 37 degrees from start to finish. It used to reach 47.
    assert.ok(side > 0 && side < 38, `the upper arm points ${side.toFixed(0)} degrees out at step ${i}`);
  }
});

// The hardest any joint in the list is thrown over a whole rep, in m/s2, read 60 times a second.
function jolts(clip, names) {
  const n = Math.round(clip.seconds * 60), poses = Array.from({ length: n }, (_, i) => clip.pose(i / n).bones);
  return Object.fromEntries(names.map(name => [name, Math.max(...poses.map((b, i) => {
    const before = poses[(i + n - 1) % n][name].p, after = poses[(i + 1) % n][name].p;
    return Math.hypot(...b[name].p.map((x, k) => (after[k] + before[k] - 2 * x) * 3600));
  }))]));
}

test('a row brings the bar to the belly, with the elbows up level with the back and the wrists straight', () => {
  const file = files['bent-over-row'], clip = createClip(body, file), { start, out, end } = file.tempo, top = clip.pose((start + out + end / 2) / clip.seconds), { bones, props: { bar }, angles: { L } } = top;
  const degrees = (a, b) => Math.atan2(a, b) * 180 / Math.PI, back = rotate(inv(bones.pelvis.r), sub(bar, bones.pelvis.p));
  // The navel lies about 16 cm above the hip joints. The bar used to stop at 12 cm, on the shorts and 17 mm short of them.
  const gap = skinGap(body, bones, bar).trunk - BAR_RADIUS;
  assert.ok(back[1] > 0.145 && back[1] < 0.2, `the bar ends ${(back[1] * 100).toFixed(0)} cm above the hip joints`);
  assert.ok(gap < 0.001 && gap > -0.01, `the bar ends ${(gap * 1000).toFixed(0)} mm from the belly`);
  // Seen from the side the tracked athletes' upper arms finish 80 to 101 degrees back from hanging. Ours stopped at 76, with the hands bent back 26.
  const upper = degrees(bones.humL.p[2] - bones.ulnaL.p[2], bones.humL.p[1] - bones.ulnaL.p[1]), fore = degrees(bones.ulnaL.p[2] - bones.handL.p[2], bones.ulnaL.p[1] - bones.handL.p[1]);
  assert.ok(upper > 86 && upper < 102, `the upper arm finishes at ${upper.toFixed(0)} degrees`);
  assert.ok(L.wrist < 15 && Math.abs(fore) < 12, `the wrist is bent back ${L.wrist.toFixed(0)} degrees under a forearm that leans ${fore.toFixed(0)}`);
  const { femL, head, handL } = jolts(clip, ['femL', 'head', 'handL']);
  assert.ok(femL < 4 && head < 6 && handL < 9, `hips ${femL.toFixed(1)}, head ${head.toFixed(1)}, hands ${handL.toFixed(1)} m/s2`);
});

test('a pull-up starts with the shoulders by the ears, draws them down early, and never stares at the ceiling', () => {
  const file = files['pull-up'], clip = createClip(body, file), { start, out } = file.tempo, poses = [0, 0.3, 0.6, 1].map(x => clip.pose((start + out * x * 0.9999) / clip.seconds));
  const gap = p => p.bones.head.p[1] - p.bones.humL.p[1], [hang, early, , top] = poses.map(gap);
  assert.ok(top - hang > 0.05 && early - hang > 0.3 * (top - hang), `head above shoulder: ${poses.map(gap)}`);
  // From ear to nose the tracked lifters look 7 to 34 degrees above level. At rest that line drops 9 degrees.
  for (const p of poses) { const [, y, z] = rotate(p.bones.head.r, [0, -0.158, 0.987]), up = Math.atan2(y, z) * 180 / Math.PI; assert.ok(up > 5 && up < 36, `the face points ${up.toFixed(0)} degrees up`); }
});

test('a curl starts with nearly straight arms at the sides and turns the palms up steadily', () => {
  const file = files['biceps-curl'], clip = createClip(body, file), { start, out } = file.tempo, at = x => clip.pose((start + out * x * 0.9999) / clip.seconds);
  // Three of the four lifters it is tuned to start with the elbow bent 6 to 15 degrees; the fourth never straightens it.
  assert.ok(at(0).angles.L.elbow < 15 && at(0).angles.L.shoulder < 15);
  // How far the forearm still is from palm up, by share of the way up. The tracked lifters' dumbbells tilt about 50, 30, 20 and 5 degrees there.
  const height = p => p.props.bells[0].at[1], from = height(at(0)), all = height(at(1)) - from, poses = Array.from({ length: 101 }, (_, i) => at(i / 100));
  for (const [share, tilt] of [[0.3, 50], [0.6, 30], [0.8, 20], [1, 5]]) { const p = poses.find(q => height(q) >= from + all * share - 1e-6), turn = p.angles.L.pronation; assert.ok(Math.abs(turn - tilt) < 16, `${turn.toFixed(0)} degrees at ${share}`); }
  const elbow = p => p.bones.ulnaL.p, still = Math.max(...poses.map(p => Math.hypot(...[0, 1, 2].map(k => elbow(p)[k] - elbow(poses[0])[k]))));
  assert.ok(still < 0.09, `the elbow wanders ${(still * 100).toFixed(0)} cm`);
});

test('a hanging bar stays against the legs, and the arms hang from the shoulders', () => {
  for (const id of ['deadlift', 'romanian-deadlift']) {
    const clip = createClip(body, files[id]), { first, start, out } = files[id].tempo;
    const poses = Array.from({ length: 41 }, (_, i) => clip.pose((start + out * i / 40 * 0.9999) / clip.seconds)), top = first === 'lift' ? poses[40] : poses[0];
    for (const { bones, props: { bar } } of poses) {
      // Where the bar passes the knee there is only the kneecap between it and the bones.
      if (Math.abs(bar[1] - bones.tibL.p[1]) > 0.03) continue;
      assert.ok(bar[2] - bones.tibL.p[2] < 0.11, `${id}: the bar passes ${((bar[2] - bones.tibL.p[2]) * 100).toFixed(0)} cm in front of the knee joint`);
    }
    const [arm, wrist] = [top.bones.humL.p, top.bones.handL.p], slope = Math.atan2(wrist[2] - arm[2], arm[1] - wrist[1]) * 180 / Math.PI;
    assert.ok(slope < 14, `${id}: the arms reach ${slope.toFixed(0)} degrees forward at the top`);
  }
});

test('a calf raise lifts the body in one even push', () => {
  const clip = createClip(body, files['calf-raise']), { start, out } = files['calf-raise'].tempo, height = x => clip.pose((start + out * x * 0.9999) / clip.seconds).bones.femL.p[1];
  // The tracked athletes rise at 21 to 34 cm/s in one go. Ours crept up at 4 cm/s, then popped to 13 within a tenth of a second.
  const share = (height(0.5) - height(0)) / (height(1) - height(0)), { femL, head } = jolts(clip, ['femL', 'head']);
  assert.ok(share > 0.45 && share < 0.65, `halfway through the lift it has done ${(share * 100).toFixed(0)}% of the way`);
  assert.ok(femL < 4 && head < 4, `hips ${femL.toFixed(1)}, head ${head.toFixed(1)} m/s2`);
});

test('a body up on its toes balances over the balls of the feet, with the weights hanging plumb', () => {
  const clip = createClip(body, files['calf-raise']), { start, out, end } = files['calf-raise'].tempo, top = clip.pose((start + out + end / 2) / clip.seconds);
  assert.ok(top.angles.L.ankle < -20, 'the ankle does the lifting');
  for (const S of ['L', 'R']) assert.ok(Math.abs(top.com[2] - top.bones['toe' + S].p[2]) < 0.02, 'the body would fall over');
  top.props.bells.forEach((bell, i) => {
    const elbow = top.bones[i ? 'ulnaR' : 'ulnaL'].p, wrist = top.bones[i ? 'handR' : 'handL'].p, line = v => v.map(x => x / Math.hypot(...v));
    const arm = line(wrist.map((x, k) => x - elbow[k])), hang = line(bell.at.map((x, k) => x - wrist[k]));
    assert.ok(Math.acos(arm[0] * hang[0] + arm[1] * hang[1] + arm[2] * hang[2]) * 180 / Math.PI < 8, 'the dumbbell hangs in line with the forearm');
  });
  const back = copy('calf-raise');
  back.root.over = 0;
  assert.ok(audit(body, back).findings.some(f => f.code === 'balance'));
});

test('a lunge stands on the front foot while the other steps, then plants it for good', () => {
  const file = files['reverse-lunge'], clip = createClip(body, file), { start, out } = file.tempo, floor = clip.pose(0).bones.toeR.p[1];
  const poses = Array.from({ length: 61 }, (_, i) => clip.pose((start + out * i / 60 * 0.9999) / clip.seconds)), low = poses[60];
  const landed = poses.findIndex((p, i) => i > 5 && p.bones.toeR.p[1] - floor < 0.002 && p.bones.toeR.p[2] < -0.3);
  assert.ok(landed > 0 && landed < 50, 'the rear foot lands before the bottom');
  for (const p of poses.slice(landed)) assert.ok(Math.abs(p.bones.toeR.p[2] - low.bones.toeR.p[2]) < 0.01, 'the rear foot slides along the floor');
  const back = Math.atan2(low.bones.femR.p[2] - low.bones.tibR.p[2], low.bones.femR.p[1] - low.bones.tibR.p[1]) * 180 / Math.PI;
  assert.ok(back > 25, `the rear thigh leans back only ${back.toFixed(0)} degrees`);
  const between = copy('reverse-lunge');
  delete between.feet.rear.shift;
  assert.ok(audit(body, between).findings.some(f => f.code === 'one-leg'));
});

test('a lunge keeps its weight over what carries it all the way down and up, and steps without a jolt', () => {
  const file = files['reverse-lunge'], clip = createClip(body, file), { start, out, end, back } = file.tempo, { heel, ankle } = body.leg.L;
  const hips = p => p.bones.femL.p[1], first = clip.pose(0), floor = first.bones.toeR.p[1], at = s => clip.pose(Math.min(0.99999, s / clip.seconds)), low = at(start + out);
  for (const [from, time] of [[start, out], [start + out + end, back]]) {
    let share = 0;
    for (let i = 0; i <= 90; i += 1) {
      const p = at(from + time * i / 90), air = p.bones.toeR.p[1] - floor > 0.004, front = p.bones.toeL.p[2], behind = p.bones.footL.p[2] + heel[2] - ankle[2];
      // With the rear foot in the air only the front foot carries the body. The tracked athletes fall the last 3 to 5 cm into the step. Ours used to hang 13 cm behind its heel for half a second.
      const rear = air ? behind : Math.min(behind, p.bones.toeR.p[2]);
      assert.ok(p.com[2] > rear - 0.025 && p.com[2] < front, `at ${(from + time * i / 90).toFixed(2)} s the weight is ${((rear - p.com[2]) * 100).toFixed(1)} cm behind what carries it`);
      if (air) share = Math.max(share, (hips(first) - hips(p)) / (hips(first) - hips(low)));
    }
    // Their rear foot is on the floor for all but the first 20 to 60% of the drop. Ours came down at 75%.
    assert.ok(share > 0.15 && share < 0.55, `the rear foot is in the air until ${(share * 100).toFixed(0)}% of the drop`);
  }
  const { femL, head, footR } = jolts(clip, ['femL', 'head', 'footR']);
  // The hips and head were thrown at 12 and 11 m/s2, the rear foot at 37.
  assert.ok(femL < 8 && head < 8 && footR < 25, `hips ${femL.toFixed(1)}, head ${head.toFixed(1)}, rear foot ${footR.toFixed(1)} m/s2`);
});

test('a steel bar bends by what a beam of its size would', () => {
  // By hand: 60 kg held 48 cm apart. 26.9 kg hangs 48.5 cm outside each hand of a shaft of 6034 N m2.
  const byHand = 26.85 * 9.81 * 0.485 ** 2 * (0.24 + 0.485 / 3) / 6034;
  assert.ok(Math.abs(barBend(60, 0.24) - byHand) < 1e-4 && byHand > 0.0035 && byHand < 0.0045, `${barBend(60, 0.24)} m, by hand ${byHand}`);
  assert.ok(barBend(200, 0.24) > 3 * barBend(60, 0.24), 'a heavy deadlift bends it far more');
  assert.equal(barBend(0, 0.24), 0);
});

test('a loaded bar stays sturdy through the rep, and its plates never sink into the floor', () => {
  for (const id of heavy) {
    const track = compileTrack(body, files[id]), at = body.names.length * STRIDE, clear = [];
    for (let i = 0; i < track.samples; i += 1) {
      const y = track.data[i * track.row + at + 1], bend = track.data[i * track.row + at + 23];
      assert.ok(bend >= 0 && y - bend > 0.224, `${id}: bar ${y}, bend ${bend}`);
      if (y > 0.24) clear.push(bend * 1000);
    }
    const least = Math.min(...clear), most = Math.max(...clear);
    assert.ok(least > 0.4 && most < 6, `${id} bends the bar ${least.toFixed(1)} to ${most.toFixed(1)} mm at these loads`);
    // What the eye reads as wobble is the change, not the bend.
    assert.ok(most - least < 1.5, `${id}: the plates move ${(most - least).toFixed(1)} mm against the hands`);
  }
});

test('the player hands on every number a view draws from', () => {
  for (const id of ids) {
    const player = new MotionPlayer(body);
    player.load(files[id]); player.seek(0.4);
    const { row, track } = player.frame, direct = new Float32Array(track.row);
    sampleTrack(track, player.frame.t, direct);
    assert.deepEqual(row, direct, `${id}: the live pose lost part of its row`);
  }
});

test('a loaded wrist stays in line with the forearm, and the thumb closes round the bar', () => {
  for (const id of ids.filter(i => files[i].hands.mode === 'bar' || files[i].hands.mode === 'fixedBar')) {
    const clip = createClip(body, files[id]);
    for (let i = 0; i < 60; i += 1) {
      const p = clip.pose(i / 60), bar = p.props.bar ?? p.props.fixedBar;
      for (const S of ['L', 'R']) {
        assert.ok(Math.abs(p.angles[S].deviation - SIDEWAYS[holdOf(files[id])]) < 10, `${id}: the wrist is bent ${p.angles[S].deviation.toFixed(0)} degrees sideways`);
        // The thumb's last joint is beside the bar, on the index finger's side of the hand.
        const t = p.bones['thC' + S].p, near = Math.hypot(t[1] - bar[1], t[2] - bar[2]), x = Math.abs(t[0]);
        assert.ok(near > 0.02 && near < 0.045, `${id}: the thumb is ${(near * 1000).toFixed(0)} mm from the bar`);
        const index = Math.abs(p.bones['i1' + S].p[0]), little = Math.abs(p.bones['l1' + S].p[0]);
        assert.ok(Math.abs(x - index) < Math.abs(x - little), `${id}: the thumb crosses the palm`);
      }
    }
  }
});

test('a lateral raise stops at shoulder height with a soft elbow and the arms a little in front', () => {
  const clip = createClip(body, files['lateral-raise']), { start, out } = files['lateral-raise'].tempo;
  for (let i = 0; i <= 20; i += 1) {
    const p = clip.pose((start + out * i / 20 * 0.9999) / clip.seconds), shoulder = p.bones.humL.p, [bell] = p.props.bells;
    assert.ok(bell.at[1] < shoulder[1] + 0.01, `the hand is ${((bell.at[1] - shoulder[1]) * 100).toFixed(1)} cm above the shoulder`);
    assert.ok(bell.at[2] > shoulder[2], 'the hand is behind the shoulder');
    assert.ok(p.angles.L.elbow > 25 && p.angles.L.elbow < 45, `the elbow is bent ${p.angles.L.elbow.toFixed(0)} degrees`);
  }
});

test('the head can be drawn straight back with the face level', () => {
  const pose = chin => { const file = copy('lateral-raise'); file.pose.chin = chin; return createClip(body, file).pose(0).bones.head; };
  const [plain, back] = [pose(0), pose(20)], ahead = b => rotate(b.r, [0, 0, 1]);
  assert.ok(plain.p[2] - back.p[2] > 0.02, `the head moves ${((plain.p[2] - back.p[2]) * 1000).toFixed(0)} mm back`);
  assert.ok(Math.abs(ahead(plain)[1] - ahead(back)[1]) < 1e-6, 'the face does not tilt');
});

// The skin of one hand: which bone each point follows most, where it goes when the figure takes a pose, and its triangles.
const HAND = { L: /^(hand|[imrl][123]|th[ABC])L$/, R: /^(hand|[imrl][123]|th[ABC])R$/ };
const ARM = { L: /^(ulna|rad|elbH|hand|[imrl][123]|th[ABC])L$/, R: /^(ulna|rad|elbH|hand|[imrl][123]|th[ABC])R$/ };
function handSkin(S, bones = HAND) {
  const mesh = readFileSync(join(assets, 'figure.bin')), v = figure.views, points = [], at = new Map();
  const shorts = ([from, count]) => new Uint16Array(mesh.buffer.slice(mesh.byteOffset + from, mesh.byteOffset + from + count * 2)), pos = shorts(v.pos), idx = shorts(v.idx);
  for (let i = 0; i < figure.count; i += 1) {
    const held = [0, 1, 2, 3].map(k => ({ n: mesh[v.bone[0] + i * 4 + k], w: mesh[v.weight[0] + i * 4 + k] / 255 })).filter(x => x.w > 0);
    if (!held.every(x => bones[S].test(figure.bones[x.n]))) continue;
    const p = [0, 1, 2].map(k => figure.lo[k] + pos[i * 3 + k] / 65535 * (figure.hi[k] - figure.lo[k]));
    const parts = held.map(({ n, w }) => {
      const [x, y, z, a, b, c, d] = figure.bind[n];
      return { bone: figure.bones[n], w, own: rotate([-a, -b, -c, d], [p[0] - x, p[1] - y, p[2] - z]) };
    });
    at.set(i, points.length);
    points.push({ bone: parts.reduce((a, b) => (b.w > a.w ? b : a)).bone.slice(0, -1), parts });
  }
  points.faces = [];
  for (let i = 0; i < idx.length; i += 3) if (at.has(idx[i]) && at.has(idx[i + 1]) && at.has(idx[i + 2])) points.faces.push([at.get(idx[i]), at.get(idx[i + 1]), at.get(idx[i + 2])]);
  return points;
}
const placed = (point, bones) => point.parts.reduce((sum, { bone, w, own }) => {
  const to = bones[bone], q = rotate(to.r, own);
  return [0, 1, 2].map(k => sum[k] + w * (to.p[k] + q[k]));
}, [0, 0, 0]);

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], without = (v, u) => v.map((x, k) => x - dot(v, u) * u[k]);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// How a closed hand meets a bar. Millimetres: per bone the nearest skin (below zero is inside the bar), the skin of the
// thumb to the index finger, its tip to the index or middle finger, and the fingertips to the palm. Degrees: how far round
// the bar each fingertip gets, where 0 is straight across from the palm and 90 is the side of the wrist.
function hold(skin, bones, bar, S = 'L') {
  const near = {}, at = {}, reach = {}, points = skin.map(point => placed(point, bones)), radius = bar.radius ?? BAR_RADIUS;
  const own = v => rotate(bones['hand' + S].r, rotate(body.arm[S].hand, v)), out = unit(without(own([0, 0, 1]), bar.dir)), up = unit(without(without(own([0, 1, 0]), bar.dir), out));
  skin.forEach(({ bone }, i) => {
    const p = points[i], r = without(p.map((x, k) => x - bar.at[k]), bar.dir), gap = (Math.hypot(...r) - radius) * 1000;
    near[bone] = Math.min(near[bone] ?? Infinity, gap);
    if (bone[1] === '3') reach[bone[0]] = Math.max(reach[bone[0]] ?? -180, Math.atan2(dot(r, up), dot(r, out)) * 180 / Math.PI);
    (at[bone] ??= []).push(p);
  });
  const apart = (a, b) => 1000 * Math.sqrt(Math.min(...a.flatMap(n => at[n]).map(p => { let least = Infinity; for (const n of b) for (const q of at[n]) least = Math.min(least, (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2); return least; })));
  return { near, reach, own, apart, index: apart(['thB', 'thC'], ['i1', 'i2', 'i3']), thumb: apart(['thC'], ['i2', 'i3', 'm2', 'm3']), palm: apart(['i3', 'm3', 'r3', 'l3'], ['hand', 'thA']) };
}

// The outline of a hand and its bar from one side: the largest patch of background shut in between them, in square millimetres.
function daylight(points, faces, bar, eye) {
  const right = unit(cross(Math.abs(eye[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], eye)), top = cross(eye, right), flat = p => [dot(p, right) * 1000, dot(p, top) * 1000];
  const side = unit(cross(bar.dir, Math.abs(bar.dir[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), over = cross(bar.dir, side), dots = points.map(flat), shapes = faces.map(f => f.map(i => dots[i]));
  // The piece of the bar that lies in this hand, 10 cm to each side.
  const middle = dot(points[0].map((x, k) => x - bar.at[k]), bar.dir);
  const ring = end => Array.from({ length: 16 }, (_, i) => flat(bar.at.map((x, k) => x + (middle + end) * bar.dir[k] + BAR_RADIUS * (Math.cos(i * Math.PI / 8) * side[k] + Math.sin(i * Math.PI / 8) * over[k])))), [a, b] = [ring(-0.1), ring(0.1)];
  for (let i = 0; i < 16; i += 1) { const j = (i + 1) % 16; shapes.push([a[i], a[j], b[i]], [b[i], b[j], a[j]], [a[0], a[i], a[j]], [b[0], b[i], b[j]]); }
  const all = shapes.flat(), [x0, y0] = [0, 1].map(k => Math.floor(Math.min(...all.map(p => p[k]))) - 2), [w, h] = [Math.ceil(Math.max(...all.map(p => p[0]))) + 3 - x0, Math.ceil(Math.max(...all.map(p => p[1]))) + 3 - y0], grid = new Uint8Array(w * h);
  for (const [p, q, r] of shapes) {
    const area = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    if (Math.abs(area) < 1e-9) continue;
    for (let y = Math.ceil(Math.min(p[1], q[1], r[1])); y <= Math.max(p[1], q[1], r[1]); y += 1) for (let x = Math.ceil(Math.min(p[0], q[0], r[0])); x <= Math.max(p[0], q[0], r[0]); x += 1) {
      const u = ((q[0] - x) * (r[1] - y) - (q[1] - y) * (r[0] - x)) / area, v = ((r[0] - x) * (p[1] - y) - (r[1] - y) * (p[0] - x)) / area;
      if (u >= 0 && v >= 0 && u + v <= 1) grid[(y - y0) * w + x - x0] = 1;
    }
  }
  const flood = from => { let n = 0; const next = [from]; grid[from] = 1; while (next.length) { const k = next.pop(), x = k % w; n += 1; for (const [to, ok] of [[k - 1, x > 0], [k + 1, x < w - 1], [k - w, k >= w], [k + w, k < w * (h - 1)]]) if (ok && !grid[to]) { grid[to] = 1; next.push(to); } } return n; };
  flood(0);
  let most = 0;
  grid.forEach((v, k) => { if (!v) most = Math.max(most, flood(k)); });
  return most;
}
// Where a hand is looked at from, for a left hand with x toward the thumb, y toward the wrist and z out of the palm. The
// outline from behind is the same as from in front, so these are twelve sides. The first is along the bar.
const VIEWS = { 'the thumb': null, 'the thumb and palm': [1, 0, 1], 'the thumb and back': [1, 0, -1], 'the thumb and fingertips': [1, -1, 0], 'the thumb and wrist': [1, 1, 0], 'the fingertips': [0, 1, 0] };

test('every hand is a fist round what it holds: palm and fingers on the bar, the thumb on the fingers, no daylight between', () => {
  const skin = { L: handSkin('L'), R: handSkin('R') }, arm = { L: handSkin('L', ARM), R: handSkin('R', ARM) }, wrong = [];
  for (const id of ids.filter(gripped)) {
    const clip = createClip(body, files[id]);
    for (let i = 0; i < 6; i += 1) {
      const p = clip.pose(i / 6);
      ['L', 'R'].forEach((S, side) => {
        const bar = p.props.bells[side] ?? { at: p.props.bar ?? p.props.fixedBar, dir: [1, 0, 0] }, { near, reach, own, index, thumb, palm, apart } = hold(skin[S], p.bones, bar, S);
        const check = (ok, what) => { if (!ok) wrong.push(`${id} ${S} at ${(i / 6).toFixed(2)}: ${what}`); };
        for (const f of ['i', 'm', 'r', 'l']) for (const n of [1, 2, 3]) check(near[f + n] < 3.5 && near[f + n] > -3, `${f + n} is ${near[f + n].toFixed(1)} mm off the bar`);
        for (const [bone, d] of Object.entries(near)) check(d > -4, `${bone} is ${(-d).toFixed(1)} mm inside the bar`);
        check(near.hand < 2, `the palm is ${near.hand.toFixed(1)} mm off the bar`);
        // Three fingers go round the far side of the bar and turn back to the palm. The little one is too short to go past it.
        for (const [f, least] of [['i', 35], ['m', 42], ['r', 42], ['l', -5]]) check(reach[f] > least && reach[f] < 90, `the ${f} finger ends ${reach[f].toFixed(0)} degrees round the bar`);
        // Their tips nearly reach the palm, and none goes into it.
        check(palm > 4 && palm < 10, `the nearest fingertip is ${palm.toFixed(1)} mm from the palm`);
        check(thumb < 4, `the thumb is ${thumb.toFixed(1)} mm from the fingers`);
        check(index < 2.5, `the thumb is ${index.toFixed(1)} mm from the index finger`);
        // It lies across that finger, so its tip comes near the middle one.
        const beyond = apart(['thC'], ['m2', 'm3']);
        check(beyond < 12, `the thumb ends ${beyond.toFixed(1)} mm short of the middle finger`);
        for (const [f, g] of ['im', 'mr', 'rl']) { const gap = apart([f + 2], [g + 1, g + 2, g + 3]); check(gap < 3, `${f} and ${g} are ${gap.toFixed(1)} mm apart`); }
        if (i % 3) return;
        // Seen along the bar, some light is left in the corner between bar, palm and first finger. From other sides there is next to none.
        const points = arm[S].map(point => placed(point, p.bones));
        for (const [from, v] of Object.entries(VIEWS)) {
          const light = daylight(points, arm[S].faces, bar, v ? unit(own([S === 'L' ? v[0] : -v[0], v[1], v[2]])) : bar.dir);
          check(light < (v ? 35 : 100), `${light} mm2 of daylight between hand and bar from ${from}`);
        }
      });
    }
  }
  assert.ok(wrong.length === 0, `${wrong.length} faults\n${wrong.slice(0, 40).join('\n')}`);
});

test('a thumb lies still on the bar through a rep', () => {
  // The bar turns in the palm by up to 20 degrees as the elbows open. The thumb turns with it and its joints hardly move.
  const turned = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]))) * 180 / Math.PI;
  const own = ([ax, ay, az, aw], [bx, by, bz, bw]) => [aw * bx - ax * bw - ay * bz + az * by, aw * by - ay * bw - az * bx + ax * bz, aw * bz - az * bw - ax * by + ay * bx, aw * bw + ax * bx + ay * by + az * bz];
  for (const id of ids.filter(gripped)) {
    const clip = createClip(body, files[id]), poses = Array.from({ length: 24 }, (_, i) => clip.pose(i / 24).bones);
    for (const S of ['L', 'R']) for (const [from, bone, most] of [['hand', 'thA', 25], ['thA', 'thB', 22], ['thB', 'thC', 16]]) {
      const turns = poses.map(bones => own(bones[from + S].r, bones[bone + S].r));
      const range = Math.max(...turns.flatMap((a, i) => turns.slice(i).map(b => turned(a, b)))), step = Math.max(...turns.map((a, i) => turned(a, turns[(i + 1) % 24])));
      assert.ok(range < most, `${id}: ${bone + S} turns ${range.toFixed(0)} degrees over a rep`);
      assert.ok(step < 13, `${id}: ${bone + S} jumps ${step.toFixed(0)} degrees in 1/24 of a rep`);
    }
  }
});

test('a hand opens for a thicker handle and still touches it', () => {
  const skin = handSkin('L'), arm = body.arm.L, dir = rotate(arm.hand, [1, 0, 0]), bend = {};
  for (const radius of [BAR_RADIUS, 0.019, 0.025]) {
    const turns = closeHand(body, 'L', 'grip', 0, radius), bones = { handL: { r: [0, 0, 0, 1], p: body.rest.handL } };
    for (const digit of [...['i', 'm', 'r', 'l'].map(f => [1, 2, 3].map(n => f + n)), ['thA', 'thB', 'thC']]) digit.reduce((from, n) => { bones[n + 'L'] = { r: turns[n + 'L'], p: at(body, bones, from, body.rest[n + 'L']) }; return n + 'L'; }, 'handL');
    const { near } = hold(skin, bones, { at: seatOf(body, 'L', 'grip', radius), dir, radius });
    assert.ok(near.hand > -4 && near.hand < 3, `the palm is ${near.hand.toFixed(1)} mm off a ${radius * 2000} mm handle`);
    for (const f of ['i', 'm', 'r', 'l']) assert.ok(Math.min(near[f + 1], near[f + 2], near[f + 3]) > -4 && Math.max(near[f + 2], near[f + 3]) < 4, `${f} on a ${radius * 2000} mm handle: ${[1, 2, 3].map(n => near[f + n].toFixed(1))}`);
    // Added up joint by joint, because a closed finger turns through more than half a circle.
    const turned = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3])));
    bend[radius] = turned([0, 0, 0, 1], turns.m1L) + turned(turns.m1L, turns.m2L) + turned(turns.m2L, turns.m3L);
  }
  assert.ok(bend[BAR_RADIUS] > bend[0.019] && bend[0.019] > bend[0.025], `the fingers do not open: ${Object.values(bend)}`);
});

test('a hand on the floor lies flat, below the shoulder', () => {
  const clip = createClip(body, files['push-up']), [top, low] = [0, 0.5].map(clip.pose), height = handSkin('L').map(point => placed(point, low.bones)[1] * 1000);
  const least = Math.min(...height);
  assert.ok(height.length > 100 && least > -8 && least < 2, `the lowest skin of the hand is ${least.toFixed(0)} mm above the floor`);
  for (const S of ['L', 'R']) assert.ok(Math.abs(top.bones['hand' + S].p[2] - top.bones['hum' + S].p[2]) < 0.035, 'the wrist is not below the shoulder');
});

test('a body on the floor rests on it, and no part of it goes through', () => {
  const mesh = readFileSync(join(assets, 'figure.bin')), v = figure.views, bone = n => figure.bones.indexOf(n);
  const packed = new Uint16Array(mesh.buffer.slice(mesh.byteOffset + v.pos[0], mesh.byteOffset + v.pos[0] + v.pos[1] * 2)), at3 = i => [0, 1, 2].map(k => figure.lo[k] + packed[i * 3 + k] / 65535 * (figure.hi[k] - figure.lo[k]));
  // The back of the head as the engine knows it lies on the skin.
  const middle = Array.from({ length: figure.count }, (_, i) => at3(i)).filter(p => Math.abs(p[0]) < 0.04);
  for (const [y, z] of SKULL_BACK) { const skin = Math.min(...middle.filter(p => Math.abs(p[1] - y) < 0.006).map(p => p[2])); assert.ok(Math.abs(skin - z) < 0.004, `the skull at ${y} is at ${skin.toFixed(3)}`); }
  const names = { head: ['head'], back: ['thorax', 'neckA', 'scapL', 'scapR'], hips: ['pelvis'], feet: ['footL', 'footR', 'toeL', 'toeR'], arms: ['ulnaL', 'ulnaR', 'handL', 'handR'] };
  const group = new Map(Object.entries(names).flatMap(([g, list]) => list.map(n => [bone(n), g])));
  for (const id of ids.filter(i => ['lie', 'forearms', 'lean'].includes(files[i].root.mode))) {
    const clip = createClip(body, files[id]);
    for (const t of [0, 0.25, 0.5, 0.75]) {
      const { bones } = clip.pose(t), row = new Float32Array(body.names.length * STRIDE);
      body.names.forEach((n, b) => { row.set(bones[n].r, b * STRIDE); row.set(bones[n].p, b * STRIDE + 4); });
      const moves = boneMoves(row), low = {};
      for (let i = 0; i < figure.count; i += 2) {
        let y = 0, own = 0, most = 0; const p = at3(i);
        for (let j = 0; j < 4; j += 1) { const w = mesh[v.weight[0] + i * 4 + j], b = mesh[v.bone[0] + i * 4 + j], m = moves[b][1]; if (w) y += w / 255 * (m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3]); if (w > most) { most = w; own = b; } }
        const g = group.get(own) ?? 'rest'; low[g] = Math.min(low[g] ?? 9, y * 1000);
      }
      for (const [part, y] of Object.entries(low)) assert.ok(y > -22, `${id}: the ${part} go ${(-y).toFixed(0)} mm into the floor at ${t}`);
      const down = files[id].root.mode === 'lie' ? ['back', 'head', ...(files[id].root.legs ? [] : ['feet'])] : files[id].root.mode === 'lean' ? ['feet'] : ['feet', 'arms'];
      for (const part of down) assert.ok(low[part] < 6, `${id}: the ${part} float ${low[part].toFixed(0)} mm above the floor at ${t}`);
    }
  }
});

test('empty hands stay where they rest, clear of each other', () => {
  for (const id of ids.filter(i => files[i].hands.mode === 'placed')) {
    const clip = createClip(body, files[id]);
    for (let i = 0; i < 12; i += 1) {
      const { bones } = clip.pose(i / 12), tips = S => ['i2', 'm2', 'l2', 'i3', 'm3', 'r3', 'l3', 'thC'].map(n => bones[n + S].p);
      const apart = Math.min(...tips('L').flatMap(a => tips('R').map(b => Math.hypot(...sub(a, b)))));
      assert.ok(apart > 0.016, `${id}: the fingers of both hands are ${(apart * 1000).toFixed(0)} mm apart`);
    }
  }
  const push = createClip(body, files['wall-push-up']), palms = [0, 0.25, 0.5].map(t => at(body, push.pose(t).bones, 'handL', body.arm.L.palm));
  for (const p of palms) assert.ok(Math.hypot(...sub(p, palms[0])) < 0.001, 'the palm leaves its place on the wall');
  const drag = copy('glute-bridge'); drag.hands.left.at[2] = -0.2;
  assert.ok(audit(body, drag).findings.some(f => f.code === 'grip'), 'a palm that is dragged over the floor is found');
});

test('an alternating rep does on one side what it did on the other', () => {
  const clip = createClip(body, files['dead-bug']), single = createClip(body, { ...copy('dead-bug'), tempo: { ...files['dead-bug'].tempo, alternate: false } });
  assert.ok(Math.abs(clip.seconds - 2 * single.seconds) < 1e-9);
  // Nothing jumps where one side hands over to the other.
  for (const n of body.names) { const [p, q] = [0.499999, 0.5].map(t => clip.pose(t).bones[n].p); assert.ok(Math.hypot(...sub(p, q)) < 0.0005, `${n} jumps between the sides`); }
  for (const t of [0.1, 0.2, 0.35]) {
    const a = clip.pose(t).bones, b = clip.pose(t + 0.5).bones;
    for (const n of ['hand', 'ulna', 'tib', 'foot']) { const [x, y, z] = a[n + 'L'].p, m = b[n + 'R'].p; assert.ok(Math.hypot(x + m[0], y - m[1], z - m[2]) < 0.004, `${n} at ${t}`); }
  }
});

test('files for empty hands and the floor are checked like any other', () => {
  const refused = (id, change, word) => { const file = copy(id); change(file); const { ok, errors } = parseExercise(file); assert.ok(!ok && errors.some(e => e.includes(word)), `${id}: ${errors}`); };
  refused('goblet-squat', f => { f.load = { kind: 'dumbbells', share: 0.2 }; }, 'load.kind');
  refused('goblet-squat', f => { f.hands.left.on = 'moon'; }, 'hands.left.on');
  refused('goblet-squat', f => { f.hands.left.at = [0, 1]; }, 'hands.left.at');
  refused('one-arm-row', f => { delete f.hands.left; }, 'hands.left');
  refused('dead-bug', f => { delete f.root.legs.right; }, 'root.legs.right');
  refused('dead-bug', f => { f.tempo.alternate = 'yes'; }, 'tempo.alternate');
  refused('glute-bridge', f => { f.root.lift = 80; }, 'root.lift');
  refused('wall-push-up', f => { f.hands = { mode: 'sides' }; }, 'placed hands');
  refused('floor-press', f => { f.hands = { mode: 'sides' }; }, 'lying on the floor');
  refused('dumbbell-curl', f => { f.hands.grasp = 'tight'; }, 'hands.grasp');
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
  rack.hands.grip = 2.2; rack.elbows = [[0.35, -1, -0.42], [0.35, -1, -0.42]];
  Object.assign(rack.pose, { retract: 14, elevate: 0, wrist: 22 });
  assert.ok(audit(body, rack).findings.some(f => f.code === 'forearm'));
  const press = copy('overhead-press');
  press.hands.grip = 1.3; press.hands.from = { chest: [0.2, 0.02] }; press.elbows[0] = [-1, -1, 0.5];
  assert.ok(audit(body, press).findings.some(f => f.code === 'elbow-in'));
  // Hands so close that the forearms lean in and the wrists have to make up for it.
  const narrow = copy('pull-up'); narrow.hands.grip = 0.9;
  // A press past a head that stays where it is.
  const chin = copy('overhead-press'); chin.pose.neck = 0; chin.pose.chin = 0;
  assert.ok(audit(body, chin).findings.some(f => f.code === 'head'));
  const lifted = copy('bench-press'); lifted.pose.chin = 0;
  assert.ok(audit(body, lifted).findings.some(f => f.code === 'head-rest'));
  assert.ok(audit(body, narrow).findings.some(f => f.code === 'wrist-side'));
});

test('the audit catches a body that jolts, whatever the lift', () => {
  const codes = (file, clip) => audit(body, file, clip).findings.map(f => f.code);
  // An even swing scores 2 at any size and speed, and so does a slow one.
  for (const [size, seconds] of [[0.4, 1], [0.08, 4]]) { const path = Array.from({ length: 120 }, (_, i) => [0, size / 2 * Math.cos(i * Math.PI / 60), 0]); assert.ok(Math.abs(joltOf(path, seconds / 120).sharp - 2) < 0.1); }
  assert.equal(joltOf(Array.from({ length: 60 }, (_, i) => [0, i % 2 * 0.001, 0]), 1 / 30).sharp, 0, 'a body that stays where it is');
  // Hips that wait and then have to catch up, as they did when the bar slid off the kneecap: the whole body lags by up to 4 cm
  // and is back within a tenth of a second. Every bone moves alike, so no joint, contact or elbow check can see it.
  const ways = { deadlift: [0, 0, -0.04], 'back-squat': [0, 0, -0.04], 'pull-up': [0, -0.04, 0], 'romanian-deadlift': [0, 0, -0.04] };
  for (const [id, way] of Object.entries(ways)) {
    const clip = createClip(body, files[id]), hitch = t => {
      const s = (t * clip.seconds - files[id].tempo.start) / files[id].tempo.out, lag = s < 0.2 || s > 0.65 ? 0 : s < 0.6 ? (s - 0.2) / 0.4 : (0.65 - s) / 0.05, p = clip.pose(t);
      return { ...p, bones: Object.fromEntries(Object.entries(p.bones).map(([n, b]) => [n, { r: b.r, p: b.p.map((x, k) => x + lag * way[k]) }])) };
    };
    assert.ok(!codes(files[id]).includes('body-jolt') && codes(files[id], { ...clip, pose: hitch }).includes('body-jolt'), id);
  }
});

test('the audit catches a weight that goes into the body', () => {
  const codes = (file, clip) => audit(body, file, clip).findings.map(f => f.code);
  // Where the dumbbells used to pass, a centimetre inside the right thigh.
  const curl = copy('biceps-curl'); curl.hands.elevation = [10, 16];
  assert.ok(codes(curl).includes('skin'));
  // Where the bar used to hang, a centimetre inside the thighs.
  for (const id of ['deadlift', 'romanian-deadlift', 'bent-over-row']) {
    const clip = createClip(body, files[id]), pose = t => { const p = clip.pose(t), { bar } = p.props; return { ...p, props: { ...p.props, bar: [bar[0], bar[1], bar[2] - 0.01] } }; };
    assert.ok(!codes(files[id]).includes('skin') && codes(files[id], { ...clip, pose }).includes('skin'), id);
  }
  const bench = createClip(body, files['bench-press']), sunk = t => { const p = bench.pose(t), { bar } = p.props; return { ...p, props: { ...p.props, bar: [bar[0], bar[1] - 0.01, bar[2]] } }; };
  assert.ok(codes(files['bench-press'], { ...bench, pose: sunk }).includes('skin'), 'a bar pressed into the ribs');
});

test('the audit catches arms no lifter would have', () => {
  const codes = (file, clip) => audit(body, file, clip).findings.map(f => f.code);
  const flatWrist = copy('bench-press'); flatWrist.pose.wrist = [8, 14];
  assert.ok(codes(flatWrist).includes('press-wrist'));
  const rack = copy('back-squat'); rack.pose.wrist = 5;
  assert.ok(codes(rack).includes('rotation'), 'hands behind the shoulders on straight wrists');
  const wrung = copy('biceps-curl'); wrung.hands.pronation = [174, 2];
  assert.ok(codes(wrung).includes('twist'));
  const flick = copy('lateral-raise'); flick.tempo.out = 0.35;
  assert.ok(codes(flick).includes('elbow-jolt'));
  // The engine no longer lets a file ask for the next two, so the old way of placing the elbow, half way between the
  // file's two directions, is put back by hand. So is a body that hangs from nothing.
  const row = copy('bent-over-row'); row.hands.grip = 1.65; row.hands.to.chest = [-0.02, 0.004];
  const bench = copy('bench-press'); bench.hands.bow = 0; bench.hands.to.chest = [0.09, 0];
  for (const file of [bench, row]) {
    const clip = createClip(body, file), half = file.hands.grip * body.biacromial / 2;
    const pose = t => {
      const p = clip.pose(t), held = p.props.bar ?? p.props.fixedBar;
      for (const S of ['L', 'R']) {
        const k = S === 'L' ? 1 : -1, [x, y, z] = mix(file.elbows[0], file.elbows[1], p.depth);
        solveArm(body, p.bones, S, { at: [k * half, held[1], held[2]], bar: [1, 0, 0], wristExtension: p.angles[S].wrist, hold: holdOf(file) }, { retract: 10, pole: rotate(p.bones.thorax.r, [k * x, y, z]) });
        p.angles[S] = measure(body, p.bones, S);
      }
      return p;
    };
    assert.ok(!codes(file).includes('load-line') && codes(file, { ...clip, pose }).includes('load-line'), file.id);
  }
  // On the floor the elbow stays a little behind the wrist: neither straight above it with the arms wide, nor far back.
  const floor = files['push-up'], plank = createClip(body, floor);
  for (const [x, y, z] of [[1, -0.2, 0], [0.6, -1, -0.3]]) {
    const pose = t => {
      const p = plank.pose(t);
      for (const S of ['L', 'R']) {
        const k = S === 'L' ? 1 : -1;
        solveArm(body, p.bones, S, { at: at(body, p.bones, 'hand' + S, body.arm[S].palm), bar: [1, 0, k * 0.08], wristExtension: 0, hold: 'palm', flat: [-k * 0.08, 0.14, -0.99] }, { retract: 0, pole: rotate(p.bones.thorax.r, [k * x, y, z]) });
        p.angles[S] = measure(body, p.bones, S);
      }
      return p;
    };
    assert.ok(!codes(floor).includes('load-line') && codes(floor, { ...plank, pose }).includes('load-line'), `push-up, elbows ${[x, y, z]}`);
  }
  const hung = createClip(body, files['pull-up']);
  const adrift = t => { const p = hung.pose(t); return { ...p, com: [p.com[0], p.com[1], p.com[2] - 0.1] }; };
  assert.ok(codes(files['pull-up'], { ...hung, pose: adrift }).includes('hang'));
});

test('a trailing elbow stays behind the bar by the distance the file asks for', () => {
  const file = copy('bent-over-row');
  const behind = trail => { file.hands.trail = trail; const p = createClip(body, file).pose((file.tempo.start + file.tempo.out) / createClip(body, file).seconds); return p.props.bar[2] - p.bones.ulnaL.p[2]; };
  const [none, some] = [behind(0), behind(0.05)];
  assert.ok(Math.abs(none) < 0.012 && Math.abs(some - none - 0.05) < 0.012, `${none} ${some}`);
});

test('a free hand bends back at the wrist by what the file asks for', () => {
  const file = copy('biceps-curl'), pose = wrist => { file.pose.wrist = wrist; return createClip(body, file).pose(0.3); };
  const [straight, bent] = [pose(0), pose(20)];
  for (const S of ['L', 'R']) {
    assert.ok(straight.angles[S].wrist < 3 && Math.abs(bent.angles[S].wrist - 20) < 3, `${straight.angles[S].wrist} ${bent.angles[S].wrist}`);
    // Bent back means away from the palm, so the knuckles leave the side the fingers close toward.
    const along = p => [0, 1, 2].map(k => p.bones['m1' + S].p[k] - p.bones['hand' + S].p[k]), palm = [0, 1, 2].map(k => straight.bones['m2' + S].p[k] - straight.bones['m1' + S].p[k]);
    const toPalm = p => along(p).reduce((n, x, k) => n + x * palm[k], 0);
    assert.ok(toPalm(bent) < toPalm(straight), 'the hand bends back, not in');
  }
});

test('bad files are refused with a reason, and never throw', () => {
  const bad = [
    ['version', e => { e.version = 1; }],
    ['tempo', e => { delete e.tempo; }],
    ['tempo', e => { e.tempo.out = 0; }],
    ['stick', e => { e.tempo.stick = [0.5]; }],
    ['stick', e => { e.tempo.stick = [0.5, 2]; }],
    ['knee', e => { e.pose.knee = [0, 400]; }],
    ['knee', e => { e.pose.knee = NaN; }],
    ['depths', e => { e.pose.knee = [[0, 1], [0, 2]]; }],
    ['channel', e => { e.pose.wing = 3; }],
    ['muscle', e => { e.muscles.primary = ['wings']; }],
    ['plank', e => { e.root = { mode: 'plank' }; }],
    ['trail', e => { e.hands.trail = [0, 1]; }],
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
