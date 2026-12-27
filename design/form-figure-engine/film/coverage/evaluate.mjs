import { execFileSync } from 'node:child_process';
import { worktree } from '../engine.mjs';
import { conditions, motion, panel, shot, tasks } from './panel.mjs';

const [trunk, reader, live] = process.argv.slice(2);
if (!live) throw Error('Usage: node evaluate.mjs <assessment checkout> <reach checkout> <live executable>');
const source = (dir, name) => import(new URL('apps/form/src/' + name + '.ts', worktree(dir)));
const { checkFilming } = await source(trunk, 'pose/filming');
const { recognize } = await source(trunk, 'pose/recognition');
const { analyzeLiftSet } = await source(trunk, 'pose/liftReview');
const { consider, suggest } = await source(trunk, 'features/movement/guidance/guidance');
const { readReach } = await source(reader, 'pose/reach');

const pattern = { squat: 'squat', deadlift: 'hinge', rdl: 'hinge', overhead_press: 'overhead', bench_press: 'push' };

function guidance(exercise) {
  // A completed synthetic check-in, no approved findings, no enabled switches.
  const context = { exercise, safety: 'eligible_for_review', reviewGeneration: 1, nowMs: 1, demand: null,
    variantId: exercise, goalId: 'test', setupId: 'test', ruleVersion: 'test',
    safetyInput: { attempt: 'complete', help: 'clear', hold: null, changedAtMs: 1, checkedAtMs: 1,
      reviewGeneration: 1, checkIn: { turns: [{ source: 'user', facts: [{ kind: 'symptoms', value: 'none' }] }] } } };
  const limit = consider([], context);
  const advice = suggest(limit, { status: 'withheld', reason: 'insufficient_evidence', confidence: 'low' }, context);
  return [limit, advice].map(x => x.reason ?? x.status);
}

function evaluate({ input, truth }, count) {
  const { exercise, frames, protocol } = input;
  const bar = (input.bar ?? []).map(point => point.confidence ? { source: 'tracked', point } : { source: 'occluded', t: point.t });
  const film = { frames, protocol, bar, singleSubject: true, support: 'unknown', calibration: { calibrated: false },
    previewSignals: { footPoints: false, supportPlane: false, plateTracker: !!input.bar } };
  const preview = checkFilming({ ...film, frames: frames.slice(0, 31), bar: bar.slice(0, 31) },
    exercise, 'side', ['reps', 'ascent', 'heel', 'flatFootShinDeg']);
  const guess = recognize(film);
  const review = analyzeLiftSet(input);
  const reach = readReach({ ...film, exercise, levelCamera: true, pointError: .002 });
  const rep = review.reps[0], read = reach.reps[0];
  const holds = guidance(exercise);
  const scores = {};
  function record(key, actual, expected, tolerance) {
    if (actual == null) scores[key] = '?';
    else if (tolerance == null) scores[key] = actual === expected ? 'R' : 'W';
    else scores[key] = Math.abs(actual - expected) <= tolerance ? 'R' : 'W';
  }
  const ready = preview.status === 'not_sure' ? null : preview.status === 'ready';
  record('film', ready, truth.clear);
  record('core', ready, truth.coreClear);
  record('pattern', guess.pattern, pattern[exercise]);
  record('lift', guess.exercise, exercise);
  record('live', count, 1);
  record('offline', review.abstained ? null : review.reps.length, 1);
  const drift = rep?.bar?.source === 'tracker' ? rep.bar.plumbDriftShareOfTravel : null;
  record('drift', drift, truth.drift, .05);
  const readings = {};
  function angle(key, value, tolerance = 5) {
    readings[key] = value ?? null;
    record(key, value, truth[key], tolerance);
  }
  if (exercise.endsWith('press')) angle('elbow', rep?.measures.minElbowAngleDeg);
  else angle('bend', read?.trunkThigh.sensitivity?.degrees);
  if (exercise === 'squat') {
    angle('knee', read?.knee.sensitivity?.degrees);
    angle('lean', read?.trunkLean.sensitivity?.degrees, 3);
    angle('thigh', read?.thigh.sensitivity?.degrees);
    record('heel', read?.heel.lifted, truth.heel);
    if (!truth.heel) angle('ankle', read?.flatFootShin.sensitivity?.degrees, 6);
  }
  record('speed', reach.speed.result, 'smooth');
  scores.guidance = holds.every(x => x === 'disabled') ? '?' : 'W';
  return { scores, truth, actual: { preview: preview.status, fix: preview.fixes?.[0].code ?? preview.reason,
    guess, count, offline: review.abstained ?? review.reps.length, setup: review.setup, drift, readings, holds,
    reach: reach.abstained, speed: reach.speed, heel: read?.heel.reason, ankle: read?.flatFootShin.reason } };
}

for (const profile of panel) {
  for (const task of tasks) {
    const clip = motion(profile, task);
    if (clip.failed) {
      console.log(JSON.stringify({ profile, task, failed: clip.failed }));
      continue;
    }
    const shots = conditions.map(condition => shot(clip, condition));
    const input = shots.map(s => JSON.stringify(s.input) + '\n').join('');
    const counts = execFileSync(live, [], { input, encoding: 'utf8' }).trim().split('\n').map(Number);
    if (counts.length !== shots.length || counts.some(n => !Number.isSafeInteger(n))) throw Error('Missing live result');
    shots.forEach((s, i) => console.log(JSON.stringify({ profile, task, condition: conditions[i], ...evaluate(s, counts[i]) })));
  }
}
