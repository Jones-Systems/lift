import { describe, expect, test } from '@jest/globals';
import {
  analyzeLiftSet, capabilitiesComparable, computeMovementCapability, critiqueLiftSet, findProhibitedClaims, POSE_COPY,
  protocolFingerprint, withheldSentence, type BodyProportionsInput, type LiftCritique, type LiftSetInput,
} from '../../../src/pose';
import { collectStrings } from '../../../src/pose/copy';
import { exerciseFamily } from '../../../src/pose/liftReview';
import {
  CLEAR_TEMPO, FIXTURE_CLIPS, LONG_THIGH_FIGURE, MOVEMENTS, benchMovement, generateClip, hackSquatMovement, hingeMovement, overheadPressMovement,
  plateCalibrationFor, squatMovement, type GeneratedClip,
} from '../../../src/pose/fixtures';

const FPS = 30;
const input = (exercise: LiftSetInput['exercise'], clip: GeneratedClip, extra: Partial<LiftSetInput> = {}): LiftSetInput =>
  ({ exercise, frames: clip.frames, bar: clip.bar, ...extra });
const issueIds = (critique: LiftCritique) => critique.issues.map(i => `${i.id}:${i.severity}`);
const issue = (critique: LiftCritique, id: string) => {
  const found = critique.issues.find(i => i.id === id);
  if (!found) throw new Error(`no ${id} finding in ${JSON.stringify(issueIds(critique))}`);
  return found;
};

describe('6-rep hack squat with a 1.2 s descent', () => {
  const clip = generateClip(hackSquatMovement({ thighAboveLevel: -10 }), { fps: FPS, reps: 6, timing: { eccentricS: 1.2 } });
  const critique = critiqueLiftSet(input('hack_squat', clip));

  test('counts six reps and praises the depth with its numbers', () => {
    expect(critique.status).toBe('reviewed');
    expect(critique.title).toBe(`${POSE_COPY.review.lifts.hack_squat} · 6 reps`);
    expect(critique.rows).toHaveLength(6);
    expect(critique.wentWell.find(s => s.startsWith('All 6 reps hit full depth'))).toMatch(/\(thighs (9|10|11)° below parallel; knee angle 6[5-7]°(–6[5-7]°)?\)\.$/);
  });

  test('flags the fast descent on every rep with the target in the cue', () => {
    const tempo = issue(critique, 'eccentricTempo');
    expect(tempo.severity).toBe('warn');
    expect(tempo.reps).toEqual([1, 2, 3, 4, 5, 6]);
    expect(tempo.seen).toMatch(/Fast descent \(1\.[1-3](–1\.[2-4])? s\) on all 6 reps\.$/);
    expect(tempo.cue).toBe('Control the lowering phase towards 2–3 s.');
    for (const row of critique.rows) expect(Number.parseFloat(row.eccentric)).toBeCloseTo(1.2, 0);
  });

  test('a machine lift has no bar checks, so the table has no bar column values', () => {
    expect(critique.rows.every(r => r.barDrift === null && r.velocity === null)).toBe(true);
    expect(critique.issues.every(i => i.id !== 'barOverMidfoot')).toBe(true);
  });
});

describe('5-rep back squat stopping 2–7 degrees above parallel', () => {
  const clip = generateClip(squatMovement({ thighAboveLevel: r => [2, 3, 3, 7, 7][r]!, bottomLean: 38 }), { fps: FPS });
  const depthOf = (extra: Partial<LiftSetInput>) => analyzeLiftSet(input('squat', clip, extra)).reps.map(r => r.checks.find(c => c.id === 'depth')!.status);

  test('depth that near to parallel is too close to call, and is neither praised nor flagged', () => {
    const critique = critiqueLiftSet(input('squat', clip));
    expect(critique.close).toContainEqual({ id: 'depth', text: POSE_COPY.review.tooClose });
    expect(issueIds(critique).some(id => id.startsWith('depth'))).toBe(false);
    expect(critique.wentWell.some(s => /depth/.test(s))).toBe(false);
    expect(critique.summary).not.toContain('Nothing to work on');
  });

  test('knowing the phone was level narrows what is too close to call', () => {
    expect(depthOf({})).toEqual(['close', 'close', 'close', 'close', 'close']);
    expect(depthOf({ rollDeg: 0 })).toEqual(['close', 'close', 'close', 'warn', 'warn']);
  });
});

