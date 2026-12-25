// node --test design/form-figure-engine/view/timing.test.mjs : do the muscle timings say what the studies found, and only that?
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { EXERCISES } from '../match/lib.mjs';

// The viewer is written for a bundler too, so its imports have no file endings either.
registerHooks({ resolve: (name, context, next) => next(/^\.\.?\//.test(name) && context.parentURL?.endsWith('/view/timing.ts') ? `${name}.ts` : name, context) });
const { phaseAt } = await import('../../../apps/form/src/features/shared/figure3d/track.ts');
const { levelsOf, momentOf, readAt, STEPS, TIMINGS } = await import('./timing.ts');

/** The page opens at half speed. */
const SPEED = 0.5;
const LIFTS = Object.keys(TIMINGS), seconds = ({ tempo: t }) => t.start + t.out + t.end + t.back;
const all = Object.fromEntries(LIFTS.map((id) => [id, levelsOf(EXERCISES[id], TIMINGS[id])]));
/** How active a muscle is when the load passes a height, and whether it is shown as near its peak. */
const at = (id, muscle, half, height) => { const l = all[id], k = l.muscles.indexOf(muscle), t = momentOf(EXERCISES[id], half, height); return { level: readAt(l.level[k], t), near: !!l.near[k][Math.round(t * STEPS) % STEPS] }; };
/** Average level in the low, middle and high third of the load's travel. */
const thirds = (id, muscle, half) => [0, 1, 2].map((n) => { let s = 0; for (let i = 0; i < 10; i += 1) s += at(id, muscle, half, (n + (i + 0.5) / 10) / 3).level; return s / 10; });

/** Muscles that no study covers. They are drawn as unknown, and adding a curve for one must be a decision. */
const UNKNOWN = { 'pull-up': ['rhomboids'], 'reverse-lunge': ['adductors'] };

test('every curve belongs to a main or helping muscle, stays between 0 and 1, and says where it comes from', () => {
  for (const id of LIFTS) {
    const { muscles } = EXERCISES[id], shown = [...muscles.primary, ...muscles.secondary], t = TIMINGS[id];
    assert.deepEqual([...Object.keys(t.lift), ...UNKNOWN[id] ?? []].sort(), [...shown].sort(), id);
    assert.deepEqual(Object.keys(t.basis).sort(), Object.keys(t.lift).sort(), `${id} says what each curve rests on`); assert.ok(Object.values(t.basis).every((b) => ['measured', 'calculated', 'estimated'].includes(b)) && t.from, id);
    assert.ok(Object.keys(t.lower).every((m) => m in t.lift), id);
    for (const half of ['lift', 'lower']) for (const [m, curve] of Object.entries(t[half])) {
      assert.ok(shown.includes(m), `${id} ${m}`);
      curve.forEach(([h, v], i) => assert.ok(h >= 0 && h <= 1 && v > 0 && v <= 1 && (!i || h > curve[i - 1][0]), `${id} ${half} ${m} at ${h}`));
    }
    assert.ok(t.sources.length && t.sources.every((s) => s.url.startsWith('https://')), id);
  }
});

test('each muscle reaches its own full level, and one that no study covers stays in the middle and is never named', () => {
  for (const id of LIFTS) all[id].muscles.forEach((m, k) => {
    if (UNKNOWN[id]?.includes(m)) { assert.ok(all[id].level[k].every((v) => Math.abs(v - 0.5) < 1e-6) && !all[id].near[k].some(Boolean) && !all[id].known[k].some(Boolean), `${id} ${m}`); return; }
    const top = Math.max(...[TIMINGS[id].lift[m], TIMINGS[id].lower[m] ?? []].flat().map((p) => p[1]));
    assert.equal(top, 1, `${id} ${m}`); assert.ok(Math.min(...all[id].level[k]) > 0.05, `${id} ${m}`);
  });
});

test('nothing flickers: strengths move smoothly, also where the rep starts again, and a highlight stays long enough to see', () => {
  for (const id of LIFTS) {
    const l = all[id], T = seconds(EXERCISES[id]), frame = 1 / 60 / T;
    l.muscles.forEach((m, k) => {
      for (let i = 0; i < 600; i += 1) {
        assert.ok(Math.abs(readAt(l.level[k], i / 600 + frame) - readAt(l.level[k], i / 600)) < 0.03, `${id} ${m} level at ${i / 600}`);
      }
      const starts = l.near[k].reduce((n, x, i) => n + (x && !l.near[k][(i + STEPS - 1) % STEPS] ? 1 : 0), 0), on = l.near[k].reduce((n, x) => n + x, 0) / STEPS * T;
      assert.ok(starts <= 1, `${id} ${m} lights up ${starts} times`); if (starts) assert.ok(on / SPEED >= 0.6, `${id} ${m} for ${on.toFixed(2)} s`);
    });
    for (let i = 0; i < STEPS; i += 1) assert.ok(l.near.reduce((n, r) => n + r[i], 0) <= 4, `${id} shows too many at once`);
  }
});

test('a muscle is only named at its peak while it is there, and a pause never starts one', () => {
  for (const id of LIFTS) all[id].muscles.forEach((m, k) => { for (let i = 0; i < STEPS; i += 1) if (all[id].near[k][i]) {
    assert.ok(all[id].level[k][i] >= 0.84, `${id} ${m} named at ${all[id].level[k][i].toFixed(2)}`);
    if (!all[id].near[k][(i + STEPS - 1) % STEPS]) assert.ok(['lift', 'lower'].includes(phaseAt(EXERCISES[id], i / STEPS).phase), `${id} ${m} starts in a pause`);
  } });
  // The bar is on the floor at the start of a deadlift, so nothing is at its peak yet, though the quads are about to be.
  for (const row of all.deadlift.near) assert.ok(!row[0] && !row[Math.floor(EXERCISES.deadlift.tempo.start / seconds(EXERCISES.deadlift) * STEPS) - 6]);
});

test('bench press: chest and front shoulder off the chest, triceps through the middle, and no triceps peak at the top', () => {
  assert.ok(at('bench-press', 'pecs', 'lift', 0.05).near && at('bench-press', 'deltFront', 'lift', 0.05).near);
  const low = at('bench-press', 'triceps', 'lift', 0.03); assert.ok(!low.near && low.level > 0.4, 'triceps already work at the bottom');
  // Both traces hold the chest and the triceps well past the middle. A table that jumps from half way to the top hides that.
  assert.ok(at('bench-press', 'triceps', 'lift', 0.4).near && at('bench-press', 'pecs', 'lift', 0.7).level > 0.9 && at('bench-press', 'triceps', 'lift', 0.7).level > 0.9);
  assert.ok(at('bench-press', 'deltFront', 'lift', 0.7).level < 0.7, 'the front shoulder eases first');
  for (const m of all['bench-press'].muscles) assert.ok(!at('bench-press', m, 'lift', 0.97).near, m);
  assert.ok(at('bench-press', 'triceps', 'lift', 0.9).level > at('bench-press', 'pecs', 'lift', 0.9).level, 'triceps stay closer to their peak than the chest does');
});

test('deadlift: quads off the floor, glutes as the bar passes the knees, no glute peak at the top, and hamstrings and back that hold to the top', () => {
  assert.ok(at('deadlift', 'quads', 'lift', 0.08).near && !at('deadlift', 'quads', 'lift', 0.5).near);
  assert.ok(at('deadlift', 'gluteMax', 'lift', 0.425).near && at('deadlift', 'gluteMax', 'lift', 0.97).level < 0.45);
  assert.ok(at('deadlift', 'quads', 'lift', 0.9).level > 0.4, 'quads do not switch off above the knees');
  // No study separates a moment for either once the bar is moving, so neither may be shown with a peak of its own.
  const l = all.deadlift; assert.deepEqual(l.steady, { lift: ['hams', 'erectors'], lower: [] });
  for (const m of l.steady.lift) { const k = l.muscles.indexOf(m); assert.ok(l.near[k].every((x) => !x), m); for (const h of [0.3, 0.5, 0.9]) assert.ok(at('deadlift', m, 'lift', h).level > 0.85, `${m} at ${h}`); }
  assert.ok(at('deadlift', 'erectors', 'lift', 0.05).level > 0.9 && at('deadlift', 'hams', 'lift', 0.05).level < 0.8, 'the back is busy from the floor, the hamstrings build');
});

test('lowering is its own pattern, not the lift played backwards', () => {
  // Three exceptions, all from the studies: climbers' lower traps stay on while lowering, and in a lunge the side glutes and hamstrings do about as much either way.
  const EVEN = ['pull-up trapLower', 'reverse-lunge gluteMed', 'reverse-lunge hams'];
  for (const id of LIFTS) for (const m of Object.keys(TIMINGS[id].lower)) if (!EVEN.includes(`${id} ${m}`)) assert.ok(at(id, m, 'lift', 0.5).level - at(id, m, 'lower', 0.5).level > 0.08, `${id} ${m}`);
});

test('push-up: everything is busiest in the lower half or just above it, and eases near the top', () => {
  for (const m of all['push-up'].muscles) { assert.ok(at('push-up', m, 'lift', 0.35).near, m); assert.ok(at('push-up', m, 'lift', 0.97).level < 0.65, m); }
  assert.ok(at('push-up', 'deltFront', 'lift', 0.05).near && !at('push-up', 'pecs', 'lift', 0.05).near, 'the front shoulder is there first');
  assert.ok(at('push-up', 'serratus', 'lift', 0.95).level < 0.6, 'the serratus has no peak at the top of an ordinary push-up');
});
test('overhead press: shoulders to past half way, triceps through the top half, traps all the way', () => {
  for (const m of ['deltFront', 'deltSide']) assert.ok(at('overhead-press', m, 'lift', 0.05).near && at('overhead-press', m, 'lift', 0.5).near && at('overhead-press', m, 'lift', 0.95).level < 0.5, m);
  assert.ok(!at('overhead-press', 'triceps', 'lift', 0.2).near && at('overhead-press', 'triceps', 'lift', 0.8).near);
  assert.deepEqual(all['overhead-press'].steady, { lift: ['trapUpper', 'trapLower'], lower: [] });
});
test('pull-up: lower traps, then biceps, then lats that stay busy to the bar', () => {
  assert.ok(at('pull-up', 'trapLower', 'lift', 0.08).near && at('pull-up', 'biceps', 'lift', 0.38).near && at('pull-up', 'biceps', 'lift', 0.7).near, 'the biceps are held until both studies have them easing');
  assert.deepEqual(all['pull-up'].steady, { lift: ['lats'], lower: [] }); assert.ok(at('pull-up', 'lats', 'lift', 0.05).level < 0.5, 'lats build from the hang');
  assert.ok(at('pull-up', 'biceps', 'lift', 0.97).level < 0.4, 'the biceps ease near the bar');
});
test('reverse lunge: the bottom is hardest, and only the front leg is meant', () => {
  assert.equal(TIMINGS['reverse-lunge'].side, 'L'); assert.ok(EXERCISES['reverse-lunge'].feet.rear, 'the engine steps back with the right foot');
  for (const m of ['quads', 'gluteMax', 'hams']) for (const half of ['lift', 'lower']) assert.ok(at('reverse-lunge', m, half, 0.03).near && at('reverse-lunge', m, half, 0.6).level < 0.6, `${m} ${half}`);
  assert.deepEqual(all['reverse-lunge'].steady, { lift: ['gluteMed'], lower: ['gluteMed'] });
});

// These studies were not used to make the curves. Only the direction of change is compared: they used other loads and other people.
test('other bench press studies agree on the shape', () => {
  // Solstad and others 2020, last rep of a six-rep maximum, thirds of the bar's travel: https://pmc.ncbi.nlm.nih.gov/articles/PMC7675616/
  const chest = thirds('bench-press', 'pecs', 'lift'), arms = thirds('bench-press', 'triceps', 'lift'), front = thirds('bench-press', 'deltFront', 'lift');
  assert.ok(chest[1] > chest[2] && arms[1] > arms[0] && arms[1] > arms[2] && front[0] > front[2]);
  for (const m of ['pecs', 'deltFront']) { const [low, mid, high] = thirds('bench-press', m, 'lower'); assert.ok(low > mid && mid > high, `${m} builds up as the bar comes down`); }
  // Larsen and others 2021, one-rep maximum: triceps higher in the sticking region than just off the chest. https://doi.org/10.3389/fspor.2020.637066
  assert.ok(at('bench-press', 'triceps', 'lift', 0.3).level > at('bench-press', 'triceps', 'lift', 0.05).level);
});
test('other deadlift studies agree on the shape', () => {
  // Escamilla and others 2002, twelve-rep maximum, thirds by knee angle. Used for the hamstrings only, so it can check the quads.
  const front = thirds('deadlift', 'quads', 'lift'); assert.ok(front[0] > front[1] && front[0] > front[2], 'quads fall');
  // Hanen and others 2025: the hamstrings' highest moment below the knees is as high as the one above them (78.0 and 77.6). Used for glutes and inner thigh only.
  const peak = (from, to) => Math.max(...Array.from({ length: 20 }, (_, i) => at('deadlift', 'hams', 'lift', from + (to - from) * i / 19).level));
  assert.ok(Math.abs(peak(0, 0.42) - peak(0.43, 1)) < 0.05, 'hamstrings as busy below the knees as above');
  // Bezerra and others 2013, 70% of maximum: outer quad is highest near the floor both ways. https://www.asep.org/asep/asep/JEPonlineJUNE2013_Miranda.pdf
  const down = thirds('deadlift', 'quads', 'lower'); assert.ok(down[0] > down[1] && down[0] > down[2]);
});
/** Height on the way up where a muscle is highest. */
const top = (id, m) => { let best = 0, h = 0; for (let i = 0; i <= 100; i += 1) { const v = at(id, m, 'lift', i / 100).level; if (v > best) { best = v; h = i / 100; } } return h; };
test('other studies of the push-up, pull-up and lunge agree on the order', () => {
  // van den Tillaar 2019, 20 men, push-ups and bench press: the front shoulder peaks before the chest. https://pmc.ncbi.nlm.nih.gov/articles/PMC6728153/
  assert.ok(top('push-up', 'deltFront') < top('push-up', 'pecs'));
  // Chou and others 2011, 14 men: elbow effort in a push-up is 20 Nm at the bottom and under 1 Nm at the top.
  assert.ok(at('push-up', 'triceps', 'lift', 0).level > at('push-up', 'triceps', 'lift', 1).level);
  // Youdas and others 2010, 25 people on a bar: lower traps early, biceps and lats later. Used to place where the biceps ease, so it checks the traps and lats. https://doi.org/10.1519/JSC.0b013e3181f1598c
  assert.ok(top('pull-up', 'trapLower') < top('pull-up', 'biceps') && top('pull-up', 'trapLower') < top('pull-up', 'lats'));
  // Hoogenboom and others 2024, 20 people, reverse lunge: most trials peak on the way up. https://doi.org/10.3390/app142411480
  for (const m of ['quads', 'gluteMax', 'hams']) { const mean = (half) => thirds('reverse-lunge', m, half).reduce((a, b) => a + b); assert.ok(mean('lift') > mean('lower'), m); }
});
