import { describe, expect, test } from '@jest/globals';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  EXERCISE_KINDS, FIXTURE_CLIPS, FIXTURE_STILLS, LIFT_CHECKS, POSE_COPY, PROHIBITED_CLAIM_TERMS, analyzeLiftSet,
  computeMovementCapability, confidenceSentence, critiqueLiftSet, describeRatio, estimateProportions, findProhibitedClaims,
  suggestVariations, withheldSentence, type CheckId, type ExerciseKind, type ProportionEstimates, type WithheldReason,
} from '../../../src/pose';
import { collectStrings, cueFor, issueSentence, passSentence, type FindingFacts } from '../../../src/pose/copy';
import {
  LONG_THIGH_FIGURE, MOVEMENTS, SAMPLE_FIGURE, benchMovement, frontStill, generateClip, hackSquatMovement, hingeMovement,
  overheadPressMovement, plateCalibrationFor, sideStill, squatMovement, withConfidence,
} from '../../../src/pose/fixtures';

const POSE_DIR = path.resolve(__dirname, '../../../src/pose');
const CHECK_IDS = Object.keys(POSE_COPY.labels) as CheckId[];
const REASONS = Object.keys(POSE_COPY.withheld) as WithheldReason[];

/** Synthetic clips covering every lift, clean and faulty, for scanning everything the engine can say. */
function clipsByLift(): [ExerciseKind, ReturnType<typeof generateClip>][] {
  const fps = 15;
  return [
    ['squat', generateClip(MOVEMENTS.squat, { fps })],
    ['squat', generateClip(MOVEMENTS.shallowSquat, { fps })],
    ['squat', generateClip(MOVEMENTS.hipsFirstSquat, { fps })],
    ['squat', generateClip(squatMovement({ thighAboveLevel: 4, bottomLean: 38, heelRise: 0.04, topThigh: 30 }), { fps, timing: { eccentricS: 0.8 } })],
    ['squat', generateClip(squatMovement({ thighAboveLevel: -5, bottomLean: 55 }), { fps, model: LONG_THIGH_FIGURE })],
    ['squat', generateClip(MOVEMENTS.squat, { fps, noisy: true })],
    ['hack_squat', generateClip(hackSquatMovement({ thighAboveLevel: -10 }), { fps, reps: 6, timing: { eccentricS: 1.2 } })],
    ['rdl', generateClip(MOVEMENTS.hinge, { fps })],
    ['rdl', generateClip(MOVEMENTS.kneeHeavyHinge, { fps })],
    ['deadlift', generateClip(MOVEMENTS.deadlift, { fps })],
    ['deadlift', generateClip(hingeMovement({ bottom: { s: 20, phi: 60, tau: 60 }, start: 'bottom', barDrift: 0.06, hipsFirstExtra: 40 }), { fps })],
    ['bench_press', generateClip(MOVEMENTS.bench, { fps })],
    ['bench_press', generateClip(benchMovement({ lockoutShift: -0.12, stopShort: 0.08, curve: 'straight' }), { fps })],
    ['overhead_press', generateClip(MOVEMENTS.overheadPress, { fps })],
    ['overhead_press', generateClip(overheadPressMovement({ lockoutForward: 0.06, stopShort: 0.1 }), { fps })],
  ];
}

const FACTS = (exercise: ExerciseKind): FindingFacts => ({
  exercise, total: 5, reps: [4, 5], range: [2, 7], knee: [62, 67], extra: '45°', tempo: { min: 2, max: 3 }, lossPct: 30,
  calibrated: true, adapted: true,
});

/** Every string the pose modules can show: static copy plus everything produced from every fixture. */
function producedStrings(): string[] {
  const out = collectStrings(POSE_COPY);
  const estimates: ProportionEstimates[] = [
    estimateProportions(FIXTURE_STILLS.front(), FIXTURE_STILLS.side(), 175),
    estimateProportions(FIXTURE_STILLS.noisyFront(), FIXTURE_STILLS.noisySide(), 175),
    estimateProportions(withConfidence(frontStill(), 0.6), withConfidence(sideStill(), 0.6), 30),
    estimateProportions(frontStill({ ...SAMPLE_FIGURE, torso: 0.33, thigh: 0.23, shin: 0.22, upperArm: 0.19, forearm: 0.14 }), null, 180),
  ];
  for (const estimate of estimates) {
    collectStrings(estimate, out);
    Object.values(estimate.ratios).forEach(r => out.push(describeRatio(r)));
    collectStrings(suggestVariations(estimate), out);
  }
  for (const [exercise, clip] of clipsByLift()) {
    for (const calibration of [null, plateCalibrationFor(clip)]) {
      const analysis = analyzeLiftSet({ exercise, frames: clip.frames, bar: clip.bar, calibration,
        proportions: { torsoToLeg: 0.52, femurToTibia: 1.27, upperArmToForearm: 1.2, confidence: 'high' } });
      collectStrings(critiqueLiftSet(analysis), out);
      collectStrings(computeMovementCapability(analysis), out);
    }
  }
  for (const exercise of EXERCISE_KINDS) {
    for (const id of CHECK_IDS) {
      out.push(passSentence(id, FACTS(exercise)), cueFor(id, FACTS(exercise)));
      for (const severity of ['warn', 'issue'] as const) {
        const seen = issueSentence(id, severity, FACTS(exercise));
        out.push(confidenceSentence(seen, 'high'), confidenceSentence(seen, 'medium'));
      }
    }
  }
  for (const reason of REASONS) out.push(withheldSentence(reason));
  return out;
}