describe('5-rep back squat stopping 9–14 degrees above parallel', () => {
  const clip = generateClip(squatMovement({ thighAboveLevel: r => [9, 11, 12, 13, 14][r]!, bottomLean: 38 }), { fps: FPS });
  const critique = critiqueLiftSet(input('squat', clip));

  test('depth is a warning on every rep with the measured range, and the bar path is praised', () => {
    const depth = issue(critique, 'depth');
    expect(depth.severity).toBe('warn');
    expect(depth.seen).toMatch(/All 5 reps stopped just above parallel \(\+[89]° to \+1[345]° thigh angle\)\.$/);
    expect(depth.cue).toBe(POSE_COPY.cues.depth);
    expect(critique.wentWell).toContain('Bar stayed tightly over mid-foot.');
    expect(critique.rows.every(r => /^\+\d+°$/.test(r.depth ?? ''))).toBe(true);
  });

  test('without a confirmed plate drift is a share of travel, speed is blank, and a note says why', () => {
    expect(critique.rows.every(r => /^\d+% of travel$/.test(r.barDrift ?? '') && r.velocity === null)).toBe(true);
    expect(critique.notes).toContain(POSE_COPY.review.speedWithheld);
    expect(critique.withheld.map(w => w.id)).not.toContain('velocityLoss');
  });

  test('with a confirmed plate drift is in centimetres and speed in metres per second', () => {
    const calibrated = critiqueLiftSet(input('squat', clip, { calibration: plateCalibrationFor(clip) }));
    expect(calibrated.rows.every(r => /^\d+\.\d cm$/.test(r.barDrift ?? '') && /^\d\.\d\d m\/s$/.test(r.velocity ?? ''))).toBe(true);
    expect(calibrated.notes).not.toContain(POSE_COPY.review.speedWithheld);
  });
});

describe('proportion-aware torso lean', () => {
  const clip = generateClip(squatMovement({ thighAboveLevel: -5, bottomLean: 50 }), { fps: FPS, model: LONG_THIGH_FIGURE });
  const longFemur: BodyProportionsInput = { torsoToLeg: 0.52, femurToTibia: 1.27, upperArmToForearm: null, confidence: 'high' };
  const shortFemur: BodyProportionsInput = { torsoToLeg: 0.62, femurToTibia: 0.85, upperArmToForearm: null, confidence: 'high' };
  const lean = (proportions?: BodyProportionsInput) => {
    const analysis = analyzeLiftSet(input('squat', clip, { proportions, rollDeg: 0 }));
    return { analysis, check: analysis.checks.find(c => c.id === 'torsoLean')!, critique: critiqueLiftSet(analysis) };
  };

  test('long thighs from Body Scan: the same lean passes and says it fits the saved proportions', () => {
    const { analysis, check, critique } = lean(longFemur);
    expect(analysis.proportions.source).toBe('body_scan');
    expect(check).toMatchObject({ status: 'pass', adaptedByProportions: true });
    expect(critique.wentWell.find(s => s.startsWith('Torso lean'))).toMatch(/fits your saved body proportions: longer thighs need more forward lean/);
    expect(critique.notes).toContain(POSE_COPY.review.proportionsNote);
    expect(analysis.leanEnvelope!.maxDeg).toBeGreaterThan(analysis.leanEnvelope!.referenceMaxDeg);
  });

  test('short thighs from Body Scan: the same lean is flagged, and the finding says it already allows for them', () => {
    const { analysis, check, critique } = lean(shortFemur);
    expect(check.status).toBe('issue');
    expect(analysis.leanEnvelope!.maxDeg).toBeLessThan(analysis.leanEnvelope!.referenceMaxDeg);
    const finding = issue(critique, 'torsoLean');
    expect(finding.seen).toMatch(/Torso leaned further forward than expected at the bottom \((49|50|51)°(–5[01]°)?; up to \d+° expected\) on all 5 reps\.$/);
    expect(finding.note).toBe('This already allows for your saved body proportions.');
  });

  test('reference proportions sit between, and a low-confidence scan is ignored', () => {
    const reference = lean();
    expect(reference.check.status).toBe('warn');
    expect(reference.analysis.proportions.source).toBe('reference');
    expect(issue(reference.critique, 'torsoLean').note).toBeNull();
    const ignored = lean({ ...longFemur, confidence: 'low' });
    expect(ignored.analysis.proportions).toEqual(reference.analysis.proportions);
    expect(ignored.check).toEqual(reference.check);
  });

  test('nothing in any of the three critiques names a body part in clinical terms', () => {
    for (const p of [longFemur, shortFemur, undefined]) {
      expect(collectStrings(lean(p).critique).flatMap(findProhibitedClaims)).toEqual([]);
    }
  });
});

