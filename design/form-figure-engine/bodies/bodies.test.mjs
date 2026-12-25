// node --test design/form-figure-engine/bodies/bodies.test.mjs : does one squat rule keep every body balanced, for the whole rep?
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

// The code is TypeScript written for a bundler: its imports have no file endings and it imports JSON directly.
const root = new URL('../../../', import.meta.url), engine = 'apps/form/src/features/shared/figure3d/', ours = (url) => !!url && [engine, 'design/form-figure-engine/'].some((d) => url.startsWith(new URL(d, root).href));
registerHooks({
  resolve(name, context, next) {
    if (!/^\.\.?\//.test(name) || !ours(context.parentURL) || /\.\w+$/.test(name)) return next(name, context);
    const file = new URL(`${name}.ts`, context.parentURL); return next(existsSync(file) ? file.href : new URL(`${name}/index.ts`, context.parentURL).href, context);
  },
  load(url, context, next) {
    if (ours(url) && url.endsWith('.json')) return { format: 'module', shortCircuit: true, source: `export default ${readFileSync(fileURLToPath(url), 'utf8')}` };
    return next(url, ours(url) && url.endsWith('.ts') ? { ...context, format: 'module-typescript' } : context);
  },
});
const load = (p) => import(new URL(`${p}.ts`, root).href), proof = 'design/form-figure-engine/bodies/';
const [{ createBody }, { parseExercise }, { createClip }, { EXERCISE_FILES }] = await Promise.all(['body', 'exercise', 'motion', 'exercises/index'].map((n) => load(engine + n)));
const [{ FOOT, PEOPLE, shapeBody }, { averageSquat, fitSquat, LEAN_LIMIT, lowest, readPose, SHARED, STIFF_ANKLE, USUAL_ANKLE }, { checkRep }] = await Promise.all(['shape', 'squat', 'check'].map((n) => load(proof + n)));

const header = JSON.parse(readFileSync(new URL('apps/form/assets/figure/anatomy.json', root), 'utf8')), tuned = createBody(header), committed = parseExercise(EXERCISE_FILES['back-squat']).exercise;
const shape = (change) => shapeBody(header, { foot: FOOT, ...change }), average = shape({}).body, file = averageSquat(average, tuned, committed);
const fit = (change, ankleShare = SHARED, ankleLimit = USUAL_ANKLE) => { const shaped = shape(change), { exercise, gave } = fitSquat(shaped.body, average, file, { ankleShare, ankleLimit }); return { shaped, exercise, gave, low: lowest(shaped.body, exercise), check: checkRep(shaped, exercise) }; };
const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a.toFixed(2)}, wanted ${b.toFixed(2)}`), within = (x, [from, to], what) => assert.ok(x >= from && x <= to, `${what}: ${x.toFixed(2)}, wanted ${from} to ${to}`);
/** Furthest the bar gets from the middle of the foot at any moment, in centimetres. */
const drift = (body, e) => { const clip = createClip(body, e); let far = 0; for (let k = 0; k <= 60; k += 1) far = Math.max(far, Math.abs(readPose(clip.pose(k / 60 * 0.9999)).bar)); return far; };

test('a body with no change is the figure itself, and longer feet keep its squat', () => {
  const { body } = shapeBody(header, {});
  for (const n of tuned.names) tuned.rest[n].forEach((x, i) => near(body.rest[n][i], x, 1e-9, n));
  const now = lowest(tuned, committed), then = lowest(average, file); near(then.thigh, now.thigh, 0.05, 'thigh'); near(then.ankle, now.ankle, 0.05, 'ankle'); near(then.lean, now.lean, 1, 'lean');
  const same = fit({}); assert.deepEqual([same.exercise, same.gave], [file, []]);
});

test('copying the average angles misses the depth, which is why a rule is needed', () => {
  const [, thighs, trunk] = PEOPLE.map((p) => lowest(shapeBody(header, p.change).body, file).thigh);
  assert.ok(thighs > 5 && trunk < -5, `${thighs.toFixed(1)}, ${trunk.toFixed(1)}`);
});

for (const [name, share, limit] of [['shared', SHARED, USUAL_ANKLE], ['trunk only', 0, USUAL_ANKLE], ['stiff ankles', SHARED, STIFF_ANKLE]]) test(`balance and the audit hold for the whole rep: ${name}`, () => {
  for (const { id, change } of [...PEOPLE, { id: 'short', change: { size: 150 / 169.8 } }]) {
    const { shaped, exercise, gave, low, check } = fit(change, share, limit);
    assert.deepEqual(check.faults, [], id); assert.ok(drift(shaped.body, exercise) < 0.5, id); assert.ok(low.ankle <= limit + 0.05 && low.lean <= LEAN_LIMIT + 0.05, `${id}: ${JSON.stringify(low)}`);
    if (!gave.includes('depth')) near(low.thigh, 0, 0.1, `${id}, thigh above level`);
  }
});

test('longer thighs move the knee as far forward as in 50 lifters, and only the shared rule does that', () => {
  // Knee travel per centimetre of thigh, 95% range: https://doi.org/10.3390/app15179448
  const travel = (share) => (fit({ thigh: 4 }, share).low.travel - lowest(average, file).travel) / 4;
  within(travel(SHARED), [0.4, 1.07], 'shared'); assert.ok(travel(0) < 0.2);
});

test('a stiffer ankle leans the trunk about as much as in loaded squats', () => {
  // 0.64 degrees per degree, standard error 0.24: https://doi.org/10.1519/JSC.0000000000001872
  within((fit({}, SHARED, STIFF_ANKLE).low.lean - lowest(average, file).lean) / (lowest(average, file).ankle - STIFF_ANKLE), [0.64 - 0.48, 0.64 + 0.48], 'lean per degree');
});

test('a tall body with average proportions squats at average angles', () => {
  const { low } = fit({ size: 190 / 169.8 }), usual = lowest(average, file); for (const k of ['lean', 'ankle', 'knee', 'hip']) near(low[k], usual[k], 1, k);
});

test('very long thighs with stiff ankles start smoothly', { todo: 'the hips flick back by 3.4 mm between two samples as the rep starts; the audit allows 3' }, () => assert.deepEqual(fit({ thigh: 4 }, SHARED, STIFF_ANKLE).check.faults, []));