describe('claims language', () => {
  test('the prohibited list is the agreed one', () => {
    expect([...PROHIBITED_CLAIM_TERMS]).toEqual(['diagnose', 'diagnosis', 'injury', 'injured', 'risk', 'safe', 'unsafe',
      'posture', 'alignment', 'imbalance', 'femur', 'pelvic', 'medical', 'clinical', 'treat', 'correct form', 'perfect']);
  });

  test.each([...PROHIBITED_CLAIM_TERMS])('the checker catches "%s" in any case', term => {
    expect(findProhibitedClaims(`Form says: ${term.toUpperCase()} here.`)).toContain(term);
  });

  test('no produced string contains a prohibited term', () => {
    const strings = producedStrings();
    expect(strings.length).toBeGreaterThan(600);
    const hits = strings.flatMap(text => findProhibitedClaims(text).map(term => `${term}: ${text}`));
    expect(hits).toEqual([]);
  });

  test('copy and critique sources carry no prohibited term outside the list itself', () => {
    for (const name of ['copy.ts', 'critique.ts']) {
      const source = fs.readFileSync(path.join(POSE_DIR, name), 'utf8')
        .replace(/export const PROHIBITED_CLAIM_TERMS[\s\S]*?\]\);/, '');
      expect({ name, hits: findProhibitedClaims(source) }).toEqual({ name, hits: [] });
    }
  });

  test('medium-confidence findings start "Looks like"; high ones are stated plainly', () => {
    const seen = issueSentence('depth', 'warn', FACTS('squat'));
    expect(confidenceSentence(seen, 'medium')).toMatch(/^Looks like reps 4–5 stopped just above parallel/);
    expect(confidenceSentence(seen, 'high')).toMatch(/^Reps 4–5 stopped just above parallel/);
  });

  test('withheld checks give the reason and never a cue', () => {
    const critique = critiqueLiftSet({ exercise: 'squat', frames: FIXTURE_CLIPS.noisySquat().frames });
    expect(critique.status).toBe('abstained');
    expect(critique.issues).toEqual([]);
    expect(critique.wentWell).toEqual([]);
    expect(critique.summary).toBe(withheldSentence(critique.abstainReason!));
    for (const reason of REASONS) expect(withheldSentence(reason)).toMatch(/^Couldn’t see this clearly\. /);
  });

  test('low-confidence ratios say "can’t tell" and never a direction', () => {
    const result = estimateProportions(FIXTURE_STILLS.noisyFront(), FIXTURE_STILLS.noisySide(), 175);
    for (const ratio of Object.values(result.ratios)) expect(describeRatio(ratio)).toBe(POSE_COPY.scan.lowConfidence);
  });

  test('every check the engine runs has a label and a cue, and every label belongs to a lift', () => {
    // Lean is no longer graded, but reviews saved before that still name it.
    const used = new Set([...Object.values(LIFT_CHECKS).flat(), 'torsoLean']);
    expect(LIFT_CHECKS.squat).not.toContain('torsoLean');
    expect([...used].sort()).toEqual([...CHECK_IDS].sort());
    for (const exercise of EXERCISE_KINDS) {
      for (const id of LIFT_CHECKS[exercise]) expect(cueFor(id, FACTS(exercise))).toMatch(/\S/);
    }
  });

  test('uncalibrated critiques never show metres, centimetres or speeds', () => {
    for (const [exercise, clip] of clipsByLift()) {
      const critique = critiqueLiftSet({ exercise, frames: clip.frames, bar: clip.bar });
      expect({ exercise, units: collectStrings(critique).filter(s => /\bm\/s\b|\bcm\b/.test(s)) }).toEqual({ exercise, units: [] });
    }
  });
});

describe('privacy and determinism: no network, storage or model anywhere in src/pose', () => {
  test('no module reaches the network, storage or anything outside the directory', () => {
    for (const name of fs.readdirSync(POSE_DIR).filter(n => n.endsWith('.ts'))) {
      const source = fs.readFileSync(path.join(POSE_DIR, name), 'utf8');
      expect({ name, hits: source.match(/\bfetch\b|XMLHttpRequest|WebSocket|EventSource|sendBeacon|AsyncStorage|SecureStore|localStorage|indexedDB|expo-file-system/g) })
        .toEqual({ name, hits: null });
      const imports = [...source.matchAll(/from\s+'([^']+)'/g)].map(m => m[1]);
      expect({ name, outside: imports.filter(spec => !spec!.startsWith('./')) }).toEqual({ name, outside: [] });
    }
  });

  test('no module names a hosted language-model service', () => {
    for (const name of fs.readdirSync(POSE_DIR).filter(n => n.endsWith('.ts'))) {
      const source = fs.readFileSync(path.join(POSE_DIR, name), 'utf8');
      expect({ name, hits: source.match(/anthropic|openai|\bllm\b|\bgpt\b|claude|gemini|chat\/completions|Math\.random/gi) })
        .toEqual({ name, hits: null });
    }
  });

  test('analysing every fixture makes no network call', () => {
    // tests/renderer/setup.ts replaces fetch with a spy that throws; a call would fail this test.
    producedStrings();
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  test('the same clip always gives the same critique and snapshot', () => {
    const clip = generateClip(MOVEMENTS.hipsFirstSquat, { fps: 15 });
    const input = { exercise: 'squat' as const, frames: clip.frames, bar: clip.bar, calibration: plateCalibrationFor(clip) };
    expect(JSON.stringify(critiqueLiftSet(input))).toBe(JSON.stringify(critiqueLiftSet(input)));
    expect(computeMovementCapability(analyzeLiftSet(input))).toEqual(computeMovementCapability(analyzeLiftSet(input)));
  });
});
