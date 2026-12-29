// Movement check by camera: ten takes. The set draws a live 3D person, so its screens run in a browser only. Here: what a
// result may say, that everything can be taken back, and that the gallery and the design record name the same ten.
import { describe, expect, test } from '@jest/globals';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { FULL, LIFT, reaches, reduce, repWords, SAMPLE, seen, start, VERSIONS, WORDS } from '../../src/features/sets/bmc/data';
import { findGalleryPage } from '../../src/gallery/registry';
import { collectStrings, findProhibitedClaims } from '../../src/pose/copy';

const SET = join(__dirname, '../../src/features/sets/bmc'), RECORD = join(__dirname, '../../../../design/updated/BMC.json');
const source = (v: number) => readFileSync(join(SET, `v${v}.tsx`), 'utf8');
/** What a version can put on screen: its source without comments, styles and the name of its own color. */
const words = (v: number) => source(v).split('\nconst CSS = `')[0].replace(/^\s*\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '').replaceAll('ink.clinical', '');

describe('movement check set', () => {
  test('a result names exactly the reps that stop short, and never more', () => {
    expect(seen(SAMPLE.backSet)).toBe('Your hips stop above your knees on reps 3, 4 and 5.');
    expect(seen(SAMPLE.press)).toBe('Your elbows stay a little bent at the top of rep 3.');
    expect(seen(SAMPLE.squatSecond)).toBe('Your hips come down to knee height on all three reps.');
    for (const clip of Object.values(SAMPLE)) {
      const short = reaches(clip).flatMap((ok, i) => (ok ? [] : [i]));
      expect(short).toEqual(clip.reach.flatMap((r, i) => (r < FULL ? [i] : [])));
      if (short.length) expect(seen(clip)).toContain(repWords(short, clip.reach.length));
    }
  });

  test('deleting clips and changing the cue can both be undone', () => {
    const before = start([SAMPLE.backSet, SAMPLE.backPhotos, SAMPLE.backOld], 'Hips down');
    const gone = reduce(before, { type: 'delete', ids: [SAMPLE.backSet.id, SAMPLE.backOld.id] });
    expect(gone.clips).toEqual([SAMPLE.backPhotos]);
    expect(reduce(gone, { type: 'undo-delete' }).clips).toEqual(before.clips);
    const dropped = reduce(before, { type: 'drop-cue' });
    expect(dropped.cue).toBeNull();
    expect(reduce(dropped, { type: 'undo-cue' }).cue).toBe('Hips down');
    expect(reduce(before, { type: 'film', clip: SAMPLE.backSet })).toBe(before);
  });

  test('no version makes a claim a camera cannot support, raises its voice or makes a sound', () => {
    expect(collectStrings([LIFT, WORDS, Object.values(SAMPLE).map(seen)]).flatMap(findProhibitedClaims)).toEqual([]);
    for (let v = 1; v <= 10; v += 1) {
      expect([v, findProhibitedClaims(words(v))]).toEqual([v, []]);
      expect(words(v)).not.toMatch(/[A-Za-z’]!(\s|<|'|")/);
      expect(words(v)).not.toMatch(/speechSynthesis|AudioContext|new Audio|<audio|<video/);
    }
  });

  test('every version that shows a camera result says it is a sample', () => {
    for (const v of [1, 2, 3, 5, 6, 8, 9, 10]) expect(words(v)).toMatch(/<Sample\b/);
  });

  test('the gallery and the design record name the same ten', () => {
    expect(findGalleryPage('set-bmc')?.title).toBe('Movement check by camera: ten takes');
    expect(VERSIONS).toHaveLength(10);
    // A checkout without the design folder still runs the rest.
    if (!existsSync(RECORD)) return;
    const record = JSON.parse(readFileSync(RECORD, 'utf8')) as { screens: { title: string; path: string }[]; changes: string[] };
    expect(record.screens.map((s) => s.title)).toEqual(VERSIONS.map((v) => v.title));
    expect(record.screens.map((s) => s.path)).toEqual(VERSIONS.map((_, i) => `?gallery=1&page=set-bmc&chrome=0&v=${i + 1}`));
    expect(record.changes).toHaveLength(10);
  });
});