describe('fault findings and cues', () => {
  test('hips rising first on reps 4–5 only', () => {
    const clip = generateClip(squatMovement({ thighAboveLevel: -10, bottomLean: 32, hipsFirstExtra: 40, hipsFirstReps: [3, 4] }), { fps: FPS, timing: CLEAR_TEMPO });
    const critique = critiqueLiftSet(input('squat', clip));
    const finding = issue(critique, 'hipsFirst');
    expect(finding.reps).toEqual([4, 5]);
    expect(finding.seen).toMatch(/Hips rose faster than chest out of the bottom on reps 4–5\.$/);
    expect(finding.cue).toBe(POSE_COPY.cues.hipsFirst);
    expect(critique.rows.map(r => r.status)).toEqual(['pass', 'pass', 'pass', finding.severity, finding.severity]);
  });

  test('a Romanian deadlift that bends the knees too much', () => {
    const critique = critiqueLiftSet(input('rdl', generateClip(MOVEMENTS.kneeHeavyHinge, { fps: FPS })));
    const finding = issue(critique, 'hingeKnees');
    expect(finding.severity).toBe('issue');
    expect(finding.seen).toMatch(/Knees bent a lot compared with the hips on all 5 reps\.$/);
    expect(finding.cue).toBe(POSE_COPY.cues.hingeKnees);
  });

  test('a deadlift bar drifting forward of mid-foot, in centimetres once the plate is confirmed', () => {
    const clip = generateClip(hingeMovement({ bottom: { s: 20, phi: 60, tau: 60 }, start: 'bottom', barDrift: 0.06 }), { fps: FPS });
    const plain = issue(critiqueLiftSet(input('deadlift', clip)), 'barOverMidfoot');
    expect(plain.severity).toBe('issue');
    expect(plain.seen).toMatch(/Bar drifted forward of mid-foot \(up to 6% of your height\) on all 5 reps\.$/);
    expect(plain.cue).toBe(POSE_COPY.cues.barOverMidfootPull);
    const calibrated = issue(critiqueLiftSet(input('deadlift', clip, { calibration: plateCalibrationFor(clip) })), 'barOverMidfoot');
    expect(calibrated.seen).toMatch(/\(up to 1[01] cm\)/);
  });

  test('deadlift hips rising before the bar leaves the floor gets the pulling cue', () => {
    const clip = generateClip(hingeMovement({ bottom: { s: 20, phi: 60, tau: 60 }, start: 'bottom', hipsFirstExtra: 40 }), { fps: FPS });
    const finding = issue(critiqueLiftSet(input('deadlift', clip)), 'hipsFirst');
    expect(finding.seen).toMatch(/Hips rose before the bar left the floor/);
    expect(finding.cue).toBe(POSE_COPY.cues.hipsFirstPull);
  });

  test('bench: pressing towards the feet and stopping short of the chest', () => {
    const drift = critiqueLiftSet(input('bench_press', generateClip(benchMovement({ lockoutShift: -0.12, curve: 'straight' }), { fps: FPS })));
    expect(issue(drift, 'barPath')).toMatchObject({ severity: 'issue', cue: POSE_COPY.cues.barPathBench });
    const short = critiqueLiftSet(input('bench_press', generateClip(benchMovement({ stopShort: 0.08 }), { fps: FPS })));
    const finding = issue(short, 'pressDepth');
    expect(finding.severity).toBe('issue');
    expect(finding.seen).toMatch(/Bar stopped short of the chest on all 5 reps \(elbow angle \d+°(–\d+°)?\)\.$/);
    expect(finding.cue).toBe(POSE_COPY.cues.pressDepthBench);
    const clean = critiqueLiftSet(input('bench_press', generateClip(MOVEMENTS.bench, { fps: FPS })));
    expect(clean.issues).toEqual([]);
    expect(clean.wentWell).toContain('Bar path curved back over the shoulders on the way up.');
  });

  test('overhead press finishing in front of mid-foot', () => {
    const critique = critiqueLiftSet(input('overhead_press', generateClip(overheadPressMovement({ lockoutForward: 0.06 }), { fps: FPS })));
    const finding = issue(critique, 'barPath');
    expect(finding.severity).toBe('issue');
    expect(finding.seen).toMatch(/Bar finished in front of mid-foot \(up to \d+% of your height\) on all 5 reps\.$/);
    expect(finding.cue).toBe(POSE_COPY.cues.barPathOverhead);
  });

  test('overhead press finishing behind mid-foot is not called in front', () => {
    const behind = issue(critiqueLiftSet(input('overhead_press', generateClip(overheadPressMovement({ lockoutForward: -0.06 }), { fps: FPS }))), 'barPath');
    expect(behind.seen).toMatch(/Bar finished behind mid-foot \(up to \d+% of your height\) on all 5 reps\.$/);
    expect(behind.cue).toBe(POSE_COPY.cues.barOverMidfoot);
  });

  test('a squat bar that drifts both ways names neither way', () => {
    const each = [0.09, 0.09, -0.14, 0.09, 0.09].map(barDrift => squatMovement({ thighAboveLevel: -10, bottomLean: 42, barDrift }));
    const clip = generateClip({ ...each[0]!, at: (depth, rep) => each[rep.rep]!.at(depth, rep) }, { fps: FPS });
    expect(issue(critiqueLiftSet(input('squat', clip)), 'barOverMidfoot').seen)
      .toMatch(/Bar drifted away from mid-foot \(up to 14% of your height\) on all 5 reps\.$/);
  });

  test('a press is told its own lowering target, not a rounded one', () => {
    const bench = critiqueLiftSet(input('bench_press', generateClip(benchMovement(), { fps: FPS, timing: { eccentricS: 1.3 } })));
    expect(issue(bench, 'eccentricTempo').cue).toBe('Control the lowering phase towards 1.5–3 s.');
  });

  test('bar speed that held up is compared with the last rep, so a slow rep in the middle is not denied', () => {
    const clip = generateClip(MOVEMENTS.squat, { fps: FPS, timing: rep => (rep === 2 ? { concentricS: 2.4 } : {}) });
    const critique = critiqueLiftSet(input('squat', clip, { calibration: plateCalibrationFor(clip) }));
    const speeds = critique.rows.map(row => Number.parseFloat(row.velocity!));
    expect(speeds[2]).toBeLessThan(speeds[4]! * 0.6);
    expect(critique.wentWell).toContain('Bar speed held up to the last rep (0% slower than the fastest rep).');
  });

  test('an expected lean is quoted only when every flagged rep went past it', () => {
    for (const lean of [44, 50, 56, 62, 68, 74]) for (const thighs of [[0, -20, -20, -20], [-25, -5, -5, -5], [5, -15, -15, -15], [-5, -35, -20, -20]]) {
      const clip = generateClip(squatMovement({ thighAboveLevel: rep => thighs[rep]!, bottomLean: lean }), { fps: FPS, reps: thighs.length });
      const seen = critiqueLiftSet(input('squat', clip)).issues.find(found => found.id === 'torsoLean')?.seen ?? '';
      const numbers = /\((\d+)°(?:–\d+°)?; up to (\d+)° expected\)/.exec(seen);
      if (numbers) expect([seen, Number(numbers[1]) > Number(numbers[2])]).toEqual([seen, true]);
    }
  });

  test('findings are ordered issues first, then by the lift’s own check order', () => {
    const clip = generateClip(squatMovement({ thighAboveLevel: 4, bottomLean: 38, heelRise: 0.04 }), { fps: FPS, timing: { eccentricS: 1.2 } });
    const critique = critiqueLiftSet(input('squat', clip));
    const ids = critique.issues.map(i => i.id);
    expect(ids.slice(0, 1)).toEqual(['heelLift']);
    expect(ids.indexOf('depth')).toBeLessThan(ids.indexOf('eccentricTempo'));
    expect(critique.issues.every((f, i, all) => i === 0 || !(f.severity === 'issue' && all[i - 1]!.severity === 'warn'))).toBe(true);
  });

  test('rows carry one badge per rep check with its label', () => {
    const critique = critiqueLiftSet(input('squat', FIXTURE_CLIPS.squat(FPS)));
    expect(critique.rows[0]!.badges.map(b => b.label)).toEqual(critique.rows[0]!.badges.map(b => POSE_COPY.labels[b.id]));
    expect(critique.rows.every(r => r.status === 'pass')).toBe(true);
    expect(critique.issues).toEqual([]);
  });
});

