// Generated data only. Optional smoke test decodes an artificial pattern
// and exercises the app's detector without presuming any particular output.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { privateFile, outsideRepo } from './pilot.mjs';
import { measure } from './measure.mjs';

function example() {
  const frames = [], poses = [];
  for (let index = 0; index < 48; index++) {
    const phase = index % 8, bottom = phase >= 4 && phase <= 6;
    const marks = { Hip: [300, bottom ? 390 : 250], Knee: [400, 390],
      Ankle: [400, 490], Shoulder: [300, 100] };
    if (index === 0 || index === 24) Object.assign(marks, {
      rulerA: [50, 20], rulerB: [50, 520], checkA: [80, 10], checkB: [80, 260],
    });
    const joints = {};
    for (const k of ['Hip','Knee','Ankle','Shoulder']) {
      const [x,y] = marks[k];
      marks['far'+k] = [x+80, y];
      const dy = k === 'Hip' ? (bottom ? phase-4 : -1) : 0;
      joints['left'+k] = { x: (x+1)/960, y: (y+dy)/540, confidence: .9 };
      joints['right'+k] = { x: (x+80)/960, y: y/540, confidence: .9 };
    }
    const identity = { index, width: 960, height: 540, pts: index*512+'/15360' };
    frames.push({ ...identity, marks });
    poses.push({ ...identity, joints });
  }
  const repeats = [0,4,24,28].map(i => structuredClone(frames[i]));
  const input = { frames, repeats, side: 'left', facing: 'right', checkMm: 500 };
  const detector = { frames: poses, revision: 1 };
  const score = (mm = 1000) => measure(input, detector, mm);
  return { input, detector, score };
}
const near = (a,b) => assert.ok(Math.abs(a-b) < 1e-8);
{
  const { score } = example(), report = score();
  assert.equal(report.status, 'descriptive only');
  assert.match(report.warning, /cannot qualify/);
  assert.equal(report.reps.length, 6);
  const rep = report.reps[0];
  assert.equal(rep.n, 8);
  near(report.secondMinusFirstMm.bottom.Hip[1], 0);
  assert.match(report.findings.join(' '), /Ankle stays open/);
  near(rep.depth.bottom.points.Hip.medianMm[0], 2);
  near(rep.depth.bottom.points.Hip.medianMm[1], 2);
  near(rep.depth.bottom.points.Hip.scatterMm[1], 2);
  near(rep.depth.bottom.hipMinusKnee[1], 2);
  near(rep.bottomMinusStanding.Hip[1], 4);
  near(report.frames[5].degrees.knee, -Math.atan(.01)*180/Math.PI);
  assert.equal(report.all.degrees.knee.within, 48);
  assert.equal(score(100).status, 'inconclusive');
  assert.ok(score(100).calibration.scaleErrorMmPerMetre > 800);
}
{
  const { input, detector, score } = example();
  for (const f of detector.frames.slice(24)) f.joints.leftHip.y += 5/540;
  near(score().secondMinusFirstMm.bottom.Hip[1], 10);
  input.facing = 'left';
  near(score().reps[0].points.Hip.medianMm[0], -2);
}
{
  const { input, detector, score } = example();
  const j = detector.frames[4].joints;
  [j.leftHip, j.rightHip] = [j.rightHip, j.leftHip];
  input.frames[3].marks.Knee = null;
  delete detector.frames[7].joints.leftAnkle;
  detector.frames[2].joints.leftShoulder.confidence = .49;
  const r = score();
  assert.equal(r.all.points.Hip.swap, 1);
  assert.equal(r.all.points.Knee.hidden, 1);
  assert.equal(r.all.points.Ankle.miss, 1);
  assert.equal(r.all.points.Shoulder.miss, 1);
  assert.equal(r.all.degrees.knee.unavailable, 3);
  assert.equal(r.frames[4].points.Hip.mm, null);
  input.frames[4].marks.farHip = null;
  assert.equal(score().all.points.Hip.suspect, 1);
  detector.frames[0].pts = '0/1000';
  assert.equal(score().frames.length, 48);
  detector.frames[4].pts = '2049/15360';
  assert.throws(() => score(), /mismatch/);
}
{
  const { input, score } = example();
  input.repeats[0].marks.Knee[0] += 1;
  assert.equal(score().calibration.repeatMm.Knee.max, 2);
  assert.equal(score().status, 'inconclusive');
  input.repeats[0].marks.rulerA = null;
  assert.equal(score().status, 'inconclusive');
  assert.equal(score().all, undefined);
}
{
  const { input, detector, score } = example();
  for (const row of detector.frames) row.joints = {};
  assert.equal(score().status, 'inconclusive');
  assert.equal(score().all.points.Hip.miss, 48);
  assert.equal(score().all.points.Hip.medianMm, null);
  input.frames[2].index = 1;
  assert.throws(() => score(), /order/);
}

function smoke(folder) {
  const file = join(folder, 'pattern.mp4');
  const encode = spawnSync('ffmpeg', ['-v','error','-f','lavfi','-i',
    'testsrc2=size=960x540:rate=30','-frames:v','48','-threads','1',
    '-c:v','libx264','-video_track_timescale','15360',file], { stdio: 'inherit' });
  assert.equal(encode.status, 0);
  const { input } = example();
  input.sha256 = createHash('sha256').update(readFileSync(file)).digest('hex');
  const marks = join(folder,'marks.json');
  writeFileSync(marks, JSON.stringify(input));
  const run = spawnSync(process.execPath, [join(import.meta.dirname,'pilot.mjs'),
    'analyze',file,'1000',marks], { stdio: 'inherit' });
  assert.equal(run.status, 0);
  const result = JSON.parse(readFileSync(join(folder,'report.json')));
  assert.equal(result.frames.length, 48);
  assert.ok(Number.isInteger(result.revision));
  assert.equal(result.sha256, input.sha256);
}

assert.throws(() => privateFile(import.meta.filename), /repository/);
outsideRepo(tmpdir());
const folder = mkdtempSync(join(tmpdir(), 'sticker-check-'));
try {
  mkdirSync(join(folder,'nested'));
  mkdirSync(join(folder,'nested','.git'));
  const file = join(folder,'nested','video.mov');
  writeFileSync(file, 'synthetic');
  symlinkSync(join(folder,'nested'),join(folder,'alias'));
  assert.throws(() => privateFile(join(folder,'alias','video.mov')), /repository/);
  if (process.argv.includes('--vision')) smoke(folder);
} finally {
  rmSync(folder, { recursive: true, force: true });
}
console.log('Generated checks passed. One person cannot qualify a claim.');
