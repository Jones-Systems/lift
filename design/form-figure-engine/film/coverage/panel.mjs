// Fixed development contrasts. See COVERAGE.md for sources and limits.
import { readFileSync } from 'node:fs';
import { E, header, random, was } from '../engine.mjs';
import { path, play } from '../people.mjs';
import { film, project } from '../phone.mjs';

const faults = JSON.parse(readFileSync(new URL('../faults.json', import.meta.url)));
const reference = {
  men:   { height: 175.2, span: 187.2 - 162.2, mass: 86.6, light: 60.9, heavy: 131.8, older: [172.7, 86.6] },
  women: { height: 161.2, span: 172.5 - 149.6, mass: 73.5, light: 50.7, heavy: 119.2, older: [157.9, 71.7] },
};

export const panel = [];
for (const [group, r] of Object.entries(reference)) {
  const tail = r.span * 2.326 / (2 * 1.645);
  function add(name, overrides = {}) {
    panel.push({ id: group + '/' + name, group, name, heightCm: r.height, kg: r.mass, ...overrides });
  }
  add('median');
  for (const sign of [-1, 1]) {
    add(sign < 0 ? 'short' : 'tall', { heightCm: r.height + sign * tail });
    for (const axis of ['leg', 'arm', 'trunk']) add(axis + (sign < 0 ? '-' : '+'), { axis, sd: 2 * sign });
  }
  add('light', { kg: r.light });
  add('heavy', { kg: r.heavy });
  add('age-control', { older: true });
  add('ankle', { ankle: 18 });
  add('hip', { hinge: 64 });
  // Conditional covariance moves the rest of the skeleton in the combined cases.
  add('short-light', { heightCm: r.height - tail, kg: r.light, vary: 'upper', sd: -1 });
  add('tall-heavy', { heightCm: r.height + tail, kg: r.heavy, vary: 'thigh', sd: 1 });
  const [heightCm, kg] = r.older;
  add('older-ankle', { older: true, heightCm, kg, vary: 'thigh', sd: 1, ankle: 18 });
  add('older-hip', { older: true, heightCm, kg, vary: 'trunk', sd: 1, hinge: 64 });
}

export function buildFor(profile) {
  const build = E.buildOf(profile);
  if (profile.vary) return E.vary(build, profile.vary, profile.sd);
  if (profile.axis) {
    const axes = { leg: ['thigh', 'shin'], arm: ['upper', 'fore'], trunk: ['trunk'] };
    const parts = axes[profile.axis];
    const indices = parts.map(k => E.PARTS.indexOf(k));
    const sum = i => indices.reduce((s, j) => s + build.spread[i][j], 0);
    const sd = Math.sqrt(indices.reduce((s, i) => s + sum(i), 0));
    parts.forEach((key, i) => { build.parts[key].cm += profile.sd * sum(indices[i]) / sd; });
  }
  return build;
}

const lifts = { squat: 'back-squat', deadlift: 'deadlift', rdl: 'romanian-deadlift',
  bench_press: 'bench-press', overhead_press: 'overhead-press' };
export const tasks = [...Object.keys(lifts), 'rise'];
export const conditions = ['side', 'no-bar', 'faults', 'yaw', 'close'];
const fps = 30;
const angle = (a, b, c) => E.angle(E.sub(a, b), E.sub(c, b));

export function motion(profile, task) {
  const exercise = task === 'rise' ? 'squat' : task;
  const { body } = E.shapeBody(header, E.factorsOf(buildFor(profile), profile.group));
  const file = E.EXERCISE_FILES[lifts[exercise]];
  const loaded = { ...file, load: { ...file.load, share: 40 / profile.kg } };
  const limits = task === 'rdl' ? { hinge: profile.hinge }
    : task === 'squat' || task === 'deadlift' ? { ankle: profile.ankle } : {};
  const fit = E.fitExercise(loaded, was, body, limits);
  if (fit.failed) return { failed: fit.failed };
  const poses = path(body, fit, task === 'rise' ? { rise: 18 } : {});
  const samples = [...play(random(1901), poses, fps, { reps: 1 })];
  const world = [...Array(fps + 1).fill(samples[0]), ...samples];
  const low = poses.reduce((a, b) => a.load[1] < b.load[1] ? a : b);
  const thigh = E.sub(low.points.leftHip, low.points.leftKnee);
  const truth = {
    knee: Math.min(...poses.map(({ points: p }) => angle(p.leftHip, p.leftKnee, p.leftAnkle))),
    elbow: Math.min(...poses.map(({ points: p }) => angle(p.leftShoulder, p.leftElbow, p.leftWrist))),
    bend: Math.max(...poses.map(p => p.filmHip)), lean: low.lean,
    thigh: Math.asin(thigh[1] / E.len(thigh)) * 180 / Math.PI,
    hip: Math.max(...poses.map(p => p.hip)), ankle: Math.max(...poses.map(p => p.ankle)),
    heel: Math.max(...poses.map(p => p.heel)) > 1,
  };
  return { exercise, world, truth };
}

export function shot({ exercise, world, truth }, condition) {
  const overhead = exercise === 'overhead_press', bench = exercise === 'bench_press';
  const phone = { aspectRatio: 1, distance: condition === 'close' ? 2 : 3.4, side: 1,
    yaw: condition === 'yaw' ? 23 : 0, pitch: 0, roll: 0, fps,
    level: bench ? .69 : overhead ? 1.2 : .96, centreZ: bench ? -.42 : 0, focal: overhead ? 1.15 : 1.45 };
  const lens = project(phone);
  const { clear } = film(random(123), phone, exercise, faults, world.slice(0, fps + 1));
  // The core preview needs only the relevant chain. Check actual geometry before any detector errors.
  const core = exercise.endsWith('press') ? ['Shoulder', 'Hip', 'Elbow', 'Wrist'] : ['Shoulder', 'Hip', 'Knee', 'Ankle'];
  const coreClear = Math.abs(phone.yaw) <= 15 && core.every(name => {
    const { x, y } = lens(world[0].points['left' + name]);
    return x >= 0 && x <= 1 && y >= 0 && y <= 1;
  });
  const { input } = film(random(123), phone, exercise, faults, world, condition !== 'no-bar');
  if (condition !== 'faults') {
    input.frames.forEach((frame, i) => {
      frame.joints = {};
      for (const [key, point] of Object.entries(world[i].points)) {
        const { x, y } = lens(point);
        if (x >= 0 && x <= 1 && y >= 0 && y <= 1) frame.joints[key] = { x, y, confidence: 1 };
      }
    });
  }
  const load = world.map(p => lens(p.load)), ys = load.map(p => p.y);
  const drift = Math.max(...load.map(p => Math.abs(p.x - load[0].x))) * phone.aspectRatio /
    (Math.max(...ys) - Math.min(...ys));
  return { input, truth: { ...truth, clear, coreClear, drift } };
}