describe('abstention', () => {
  test('a noisy clip abstains with one plain reason and no numbers, for every lift', () => {
    for (const lift of ['squat', 'hack_squat', 'rdl', 'deadlift'] as const) {
      const critique = critiqueLiftSet({ exercise: lift, frames: FIXTURE_CLIPS.noisySquat().frames });
      expect(critique.status).toBe('abstained');
      expect(critique.abstainReason).not.toBeNull();
      expect(critique.summary).toBe(withheldSentence(critique.abstainReason!));
      expect(critique.summary).not.toMatch(/\d/);
      expect(critique.rows).toEqual([]);
      expect(critique.issues).toEqual([]);
      expect(critique.wentWell).toEqual([]);
      expect(critique.scope).toBe(POSE_COPY.review.scope[exerciseFamily(lift)]);
    }
  });

  test('a front-on clip abstains on camera angle', () => {
    const clip = generateClip(MOVEMENTS.squat, { fps: FPS });
    const critique = critiqueLiftSet(input('squat', clip, { protocol: { mode: 'offline', view: 'front', nominalFps: FPS } }));
    expect(critique).toMatchObject({ status: 'abstained', abstainReason: 'camera_angle' });
    expect(critique.summary).toContain(POSE_COPY.withheld.camera_angle);
  });
});

