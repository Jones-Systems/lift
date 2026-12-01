import { describe, expect, test } from '@jest/globals';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  FIXTURE_CLIPS, FIXTURE_STILLS, LIFT_CHECKS, POSE_COPY, PROHIBITED_CLAIM_TERMS, checkSentence, describeRatio,
  estimateProportions, findProhibitedClaims, reviewLift, suggestVariations, type CheckId, type ProportionEstimates,
} from '../../../src/pose';
import { collectStrings } from '../../../src/pose/copy';
import { MOVEMENTS, SAMPLE_FIGURE, frontStill, generateClip, sideStill, withConfidence } from '../../../src/pose/fixtures';

const POSE_DIR = path.resolve(__dirname, '../../../src/pose');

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
  const clips = [...Object.values(FIXTURE_CLIPS).map(make => make()), generateClip(MOVEMENTS.kneeHeavyHinge)];
  for (const clip of clips) for (const lift of ['squat', 'rdl', 'deadlift'] as const) collectStrings(reviewLift(clip.frames, lift), out);
  for (const id of Object.keys(POSE_COPY.checks) as CheckId[]) {
    for (const status of ['ok', 'try'] as const) for (const confidence of ['high', 'medium'] as const) out.push(checkSentence({ id, status, confidence, reason: null }));
    for (const reason of ['joints_not_seen', 'no_reps', 'setup'] as const) out.push(checkSentence({ id, status: 'withheld', confidence: 'low', reason }));
  }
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
    expect(strings.length).toBeGreaterThan(100);
    const hits = strings.flatMap(text => findProhibitedClaims(text).map(term => `${term}: ${text}`));
    expect(hits).toEqual([]);
  });

  test('copy module source carries no prohibited term outside the list itself', () => {
    const source = fs.readFileSync(path.join(POSE_DIR, 'copy.ts'), 'utf8')
      .replace(/export const PROHIBITED_CLAIM_TERMS[\s\S]*?\]\);/, '');
    expect(findProhibitedClaims(source)).toEqual([]);
  });

  test('medium-confidence findings start "Looks like"; withheld ones give a reason and no cue', () => {
    expect(checkSentence({ id: 'depth', status: 'try', confidence: 'medium', reason: null })).toMatch(/^Looks like /);
    expect(checkSentence({ id: 'depth', status: 'try', confidence: 'high', reason: null })).not.toMatch(/^Looks like /);
    const review = reviewLift(FIXTURE_CLIPS.noisySquat().frames, 'squat');
    expect(review.checks.every(c => c.cue === null && c.seen.includes(POSE_COPY.withheld[c.reason!]))).toBe(true);
  });

  test('low-confidence ratios say "can’t tell" and never a direction', () => {
    const result = estimateProportions(FIXTURE_STILLS.noisyFront(), FIXTURE_STILLS.noisySide(), 175);
    for (const ratio of Object.values(result.ratios)) expect(describeRatio(ratio)).toBe(POSE_COPY.scan.lowConfidence);
  });

  test('every check has a cue only for its own lifts', () => {
    const used = new Set(Object.values(LIFT_CHECKS).flat());
    expect([...used].sort()).toEqual(Object.keys(POSE_COPY.checks).sort());
  });
});

describe('privacy: no network or storage anywhere in src/pose', () => {
  test('no module reaches the network, storage or anything outside the directory', () => {
    for (const name of fs.readdirSync(POSE_DIR).filter(n => n.endsWith('.ts'))) {
      const source = fs.readFileSync(path.join(POSE_DIR, name), 'utf8');
      expect({ name, hits: source.match(/\bfetch\b|XMLHttpRequest|WebSocket|EventSource|sendBeacon|AsyncStorage|SecureStore|localStorage|indexedDB|expo-file-system/g) })
        .toEqual({ name, hits: null });
      const imports = [...source.matchAll(/from\s+'([^']+)'/g)].map(m => m[1]);
      expect({ name, outside: imports.filter(spec => !spec!.startsWith('./')) }).toEqual({ name, outside: [] });
    }
  });

  test('analysing every fixture makes no network call', async () => {
    // tests/renderer/setup.ts replaces fetch with a spy that throws; a call would fail this test.
    producedStrings();
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });
});
