// Positions in upright pixels. Every residual is Vision minus the same
// frame's sticker, before any summaries. Null always means no evidence.
import { angles, tolerance } from '../read.mjs';

export const warning = 'One person cannot qualify a claim. All claims stay off.';
const joints = ['Hip', 'Knee', 'Ankle', 'Shoulder'];
const phases = ['standing', 'standing', 'standing', 'down', 'bottom', 'bottom', 'bottom', 'up'];
const entries = (keys, fn) => Object.fromEntries(keys.map(k => [k, fn(k)]));
const diff = (a, b) => a && b ? [a[0] - b[0], a[1] - b[1]] : null;
const distance = (a, b) => Math.hypot(...diff(a, b));
const median = values => {
  const v = values.slice().sort((a, b) => a - b);
  return v.length ? (v[(v.length - 1) >> 1] + v[v.length >> 1]) / 2 : null;
};
function sd(v) {
  if (v.length < 2) return null;
  const mean = v.reduce((a, b) => a + b) / v.length;
  return Math.sqrt(v.reduce((s, n) => s + (n - mean) ** 2, 0) / (v.length - 1));
}
const vector = (values, fn) => values.length ? [0, 1].map(i => fn(values.map(x => x[i]))) : null;
function same(a, b) {
  if (!b || !['index', 'width', 'height'].every(k => a[k] === b[k])) return false;
  // AVFoundation can use the movie timescale for zero and the track
  // timescale thereafter. Compare exact rational timestamps, no slack.
  const valid = t => typeof t === 'string' && /^-?[0-9]{1,20}\/[1-9][0-9]{0,9}$/.test(t);
  if (!valid(a.pts) || !valid(b.pts)) return false;
  const [u, v] = a.pts.split('/').map(BigInt);
  const [x, y] = b.pts.split('/').map(BigInt);
  return u*y === x*v;
}

export function validate({ frames, repeats, side, facing, checkMm }) {
  if (!['left', 'right'].includes(side) || !['left', 'right'].includes(facing)
      || !Number.isFinite(checkMm) || checkMm <= 0 || frames.length !== 48 || repeats.length !== 4)
    throw Error('Invalid protocol');
  for (const [i, row] of frames.entries()) {
    if (!Number.isSafeInteger(row.index) || row.index < 0 || row.index > 100000
        || (i && row.index <= frames[i - 1].index)
        || (i && phases[i % 8] === phases[(i - 1) % 8] && row.index !== frames[i - 1].index + 1)
        || row.width !== frames[0].width || row.height !== frames[0].height)
      throw Error('Invalid frame order, hold or dimensions');
  }
  for (const i of [0, 4, 24, 28]) {
    if (!repeats.some(r => same(frames[i], r))) throw Error('Missing blind repeat frame');
  }
  for (const row of [...frames, ...repeats]) {
    for (const p of Object.values(row.marks)) {
      if (p !== null && !(Array.isArray(p) && p.length === 2 && p.every(Number.isFinite)
          && p[0] >= 0 && p[0] <= row.width && p[1] >= 0 && p[1] <= row.height))
        throw Error('Invalid sticker location');
    }
  }
}

function calibrate({ frames, repeats, checkMm }, rulerMm) {
  const errors = [];
  if (!Number.isFinite(rulerMm) || rulerMm <= 0) throw Error('Expected positive ruler length');
  const span = (m, k) => m[k+'A'] && m[k+'B'] ? distance(m[k+'A'], m[k+'B']) : 0;
  const samples = [frames[0], frames[24]].flatMap(f => [f, repeats.find(r => same(f, r))]);
  const rulers = samples.map(r => span(r.marks, 'ruler'));
  const checks = samples.map(r => span(r.marks, 'check'));
  if (Math.min(...rulers, ...checks) <= 0) return { errors: ['Missing or degenerate scale marks'] };
  const scale = rulerMm / median(rulers);
  // Express all scale differences as displacement over one metre.
  const lengths = [...rulers.map(x => scale*x/rulerMm), ...checks.map(x => scale*x/checkMm)];
  const scaleError = Math.max(...lengths.map(x => Math.abs(x-1))) * 1000;
  if (scaleError >= 2) errors.push('Scale disagreement reaches 2 mm per metre');
  const repeatMm = entries([...joints, 'rulerA', 'rulerB', 'checkA', 'checkB'], k => {
    const deltas = [];
    for (const row of repeats) {
      const p = frames.find(f => same(f, row)).marks[k], q = row.marks[k];
      if (p && q) deltas.push(scale * distance(p, q));
    }
    const max = deltas.length ? Math.max(...deltas) : null;
    if (deltas.length < (joints.includes(k) ? 4 : 2)) errors.push('Incomplete repeat for ' + k);
    if (max >= 2) errors.push('Repeat disagreement reaches 2 mm for ' + k);
    return { n: deltas.length, median: median(deltas), max };
  });
  return { rulerMm, checkMm, mmPerPixel: scale, scaleErrorMmPerMetre: scaleError, repeatMm, errors };
}

