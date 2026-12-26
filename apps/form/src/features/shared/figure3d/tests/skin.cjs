// Run the same checks and tolerances on every sculpt, with the packed views expanded first.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { join } = require('node:path');
const { load, part, root } = require('./load-engine.cjs');

const { audit, THIGH } = part('audit');
const { BAR_RADIUS, createBody } = part('body');
const { parseExercise, read } = part('exercise');
const { inv, mul, rotate, sub, turn, twist, unit } = part('math');
const { createClip, holdOf, LEG_OUTLINE } = part('motion');
const { at, closeHand, seatOf, solveHelpers } = part('solve');
const { compileTrack, sampleTrack, STRIDE } = part('track');
const files = part('exercises/index').EXERCISE_FILES;
const ids = Object.keys(files);
const view = name => load(join(root, '../../../../../../design/form-figure-engine/view', `${name}.ts`));

// How each bone carries the skin from the sculpted pose to this one, as three rows of a matrix.
const boneMoves = (figure, row, stretch) => figure.bind.map((bind, n) => {
  const now = [...row.subarray(n * STRIDE, n * STRIDE + 7)], r = mul(now.slice(0, 4), inv(bind.slice(3, 7)));
  const m = stretch?.[n] ?? [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const [x, y, z] = [0, 1, 2].map(k => rotate(r, [m[k], m[k + 3], m[k + 6]]));
  return [0, 1, 2].map(k => [x[k], y[k], z[k], now[k + 4] - (x[k] * bind[0] + y[k] * bind[1] + z[k] * bind[2])]);
});

function skinTests(header, figure, mesh) {
  const body = createBody(header);
  const HEAD_OUTLINE = body.collision?.headOutline ?? part('audit').HEAD_OUTLINE;
  const TRUNK_WIDTH = body.collision?.trunkWidth ?? part('audit').TRUNK_WIDTH;

  test('the mesh and its index belong together', () => {
    assert.equal(mesh.length, figure.bytes);
    let a = 1, b = 0;
    for (const byte of mesh) { a = (a + byte) % 65521; b = (b + a) % 65521; }
    assert.equal(((b << 16) | a) >>> 0, figure.adler);
    assert.deepEqual(figure.bones, body.names, 'the figure is bound to this skeleton');
    for (const file of [header, figure]) assert.match(file.attribution, /BodyParts3D.*CC Attribution 4\.0/);
  });

  test('every main and helping muscle has a place on both sides of the body', () => {
    const [at, count] = figure.views.label;
    const points = new Array(figure.labels.length).fill(0);
    for (const label of mesh.subarray(at, at + count)) points[label] += 1;
    for (const id of ids) for (const muscle of [...files[id].muscles.primary, ...files[id].muscles.secondary]) for (const side of ['L', 'R']) {
      const area = figure.labels.reduce((n, l, i) => n + (l.side === side && (l.group === muscle || l.over === muscle) ? points[i] : 0), 0);
      assert.ok(area >= 40, `${id}: ${muscle} ${side} covers ${area} points`);
    }
  });

  test('elbows and knees bend at the joint, not along the limb', () => {
    const v = figure.views, bone = n => figure.bones.indexOf(n);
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

  test('the skin is not folded over itself anywhere on the trunk and limbs', () => {
    const v = figure.views, read = (view, Type) => new Type(mesh.buffer.slice(mesh.byteOffset + view[0], mesh.byteOffset + view[0] + view[1] * Type.BYTES_PER_ELEMENT));
    const packed = read(v.pos, Uint16Array), faces = read(v.idx, v.idx[2] === 'u2' ? Uint16Array : Uint32Array), point = i => [0, 1, 2].map(k => figure.lo[k] + packed[i * 3 + k] / 65535 * (figure.hi[k] - figure.lo[k]));
    // Lips, eyelids, fingers and toes have real folds as sharp as these.
    const plain = figure.bones.map(n => !/^(head|hand|foot|toe|th[ABC]|[imrl]\d)/.test(n)), calm = i => [0, 1, 2, 3].every(k => !mesh[v.weight[0] + i * 4 + k] || plain[mesh[v.bone[0] + i * 4 + k]]);
    const flat = [], edges = new Map();
    for (let t = 0; t < faces.length; t += 3) {
      const [a, b, c] = [...faces.subarray(t, t + 3)]; if (![a, b, c].every(calm)) continue;
      const [p, q, r] = [a, b, c].map(point), x = sub(q, p), y = sub(r, p); flat.push(unit([x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]]));
      for (const [i, j] of [[a, b], [b, c], [c, a]]) { const key = Math.min(i, j) * figure.count + Math.max(i, j); edges.set(key, [...(edges.get(key) ?? []), flat.length - 1]); }
    }
    // A flipped triangle hardly shows at rest. Once the joint under it bends, the fold opens into teeth, as it did at the elbows.
    const folds = [...edges.values()].filter(e => e.length === 2 && flat[e[0]].reduce((n, x, k) => n + x * flat[e[1]][k], 0) < Math.cos(110 * Math.PI / 180));
    assert.ok(flat.length > 50000, `${flat.length} triangles looked at`);
    assert.equal(folds.length, 0, `${folds.length} edges fold back on themselves`);
  });

  // A drawn muscle that is stretched to three times its length no longer looks like itself: that is where cracks, steps and
  // smears begin. The hollow of the armpit is folded shut at rest and has to open, so there only a patch of about 4 by 4 cm
  // on each side, one edge in thirty, may pass four times.
  const OPEN_STRETCH = 3, HOLLOW = { at: [0.175, 1.22, -0.01], radius: 0.11, stretch: 4, share: 0.03 };
  test('the skin of the neck, shoulders and back never tears or folds over a whole rep', () => {
    const v = figure.views, read = (view, Type) => new Type(mesh.buffer.slice(mesh.byteOffset + view[0], mesh.byteOffset + view[0] + view[1] * Type.BYTES_PER_ELEMENT));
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
        const moves = boneMoves(figure, row);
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

  const drawn = () => view('asset').readFigure(figure, mesh.buffer.slice(mesh.byteOffset, mesh.byteOffset + mesh.length));

  test('no build folds the skin over where muscles grow', () => {
    const { buildSurface, normals } = view('surface'), fig = drawn(), f = fig.indices, out = normals(fig.base, f);
    for (const { id, shape } of view('looks').BUILDS) {
      const { pos } = buildSurface(fig, figure.bones, shape), place = i => pos.subarray(i * 3, i * 3 + 3); let turned = 0;
      for (let i = 0; i < f.length; i += 3) {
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
    const moves = boneMoves(figure, row);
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
      for (let step = 0; step < 24; step += 1) { sampleTrack(track, step / 24, row); turns(boneMoves(figure, row)).forEach((line, l) => line.forEach((x, n) => { if (x - rest[l][n] > worst.x) worst = { x: x - rest[l][n], step, S: lines[l].S, cm: FROM * 100 + n + 2 }; })); }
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
    const v = figure.views, carried = ['neckA', 'neckB', 'head'].map(n => figure.bones.indexOf(n)), skin = [];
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
    const v = figure.views, pos = new Uint16Array(mesh.buffer.slice(mesh.byteOffset + v.pos[0], mesh.byteOffset + v.pos[0] + v.pos[1] * 2));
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

  // The skin of one hand: which bone each point follows most, where it goes when the figure takes a pose, and its triangles.
  const HAND = { L: /^(hand|[imrl][123]|th[ABC])L$/, R: /^(hand|[imrl][123]|th[ABC])R$/ };
  const ARM = { L: /^(ulna|rad|elbH|hand|[imrl][123]|th[ABC])L$/, R: /^(ulna|rad|elbH|hand|[imrl][123]|th[ABC])R$/ };
  function handSkin(S, bones = HAND) {
    const v = figure.views, points = [], at = new Map();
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
    for (const id of ids.filter(i => holdOf(files[i]) !== 'palm')) {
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
    for (const id of ids.filter(i => holdOf(files[i]) !== 'palm')) {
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
}

module.exports = { boneMoves, skinTests, view };
