// node design/squat-film/experiment.mjs > results.json (Node 24+)
// Controlled reshoots of open development bodies only. No partition argument.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { E, was, joints, person, random } from '../form-figure-engine/film/engine.mjs';
import { film, project } from '../form-figure-engine/film/phone.mjs';
import { angles, read, range, tolerance } from './read.mjs';
import { summarize } from './score.mjs';

const faults = JSON.parse(readFileSync(new URL('../form-figure-engine/film/faults.json', import.meta.url)));
const models = { tracker: faults, noSwaps: structuredClone(faults) };
for (const p of Object.values(models.noSwaps)) if (p.offset) p.swap = 0;
for (const name of ['perfect', 'precise', 'bias', 'jitter', 'both']) {
  const model = models[name] = structuredClone(faults);
  for (const p of Object.values(model)) {
    if (!p.offset) continue;
    p.drop = p.swap = 0;
    p.confidence = [1, 1, 1];
    const sd = name === 'precise' ? 0.002 : 0;
    if (name !== 'bias' && name !== 'both') {
      p.offset = [0, 0];
      p.spread = [sd, sd];
    }
    if (name !== 'jitter' && name !== 'both') p.shake = [sd, sd];
  }
}

const names = ['Hip', 'Knee', 'Ankle', 'Shoulder'];
function path(body, exercise, depth) {
  const still = E.createStills(body, exercise, true);
  return Array.from({ length: 25 }, (_, i) => {
    const pose = still(i * depth / 24);
    const points = joints(pose.bones);
    const { toeL, footL } = pose.bones;
    const leg = body.leg.L;
    points.leftToe = toeL.p;
    points.leftHeel = E.add(toeL.p, E.rotate(footL.r, E.sub(leg.heel, leg.toe)));
    const spatial = E.readStill(body, pose);
    const a = E.sub(points.leftShoulder, points.leftHip);
    const b = E.sub(points.leftHip, points.leftKnee);
    return { points, side: sideAngles(points), spatial: {
      knee: 180 - spatial.knee, bend: E.angle(a, b), lean: E.angle(a, [0, 1, 0]),
      thigh: spatial.thigh, shin: spatial.ankle, pelvis: spatial.hip,
    } };
  });
}

function sideAngles(points) {
  return angles(Object.fromEntries(names.map(k => {
    const [, y, z] = points['left' + k];
    return [k, [z, y]];
  })));
}

function reference(poses, plane) {
  const all = poses.map(p => p[plane]);
  const { lean, thigh } = all.at(-1);
  return {
    knee: Math.min(...all.map(p => p.knee)), bend: Math.max(...all.map(p => p.bend)),
    lean, thigh, dropCm: 100 * (poses[0].side.height - poses.at(-1).side.height),
    shin: Math.max(...all.map(p => p.shin)),
  };
}

function sample(poses, fps, phase) {
  const turn = 1.5 * fps + phase;
  const frames = Array.from({ length: 3 * fps }, (_, i) => {
    const t = Math.min(1, Math.abs(i - turn) / (1.22 * fps));
    const d = 12 * (1 + Math.cos(t * Math.PI));
    const j = Math.min(23, Math.floor(d));
    const points = {};
    for (const [key, a] of Object.entries(poses[j].points)) {
      points[key] = E.mix(a, poses[j + 1].points[key], d - j);
    }
    return { points };
  });
  return { frames, turn: Math.round(turn) };
}

function observe(world, camera, model, seed) {
  const { input } = film(random(seed), camera, 'squat', models[model], world.frames);
  const lens = project(camera);
  // Independent ideal contact channel for a flat, unwedged exercise only.
  // The original tracker emits neither foot point. Never infer one from an ankle.
  input.frames.forEach((frame, i) => {
    frame.flatSupport = true;
    for (const k of ['leftHeel', 'leftToe']) {
      const { x, y } = lens(world.frames[i].points[k]);
      if (x >= 0 && y >= 0 && x <= 1 && y <= 1) frame.joints[k] = { x, y, direct: true };
    }
  });
  return input.frames;
}

function check(frames, camera, turn) {
  const baseline = read(frames, camera, { turn });
  assert.ok(Object.keys(tolerance).every(k => Number.isFinite(baseline[k])));
  for (const key of ['leftHeel', 'leftToe', 'flatSupport']) {
    const copy = structuredClone(frames);
    if (key === 'flatSupport') copy[0].flatSupport = false;
    else delete copy[0].joints[key];
    const result = read(copy, camera, { turn });
    assert.ok(Number.isNaN(result.shin));
    assert.equal(result.knee, baseline.knee);
  }
  assert.deepEqual(read(frames, { ...camera, roll: undefined }, { turn }), {});
  const filled = structuredClone(frames);
  filled[turn].joints.leftHeel.direct = false;
  assert.ok(Number.isNaN(read(filled, camera, { turn }).shin));
  assert.equal(range(10, 'knee', null), null);
  assert.equal(range(10, 'knee', 2.51), null);
  assert.deepEqual(range(10, 'knee', 2.5), [7.5, 12.5]);
}

