// Pose set for the paper figure (features/shared/figure/poses). It lives in src/api/tests because that is
// the folder `npm run test:api` runs; it is a pure data and geometry test with no network or React.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const src = path.resolve(__dirname, '../..');
const posesDir = path.join(src, 'features/shared/figure/poses');
const cache = new Map();
function load(file) {
  if (cache.has(file)) return cache.get(file).exports;
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    fileName: file, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText;
  const mod = { exports: {} };
  cache.set(file, mod);
  const local = (name) => {
    if (!name.startsWith('.')) return require(name);
    const base = path.resolve(path.dirname(file), name);
    if (base.endsWith('.json')) return JSON.parse(fs.readFileSync(base, 'utf8'));
    for (const candidate of [`${base}.ts`, path.join(base, 'index.ts')]) if (fs.existsSync(candidate)) return load(candidate);
    throw new Error(`Cannot resolve ${name} from ${file}`);
  };
  new Function('require', 'module', 'exports', code)(local, mod, mod.exports);
  return mod.exports;
}

const { POSE_KEYS, POSE_ALIASES, poseFiles, poseClips, buildPoseClips, clipForFigure, poseKeyFor } = load(path.join(posesDir, 'index.ts'));
const { validatePoseFile, phaseMs, LOWERING_PHASES, POSE_FILE_MAX_BYTES } = load(path.join(posesDir, 'validate.ts'));
const { sampleClip, CONTACT_TOLERANCE } = load(path.join(src, 'features/shared/figure/clip.ts'));
const { standingClip, exerciseClips } = load(path.join(src, 'features/shared/figure/exercises/index.ts'));
const { clampAngles, contactAt, solveRig, JOINT_LIMITS, JOINTS, RIG_BOX, RIG_PARTS } = load(path.join(src, 'features/shared/figure/rig.ts'));

const clone = (value) => JSON.parse(JSON.stringify(value));
const fileBytes = (key) => fs.statSync(path.join(posesDir, `${key}.json`)).size;
const solve = (clip, phase) => solveRig(clampAngles(sampleClip(clip, phase)), clip.anchor, clip.at);
const phases = (steps) => Array.from({ length: steps }, (_, index) => index / steps);

test('the set has one file per sample movement and moment, and nothing else', () => {
  assert.deepEqual([...POSE_KEYS].sort(), [
    'calf-raise', 'cheer', 'curl', 'floor-press', 'get-up', 'goblet-squat', 'lift-from-floor', 'one-arm-row',
    'overhead-press', 'romanian-deadlift', 'sit-to-stand', 'wave',
  ]);
  const json = fs.readdirSync(posesDir).filter((name) => name.endsWith('.json')).map((name) => name.slice(0, -5)).sort();
  assert.deepEqual(json, [...POSE_KEYS].sort());
  assert.deepEqual(Object.keys(poseClips).sort(), [...POSE_KEYS].sort());
});

test('every file is hand-authored, valid, at most three kilobytes, with 3–6 key poses and a still pose', () => {
  for (const key of POSE_KEYS) {
    const file = poseFiles[key];
    assert.equal(file.id, key);
    assert.ok(fileBytes(key) <= POSE_FILE_MAX_BYTES, `${key} is ${fileBytes(key)} bytes`);
    assert.deepEqual(validatePoseFile(file, fileBytes(key)), [], key);
    assert.match(file.source, /^Hand-authored/);
    assert.doesNotMatch(JSON.stringify(file), /https?:|\.(png|jpe?g|gif|mp4|mov|bvh|fbx|glb)\b/i, `${key} names no external asset`);
    assert.ok(file.keys.length >= 3 && file.keys.length <= 6);
    assert.ok(file.keys.some((pose) => pose.id === file.stillKey), `${key} still pose exists`);
    for (const pose of file.keys) for (const joint of JOINTS) {
      const [low, high] = JOINT_LIMITS[joint];
      assert.ok(pose.angles[joint] >= low && pose.angles[joint] <= high, `${key}.${pose.id}.${joint}`);
    }
  }
});

test('lowering is slower than rising wherever the movement lowers', () => {
  for (const [key, { high, low }] of Object.entries(LOWERING_PHASES)) {
    const file = poseFiles[key];
    assert.ok(file, `${key} has a file`);
    assert.ok(phaseMs(file.keys, high, low) > phaseMs(file.keys, low, high), key);
  }
  assert.deepEqual(Object.keys(LOWERING_PHASES).filter((key) => !POSE_KEYS.includes(key)), []);
});