describe('movement capability', () => {
  const squat = generateClip(MOVEMENTS.squat, { fps: FPS });
  const clean = analyzeLiftSet(input('squat', squat));

  test('is deterministic, rounded, and survives a JSON round trip', () => {
    const a = computeMovementCapability(clean);
    expect(computeMovementCapability(analyzeLiftSet(input('squat', squat)))).toEqual(a);
    expect(JSON.parse(JSON.stringify(a))).toEqual(a);
    expect(a.schema).toBe('lift.movement-capability/v1');
    expect(a.repCount).toBe(5);
    for (const value of Object.values(a.scores)) {
      expect(Number.isInteger(value)).toBe(true);
      expect(value!).toBeGreaterThanOrEqual(0);
      expect(value!).toBeLessThanOrEqual(100);
    }
    expect(a.overallScore).toBeGreaterThanOrEqual(90);
    expect(a.faultCounts).toEqual({});
    expect(a.withheld).toEqual({});
  });

  test('sets filmed the same way are comparable; changing how they were measured is not', () => {
    const base = computeMovementCapability(clean);
    const again = computeMovementCapability(analyzeLiftSet(input('squat', generateClip(MOVEMENTS.shallowSquat, { fps: FPS }))));
    expect(capabilitiesComparable(base, again)).toBe(true);
    const proxy = computeMovementCapability(analyzeLiftSet({ exercise: 'squat', frames: squat.frames }));
    expect(proxy.protocolFingerprint).toContain('bar:pose_proxy');
    expect(capabilitiesComparable(base, proxy)).toBe(false);
    const scanned = computeMovementCapability(analyzeLiftSet(input('squat', squat, {
      proportions: { torsoToLeg: 0.52, femurToTibia: 1.27, upperArmToForearm: null, confidence: 'high' },
    })));
    expect(scanned.protocolFingerprint).toContain('proportions:body_scan');
    expect(capabilitiesComparable(base, scanned)).toBe(false);
    const otherTempo = computeMovementCapability(analyzeLiftSet(input('squat', squat, { tempoTarget: { eccentricMinS: 3, eccentricMaxS: 4 } })));
    expect(capabilitiesComparable(base, otherTempo)).toBe(false);
    const otherLift = computeMovementCapability(analyzeLiftSet(input('hack_squat', squat)));
    expect(capabilitiesComparable(base, otherLift)).toBe(false);
    expect(protocolFingerprint(clean)).toBe('engine:4|lift:squat|view:side|bar:tracker|path:scored|proportions:reference|tempo:2-3');
  });

  test('faults lower the matching scores and are counted', () => {
    const base = computeMovementCapability(clean);
    const shallow = computeMovementCapability(analyzeLiftSet(input('squat', generateClip(MOVEMENTS.shallowSquat, { fps: FPS }))));
    expect(shallow.scores.romScore!).toBeLessThan(base.scores.romScore!);
    expect(shallow.faultCounts.depth).toBe(5);
    const fast = computeMovementCapability(analyzeLiftSet(input('squat', generateClip(MOVEMENTS.squat, { fps: FPS, timing: { eccentricS: 1.2 } }))));
    expect(fast.scores.tempoControl!).toBeLessThan(base.scores.tempoControl!);
    const uneven = computeMovementCapability(analyzeLiftSet(input('squat',
      generateClip(squatMovement({ thighAboveLevel: r => [-14, -2, -12, 0, -10][r]!, bottomLean: 40 }), { fps: FPS }))));
    expect(uneven.scores.depthConsistency!).toBeLessThan(base.scores.depthConsistency!);
    const drift = generateClip(hingeMovement({ bottom: { s: 20, phi: 60, tau: 60 }, start: 'bottom', barDrift: 0.06 }), { fps: FPS });
    const cleanPull = computeMovementCapability(analyzeLiftSet(input('deadlift', generateClip(MOVEMENTS.deadlift, { fps: FPS }))));
    const driftPull = computeMovementCapability(analyzeLiftSet(input('deadlift', drift)));
    expect(driftPull.scores.barPathEfficiency!).toBeLessThan(cleanPull.scores.barPathEfficiency!);
    expect(driftPull.faultCounts.barOverMidfoot).toBe(5);
    expect(driftPull.overallScore!).toBeLessThan(cleanPull.overallScore!);
  });

  test('a rep whose knee was hidden at the bottom shows no depth and never lowers the depth score', () => {
    const clip = FIXTURE_CLIPS.squat(FPS);
    const clean = analyzeLiftSet(input('squat', clip));
    const { turnT } = clip.truth.reps[2]!;
    const unseen = { confidence: 0.1 };
    const frames = clip.frames.map(frame => (Math.abs(frame.t - turnT) > 0.9 ? frame : { ...frame, joints: { ...frame.joints,
      leftKnee: { ...frame.joints.leftKnee!, ...unseen }, rightKnee: { ...frame.joints.rightKnee!, ...unseen } } }));
    const analysis = analyzeLiftSet(input('squat', { ...clip, frames }));
    expect(analysis.abstained).toBeNull();
    expect(analysis.reps).toHaveLength(clean.reps.length);
    expect(analysis.reps[2]!.checks.find(c => c.id === 'depth')).toMatchObject({ status: 'withheld', reason: 'joints_not_seen' });
    // The few frames that did see the knee are near the top, so their angle is not this rep's depth.
    expect(analysis.reps[2]!.measures).toMatchObject({ minKneeAngleDeg: null, bottomThighAngleDeg: null, bottomTorsoLeanDeg: null });
    expect(critiqueLiftSet(analysis).rows[2]).toMatchObject({ depth: null, kneeAngle: null, torsoLean: null });
    const scores = computeMovementCapability(analysis);
    expect(computeMovementCapability(clean).scores.depthConsistency).toBeGreaterThan(90);
    expect(scores.scores.depthConsistency).toBeNull();
    expect(scores.withheld.depthConsistency).toBe('joints_not_seen');
    // Lowering speed was still measured, but an average of what is left isn't this set's score.
    expect(scores.scores.tempoControl).not.toBeNull();
    expect(scores.overallScore).toBeNull();
  });

  test('the bar path counts only on a film that could show it, and its loss then leaves no overall score', () => {
    const { scores: all, overallScore } = computeMovementCapability(clean);
    expect(overallScore).toBe(Math.round((all.depthConsistency! + all.tempoControl! + all.barPathEfficiency! + all.romScore!) / 4));
    // No bar was followed: three parts count, and the set is never compared with one that had four.
    const noBar = computeMovementCapability(analyzeLiftSet({ exercise: 'squat', frames: squat.frames }));
    expect(noBar.overallScore).toBe(Math.round((noBar.scores.depthConsistency! + noBar.scores.tempoControl! + noBar.scores.romScore!) / 3));
    expect(noBar.protocolFingerprint).toContain('path:none');
    // The bar was followed for the first rep only.
    const { endT } = clean.reps[0]!;
    const lost = computeMovementCapability(analyzeLiftSet(input('squat', { ...squat, bar: squat.bar!.map(p => (p.t > endT ? { ...p, confidence: 0 } : p)) })));
    expect(lost.scores.barPathEfficiency).toBeNull();
    expect(lost.scores.romScore).not.toBeNull();
    expect(lost.overallScore).toBeNull();
  });

  test('a machine lift withholds bar path efficiency; an abstained set withholds everything', () => {
    const hack = computeMovementCapability(analyzeLiftSet(input('hack_squat',
      generateClip(hackSquatMovement({ thighAboveLevel: -10 }), { fps: FPS }))));
    expect(hack.scores.barPathEfficiency).toBeNull();
    expect(hack.withheld.barPathEfficiency).toBe('bar_not_seen');
    expect(hack.overallScore).not.toBeNull();
    const front = computeMovementCapability(analyzeLiftSet(input('squat', squat, { protocol: { mode: 'offline', view: 'front', nominalFps: FPS } })));
    expect(front.overallScore).toBeNull();
    expect(front.repCount).toBe(0);
    expect(Object.values(front.withheld)).toEqual(['camera_angle', 'camera_angle', 'camera_angle', 'camera_angle']);
    expect(capabilitiesComparable(computeMovementCapability(clean), front)).toBe(false);
  });
});