const cells = new Map();
function trial(body, id, stance, exercise, take) {
  const seed = 879954 + 2 * id + take;
  const poses = path(body, exercise, take ? 1 : 0.76);
  const side = reference(poses, 'side');
  const spatial = reference(poses, 'spatial');
  // Only the shin uses the foot's forward axis as ground truth.
  const truth = { ...side, shin: spatial.shin };
  function record(name, reading, target = truth) {
    const key = stance + '/' + name;
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push({ id, truth: target, reading });
  }
  record('spatial', spatial, side);
  record('pelvis', { bend: Math.max(...poses.map(p => p.spatial.pelvis)) });
  const scene = fps => sample(poses, fps, take ? 0.41 : -0.24);
  const normal = scene(30);
  const base = { level: 0.95, side: 1, pitch: 0, roll: 0, aspectRatio: 1, yaw: 0, fps: 30, distance: 3, focal: 1.1 };
  const known = { turn: normal.turn };
  const sampled = normal.frames.map(f => sideAngles(f.points));
  const atTurn = sampled[normal.turn];
  record('sampleOnly', {
    knee: Math.min(...sampled.map(p => p.knee)), bend: Math.max(...sampled.map(p => p.bend)),
    lean: atTurn.lean, thigh: atTurn.thigh, dropCm: 100 * (sampled[0].height - atTurn.height),
    shin: Math.max(...sampled.map(p => p.shin)),
  });
  function shoot(changes = {}, model = 'perfect', world = normal) {
    const camera = { ...base, ...changes };
    const frames = observe(world, camera, model, seed);
    return read(frames, camera, { turn: world.turn });
  }
  record('parallel', shoot({ distance: 1e6, focal: 4e5 }));
  for (const fps of [15, 30, 60]) record('hz' + fps, shoot({ fps }, 'perfect', scene(fps)));
  for (const level of [0.45, 1.45]) record('height' + level, shoot({ level, focal: 0.85 }));
  for (const focal of [0.65, 1.3]) record('lens' + focal, shoot({ focal }));
  for (const distance of [2, 4.5]) record('distance' + distance, shoot({ distance, focal: distance / 2.7 }));
  record('yaw', shoot({ yaw: (id + take) % 2 ? -15 : 15 }));
  for (const model of ['bias', 'jitter', 'both', 'noSwaps', 'tracker']) record(model, shoot({}, model));
  const direct = observe(normal, base, 'noSwaps', seed);
  for (const frame of direct) for (const p of Object.values(frame.joints)) p.confidence = 1;
  record('drops', read(direct, base, known));
  const hidden = observe(normal, base, 'perfect', seed);
  if (id === 0 && !take) check(hidden, base, known.turn);
  for (const row of hidden) {
    if (Math.abs(row.t - known.turn / base.fps) < 0.2) delete row.joints.leftKnee;
  }
  const occluded = read(hidden, base, known);
  assert.ok(!Number.isFinite(occluded.knee));
  record('hiddenKnee', occluded);
  for (const model of ['precise', 'tracker']) {
    for (const distance of [2, 3, 4.5]) {
      for (const angle of [0, 5, 10, 15, 20, 25]) {
        const yaw = (id + take) % 2 ? -angle : angle;
        const camera = { ...base, distance, focal: distance / 2.7, yaw };
        const frames = observe(normal, camera, model, seed);
        const key = [model, distance, angle].join('/');
        const offsets = models[model];
        const plain = read(frames, camera, known);
        const corrected = read(frames, camera, { ...known, rectify: true });
        record(key + '/plain', plain);
        record(key + '/plane', corrected);
        if (model === 'tracker') {
          record(key + '/offset', read(frames, camera, { ...known, rectify: true, offsets }));
        }
        record(key + '/local', read(frames, camera, { rectify: true, offsets }));
      }
    }
  }
}

for (let id = 0; id < 128; id++) {
  const { body } = person(random(879954 + Math.imul(id, 0x9e3779b1)));
  for (const [stance, setup] of [['normal', {}], ['wide', { stance: 2.3, toeOut: 25 }]]) {
    const fit = E.fitExercise(E.EXERCISE_FILES['back-squat'], was, body, {}, setup);
    if (fit.failed) throw Error(fit.failed);
    for (const take of [0, 1]) trial(body, id, stance, fit.exercise, take);
  }
}
const results = {};
for (const [key, rows] of cells) {
  assert.equal(rows.length, 256);
  results[key] = summarize(rows);
  // These comparisons are between two definitions, not readings from film.
  if (key.endsWith('/spatial') || key.endsWith('/pelvis')) {
    for (const result of Object.values(results[key])) {
      result.pass = false;
      result.reportable = 0;
    }
  }
}
console.log(JSON.stringify(results));