test('the validator rejects joint limits, lifted feet, missing poses, size, sources and fast lowering', () => {
  const squat = () => clone(poseFiles['goblet-squat']);
  const joined = (file, bytes) => validatePoseFile(file, bytes).join('\n');

  const beyond = squat();
  beyond.keys[2].angles.kneeNear = 170;
  assert.match(joined(beyond), /kneeNear 170 is outside 0\.\.150/);

  const lifted = squat();
  lifted.keys[2].angles.ankleNear -= 20;
  assert.match(joined(lifted), /nearToe is .* off the floor|nearHeel is .* off the floor/);

  const noStill = squat();
  noStill.stillKey = 'nowhere';
  assert.match(joined(noStill), /stillKey must name a key/);

  const short = squat();
  short.keys = short.keys.slice(0, 2);
  assert.match(joined(short), /3–6 key poses/);

  assert.match(joined(squat(), POSE_FILE_MAX_BYTES + 1), /bytes; the limit is 3072/);

  const borrowed = squat();
  borrowed.source = 'Retimed from a licensed clip of the movement.';
  assert.match(joined(borrowed), /must start with "Hand-authored"/);

  const floating = clone(poseFiles['calf-raise']);
  floating.planted = ['nearToe'];
  assert.match(joined(floating), /both feet on the mat/);

  const rushed = squat();
  for (const pose of rushed.keys) pose.toNextMs = pose.id === 'bottom' ? 3000 : 400;
  assert.match(joined(rushed), /lowering \(800 ms\) must be slower than rising \(3000 ms\)/);
});

test('playback is a function of time: 60 Hz and 120 Hz frames agree, and the loop wraps', () => {
  for (const key of POSE_KEYS) {
    const clip = poseClips[key];
    for (let frame = 0; frame < 90; frame += 1) {
      const ms = (frame / 60) * 1000;
      assert.deepEqual(sampleClip(clip, ms / clip.cycleMs), sampleClip(clip, (((frame * 2) / 120) * 1000) / clip.cycleMs));
    }
    assert.deepEqual(sampleClip(clip, 1.25), sampleClip(clip, 0.25));
    assert.deepEqual(sampleClip(clip, 0), [...clip.keys[0]]);
  }
});

test('parts only rotate about pivots, feet stay on the mat and the figure stays on the canvas through every loop', () => {
  for (const key of POSE_KEYS) {
    const clip = poseClips[key];
    const rest = solveRig(clip.keys[0], clip.anchor, clip.at);
    const start = solve(clip, 0);
    for (const phase of phases(120)) {
      const frame = solve(clip, phase);
      RIG_PARTS.forEach((part, index) => {
        if (part.parent < 0) return;
        const length = (solved) => Math.hypot(solved[index * 3] - solved[part.parent * 3], solved[index * 3 + 1] - solved[part.parent * 3 + 1]);
        assert.ok(Math.abs(length(frame) - length(rest)) < 1e-6, `${key} ${part.id} keeps its length`);
      });
      for (const contact of poseFiles[key].planted) {
        const [x, y] = contactAt(frame, contact);
        const [x0] = contactAt(start, contact);
        assert.ok(Math.abs(y - RIG_BOX.ground) <= CONTACT_TOLERANCE, `${key} ${contact} on the mat at ${phase}`);
        assert.ok(Math.abs(x - x0) <= CONTACT_TOLERANCE, `${key} ${contact} does not slide at ${phase}`);
      }
      assert.ok(contactAt(frame, 'headTop')[1] >= 0, `${key} head on canvas at ${phase}`);
    }
  }
});

test('a movement with no file, or a broken file, resolves to the standing figure', () => {
  for (const key of POSE_KEYS) assert.equal(clipForFigure(key).id, key);
  assert.equal(clipForFigure('supported-row').id, 'one-arm-row');
  assert.equal(clipForFigure('dumbbell-hinge').id, 'romanian-deadlift');
  assert.equal(poseKeyFor(' Goblet squat '), 'goblet-squat');
  assert.equal(poseKeyFor('Sit_to_stand'), 'sit-to-stand');
  assert.deepEqual(Object.keys(POSE_ALIASES).sort(), ['dumbbell-hinge', 'supported-row']);
  for (const unknown of ['handstand', '', 'constructor', '__proto__', 'tpose', 'row']) {
    assert.equal(clipForFigure(unknown), standingClip, unknown);
  }
  // Movement patterns keep the landed exercise clips.
  assert.equal(clipForFigure('push'), exerciseClips['push-up']);
  assert.equal(clipForFigure('squat'), exerciseClips.squat);

  const broken = clone(poseFiles.wave);
  broken.keys[1].angles.elbowNear = 400;
  const renamed = clone(poseFiles.cheer);
  renamed.id = 'not-cheer';
  const clips = buildPoseClips({ ...poseFiles, wave: broken, cheer: renamed });
  assert.equal(clips.wave, undefined);
  assert.equal(clips.cheer, undefined);
  assert.equal(clipForFigure('wave', clips), standingClip);
  assert.equal(clipForFigure('cheer', clips), standingClip);
  assert.equal(clipForFigure('curl', clips).id, 'curl');
});