function compare(row, detection, scale, { side, facing }) {
  const { marks, width, height } = row;
  const other = side === 'left' ? 'right' : 'left';
  const point = name => {
    const p = detection.joints[name];
    return p && p.confidence >= .5 && p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1
      ? [p.x * width, p.y * height] : null;
  };
  const forward = facing === 'right' ? 1 : -1;
  const measured = {}, reference = {};
  const points = entries(joints, k => {
    const a = marks[k], b = marks['far'+k], p = point(side+k), q = point(other+k);
    // Require two independently marked, resolvable stickers for a bilateral
    // swap. A much closer opposite candidate alone is a suspicion only.
    const closer = a && p && q && (distance(p,a)-distance(q,a))*scale > 10;
    const testable = Boolean(a && b && p && q && distance(a,b)*scale > 35);
    const switched = closer && testable && (distance(q,b)-distance(p,b))*scale > 10;
    const status = !a ? 'hidden' : !p ? 'miss' : switched ? 'swap' : closer ? 'suspect' : 'paired';
    let mm = null;
    if (status === 'paired') {
      const upright = ([x,y]) => [forward*x, -y];
      measured[k] = upright(p);
      reference[k] = upright(a);
      mm = [(p[0]-a[0])*scale*forward, (p[1]-a[1])*scale];
    }
    return { status, mm, testable, detectorMissing: !p };
  });
  const got = angles(measured), truth = angles(reference);
  const degrees = entries(['knee','bend','lean','thigh'], k =>
    Number.isFinite(got[k]) && Number.isFinite(truth[k]) ? got[k]-truth[k] : null);
  return { index: row.index, points, degrees,
    hipMinusKnee: diff(points.Hip.mm, points.Knee.mm),
    kneeMinusAnkle: diff(points.Knee.mm, points.Ankle.mm) };
}

function summary(rows, hold = false) {
  const points = entries(joints, k => {
    const all = rows.map(r => r.points[k]);
    const paired = all.map(r => r.mm).filter(Boolean);
    return { ...entries(['paired','miss','hidden','swap','suspect'], s => all.filter(r => r.status === s).length),
      detectorMissing: all.filter(r => r.detectorMissing).length,
      sideTestable: all.filter(r => r.testable).length,
      medianMm: vector(paired, median), ...(hold ? { scatterMm: vector(paired, sd) } : {}) };
  });
  const degrees = entries(Object.keys(rows[0].degrees), k => {
    const v = rows.map(r => r.degrees[k]).filter(Number.isFinite);
    const within = v.filter(x => Math.abs(x) <= tolerance[k]).length;
    return { median: median(v), medianAbsolute: median(v.map(Math.abs)),
      within, outside: v.length-within, unavailable: rows.length-v.length };
  });
  return { n: rows.length, points, degrees, ...entries(['hipMinusKnee','kneeMinusAnkle'],
    k => vector(rows.map(r => r[k]).filter(Boolean), median)) };
}

function interpret(report) {
  const open = 'Ankle stays open. Vision supplies neither heel nor toe. Flat support is unverified.';
  if (report.status === 'inconclusive') return [open, 'No squat inference. Resolve measurement quality first.'];
  const findings = [open];
  for (const [field, keys] of Object.entries({
    knee: ['Hip','Knee','Ankle'], bend: ['Shoulder','Hip','Knee'],
    thigh: ['Hip','Knee'], lean: ['Shoulder','Hip'],
  })) {
    const { outside, unavailable } = report.all.degrees[field];
    const large = report.reps.some(rep => Object.values(rep.depth).some(d =>
      keys.some(k => d.points[k].medianMm?.some(x => Math.abs(x) >= 3))));
    const msg = outside || large ? 'Supports concern about placement or angle error'
      : unavailable ? 'Incomplete pairs leave placement open'
      : 'Smaller observed discrepancies challenge pessimistic simulation here';
    findings.push(field + ' — ' + msg + '.');
  }
  const drift = report.reps.map(r => r.bottomMinusStanding.Hip?.[1]).filter(Number.isFinite);
  findings.push(drift.some(d => Math.abs(d) >= 2) ? 'Vertical hip error changes with depth. Do not assume cancellation.'
    : 'Hip drift below 2 mm here is consistent with cancellation. Later-day drift remains open.');
  findings.push('No evidence about pelvis rotation, repeat-day improvement or a 5 cm gain.');
  return findings;
}

export function measure(input, detected, rulerMm) {
  validate(input);
  if (detected.frames.length !== input.frames.length ||
      !input.frames.every((row,i) => same(row, detected.frames[i]))) throw Error('Frame mismatch');
  const calibration = calibrate(input, rulerMm);
  const report = { warning, revision: detected.revision, status: 'inconclusive', calibration,
    side: input.side, facing: input.facing, axesMm: ['forward', 'down'],
    sign: 'Vision minus visible sticker. No anatomical centre or repeat-day claim.' };
  if (calibration.mmPerPixel && calibration.scaleErrorMmPerMetre < 2) {
    const rows = input.frames.map((r,i) => ({ rep: 1+Math.floor(i/8), phase: phases[i%8],
      ...compare(r, detected.frames[i], calibration.mmPerPixel, input) }));
    const groups = seq => entries([...new Set(phases)], p => summary(seq.filter(r => r.phase === p),
      seq.length === 8 && (p === 'standing' || p === 'bottom')));
    report.all = summary(rows);
    report.depth = groups(rows);
    report.sets = [rows.slice(0,24), rows.slice(24)].map(set => ({ ...summary(set), depth: groups(set) }));
    report.secondMinusFirstMm = entries([...new Set(phases)], phase => entries(joints, k =>
      diff(report.sets[1].depth[phase].points[k].medianMm, report.sets[0].depth[phase].points[k].medianMm)));
    report.reps = Array.from({ length: 6 }, (_, i) => {
      const rep = rows.slice(8*i,8*i+8), depth = groups(rep);
      const bottomMinusStanding = entries(joints, k =>
        diff(depth.bottom.points[k].medianMm, depth.standing.points[k].medianMm));
      if (['standing','bottom'].some(p => joints.some(k => depth[p].points[k].paired < 2)))
        calibration.errors.push('Insufficient paired hold samples in rep ' + (i+1));
      return { rep: i+1, ...summary(rep), depth, bottomMinusStanding };
    });
    report.frames = rows;
    if (!calibration.errors.length) report.status = 'descriptive only';
  }
  report.findings = interpret(report);
  return report;
}
