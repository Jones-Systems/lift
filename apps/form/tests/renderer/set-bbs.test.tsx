// Body scan and proportions: ten takes. The set draws a live 3D person, so its screens run in a browser only. Here: when a
// change may be offered, that everything can be taken back, what may be said, and that the gallery and record agree.
import { describe, expect, test } from '@jest/globals';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CHANGE, CHANGES, fromTape, inWords, lengthProblem, LIFT_FILES, offered, RATIO, reduce, SAMPLE, start, TAPE, verdict, VERSIONS, WORDS } from '../../src/features/sets/bbs/data';
import { parseExercise } from '../../src/features/shared/figure3d/exercise';
import { findGalleryPage } from '../../src/gallery/registry';
import { collectStrings, findProhibitedClaims } from '../../src/pose/copy';

const SET = join(__dirname, '../../src/features/sets/bbs'), RECORD = join(__dirname, '../../../../design/updated/BBS.json');
/** What a version can put on screen: its source without comments, styles and the name of its own color. */
const words = (v: number) => readFileSync(join(SET, `v${v}.tsx`), 'utf8').split('\nconst CSS = `')[0].replace(/^\s*\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');

describe('body proportions set', () => {
  test('a change is offered only when the whole range is past the rule', () => {
    expect(offered(null)).toEqual([]);
    expect(offered(SAMPLE.both)).toEqual(['squat', 'legpress', 'press', 'bench']);
    // Without the side photo the leg range reaches both sides of the line, so nothing about legs is suggested.
    expect(offered(SAMPLE.front)).toEqual(['press', 'bench']);
    expect([verdict(SAMPLE.front, 'legs'), verdict(fromTape({ leg: 80, torso: 52 }), 'legs'), verdict(null, 'legs')]).toEqual(['unknown', 'fine', 'unknown']);
    expect(offered({ ...SAMPLE.both, ratios: { legs: null, arm: null, span: null, frame: null } })).toEqual([]);
  });

  test('typed lengths give a range, and a slip of the hand is caught', () => {
    const built = fromTape({ leg: 88, torso: 48 });
    expect(built.ratios.legs).toEqual([0.53, 0.56]);
    expect(built.ratios.arm).toBeNull();
    expect(inWords('legs', built.ratios.legs!)).toBe('For every 100 cm of legs, about 53 to 56 cm of torso.');
    expect(lengthProblem('880', 'cm')).toMatch(/Check the number/);
    expect(lengthProblem('4.8', 'cm')).toMatch(/inches/);
    expect(lengthProblem('abc', 'cm')).toMatch(/number/);
    expect(lengthProblem('34,5', 'in')).toBeNull();
  });

  test('measuring changes nothing by itself, and deleting can be undone with or without the settings', () => {
    const measured = reduce(start(), { type: 'measure', built: SAMPLE.both });
    expect(measured.using).toEqual([]);
    const using = reduce(measured, { type: 'use', id: 'squat' });
    const kept = reduce(using, { type: 'delete', settings: false }), cleared = reduce(using, { type: 'delete', settings: true });
    expect([kept.built, kept.using]).toEqual([null, ['squat']]);
    expect([cleared.built, cleared.using]).toEqual([null, []]);
    for (const s of [kept, cleared]) expect(reduce(s, { type: 'undo-delete' })).toMatchObject({ built: SAMPLE.both, using: ['squat'] });
  });

  test('every position the 3D person takes is one the engine accepts', () => {
    for (const [id, raw] of Object.entries(LIFT_FILES)) {
      const parsed = parseExercise(raw);
      expect([id, parsed.ok ? [] : parsed.errors]).toEqual([id, []]);
    }
  });

  test('no version claims what a photo cannot support, raises its voice or makes a sound', () => {
    // The one sentence that names what photos can't show has to use the words it rules out.
    const { cant, ...rest } = WORDS;
    expect(cant).toMatch(/can’t show posture, hip level or bone length/);
    expect(collectStrings([rest, CHANGE, RATIO, TAPE]).flatMap(findProhibitedClaims)).toEqual([]);
    for (const { v } of VERSIONS) {
      expect([v, findProhibitedClaims(words(v))]).toEqual([v, []]);
      expect(words(v)).not.toMatch(/[A-Za-z’]!(\s|<|'|")/);
      expect(words(v)).not.toMatch(/speechSynthesis|AudioContext|new Audio|<audio|<video/);
      expect([v, /<Sample\b/.test(words(v)), /<Shoot\b/.test(words(v)), /<Tape\b|lengthProblem/.test(words(v)), /<Forget\b|Delete answers/.test(words(v))]).toEqual([v, true, true, true, true]);
    }
    expect(CHANGES.every((id) => CHANGE[id].before !== CHANGE[id].after)).toBe(true);
  });

  test('the gallery and the design record name the same versions', () => {
    expect(findGalleryPage('set-bbs')?.title).toBe('Body scan and proportions: ten takes');
    // A checkout without the design folder still runs the rest.
    if (!existsSync(RECORD)) return;
    const record = JSON.parse(readFileSync(RECORD, 'utf8')) as { screens: { title: string; path: string }[]; changes: string[] };
    expect(record.screens.map((s) => s.title)).toEqual(VERSIONS.map((x) => x.title));
    expect(record.screens.map((s) => s.path)).toEqual(VERSIONS.map((x) => `?gallery=1&page=set-bbs&chrome=0&v=${x.v}`));
    expect(record.changes).toHaveLength(VERSIONS.length);
  });
});
