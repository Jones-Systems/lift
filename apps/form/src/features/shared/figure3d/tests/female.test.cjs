const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { part } = require('./load-engine.cjs');
const { boneMoves, skinTests, view } = require('./skin.cjs');

const assets = join(__dirname, '../../../../../assets/figure');
const bytes = path => Uint8Array.from(readFileSync(join(assets, path))).buffer;
const json = path => JSON.parse(readFileSync(join(assets, path), 'utf8'));
const header = json('female/anatomy.json'), figure = json('female/figure.json');
const { readFigure, expandFigure } = view('asset');
const shared = bytes('figure.bin'), packed = bytes('female/figure.bin');
const fig = readFigure(figure, packed, shared);

test('the companion fits the shared skeleton and muscle map and always loads dressed', () => {
  const other = json('anatomy.json'), base = json('figure.json');
  assert.deepEqual(header.joints.map(j => [j.n, j.p]), other.joints.map(j => [j.n, j.p]));
  assert.deepEqual(Object.keys(header.landmarks).sort(), Object.keys(other.landmarks).sort());
  assert.deepEqual(header.bind, fig.bind);
  assert.deepEqual(figure.labels, base.labels);
  assert.deepEqual(figure.views, base.views);
  assert.deepEqual(figure.shared.replace, ['pos', 'height']);
  assert.equal(fig.sportsTop, true);
  assert.throws(() => readFigure({ ...figure, sportsTop: false }, packed, shared), /Missing sports top/);
  assert.throws(() => readFigure(figure, packed, packed), /shared figure/);
  const wrong = packed.slice(); new Uint8Array(wrong)[0] ^= 1;
  assert.throws(() => readFigure(figure, wrong, shared), /contents differ/);
});

skinTests(header, figure, Buffer.from(expandFigure(figure, packed, shared)));

const { headGap, skinGap } = part('audit');
const { createBody, BAR_RADIUS } = part('body');
const { fitExercise } = part('fit/fit');
const { buildOf } = part('fit/person');
const { factorsOf, shapeBody } = part('fit/shape');
const { compileTrack, sampleTrack, STRIDE } = part('track');
const { buildSurface, swell, swellAt, topEdge } = view('surface');
const files = part('exercises/index').EXERCISE_FILES, was = createBody(header);
const sculpt = { definition: 1, mass: 0 };

test('the fitted audit scales the head and trunk from the same resting measurements', () => {
  for (const heightCm of [150, 180]) {
    const { body } = shapeBody(header, factorsOf(buildOf({ heightCm, group: 'women' }), 'women'));
    const bones = Object.fromEntries(body.names.map(n => [n, { p: body.rest[n], r: [0, 0, 0, 1] }]));
    const { skin, size } = body.grown;
    for (const [up, ahead] of header.collision.headOutline) {
      assert.ok(Math.abs(headGap(body, bones, [0, ...skin(up, ahead)]) + BAR_RADIUS) < 1e-9);
    }
    for (const [up, wide] of header.collision.trunkWidth) {
      const y = skin(up, 0)[0];
      if (y > body.rest.pelvis[1]) {
        const point = [wide * size * 0.8, y, body.front(y) * 0.6];
        assert.ok(Math.abs(skinGap(body, bones, point).trunk) < 1e-9);
      }
    }
  }
});

test('every build covers the chest and has no relief beneath the top', () => {
  // The shader cuts the top in rest coordinates, before the pose or the person's stretch. Its margin holds in every lift.
  for (const { shape } of [...view('looks').BUILDS, { shape: sculpt }]) {
    const { pos, extra } = buildSurface(fig, fig.joints, shape);
    let chest = 0;
    for (let i = 0; i < fig.count; i += 1) {
      const x = fig.base[3 * i], y = fig.base[3 * i + 1], z = fig.base[3 * i + 2];
      if (Math.abs(x) < 0.15 && y > 1.14 && y < 1.29 && z > 0.063 && extra[4 * i + 2] < 0.3) {
        chest += 1;
        assert.ok(topEdge(...pos.subarray(i * 3, i * 3 + 3)) > 0.005, `chest point ${i} at the edge of the top`);
        assert.equal(fig.height[i], 0);
      }
    }
    assert.ok(chest > 300);
  }
});

// Test the drawn surface independently of the collision tables. A bar runs across the body, so only height and depth matter.
test('the bar clears the head and touches the top on the bench, and the push-up clears the floor', () => {
  const { pos } = buildSurface(fig, fig.joints, sculpt), points = [];
  for (let i = 0; i < fig.count; i += 1) {
    const bone = fig.joints[fig.bones[i * 4]], head = /^(head|neck)/.test(bone);
    const [x, y, z] = pos.subarray(i * 3, i * 3 + 3);
    if (head || (/^(thorax|clav|L\d|pelvis)/.test(bone) && z > 0.01)) points.push({ i, head, x, y, z, g: swellAt(x, y, z) });
  }
  for (const heightCm of [0, 150, 163, 180]) {
    const { body, stretch } = heightCm ? shapeBody(header, factorsOf(buildOf({ heightCm, group: 'women' }), 'women')) : { body: was };
    for (const [id, file] of Object.entries(files)) {
      if (file.load.kind !== 'barbell' && file.hands.mode !== 'fixedBar' && id !== 'push-up') continue;
      const exercise = heightCm ? fitExercise(file, was, body).exercise : file;
      const track = compileTrack(body, exercise), row = new Float32Array(track.row), bar = track.bones * STRIDE + (track.hasFixedBar ? 15 : 0);
      let headGap = Infinity, frontGap = Infinity;
      for (let step = 0; step < 24; step += 1) {
        sampleTrack(track, step / 24, row);
        const moves = boneMoves(figure, row, stretch);
        const push = ['L', 'R'].map(s => swell(row, fig.bind, fig.joints, s, body.grown.size));
        for (const { i, head, x, y, z, g } of points) {
          const up = push[x > 0 ? 0 : 1];
          let h = g * up[1], d = g * up[2];
          for (let j = i * 4; j < i * 4 + 4; j += 1) {
            const w = fig.weights[j] / 255;
            if (!w) continue;
            const [, a, b] = moves[fig.bones[j]];
            h += w * (a[0] * x + a[1] * y + a[2] * z + a[3]);
            d += w * (b[0] * x + b[1] * y + b[2] * z + b[3]);
          }
          const gap = id === 'push-up' ? h : Math.hypot(h - row[bar + 1], d - row[bar + 2]) - BAR_RADIUS;
          if (head) headGap = Math.min(headGap, gap);
          else frontGap = Math.min(frontGap, gap);
        }
      }
      const where = `${id} at ${heightCm || 'rest size'}: head ${headGap * 1000} mm, front ${frontGap * 1000} mm`;
      assert.ok(headGap >= 0 && frontGap >= 0, where);
      if (id === 'bench-press' || id === 'bent-over-row') assert.ok(frontGap < 0.003, where);
    }
  }
});
