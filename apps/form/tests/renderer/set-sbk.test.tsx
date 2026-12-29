// Coming back after a break, ten takes: every take opens at every named moment, says nothing that scolds, keeps workouts from
// starting by themselves, and sends illness and pain to a person. The live 3D body needs WebGL and is not drawn here.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { Take, VERSIONS } from '../../src/features/sets/sbk';
import { FIGURE_MOVES } from '../../src/features/sets/sbk/figure/moves';
import { answer, bigStep, lift, lighter, needsCare, pushBack, startSearch, weekNames, yearOf } from '../../src/features/sets/sbk/model';
import { parseExercise } from '../../src/features/shared/figure3d/exercise';
import { findGalleryPage } from '../../src/gallery/registry';

jest.mock('expo-font', () => ({ useFonts: () => [true, null] }));
afterEach(async () => { await cleanup(); });
const SCOLDS = /\b(missed|lost|behind|back on track|catch up|streak)\b/i;
const spoken = (node: unknown): string => (typeof node === 'string' ? node : Array.isArray(node) ? node.map(spoken).join(' ') : node && typeof node === 'object' ? spoken((node as { children?: unknown }).children) : '');

describe('the ten takes', () => {
  test('there are ten, four standard, three refined and three clinical, on one registered page', () => {
    expect(VERSIONS.map((v) => v.skin)).toEqual([...Array(4).fill('standard'), ...Array(3).fill('refined'), ...Array(3).fill('clinical')]);
    expect(findGalleryPage('set-sbk')?.title).toBe('Coming back after a break');
  });

  test.each(VERSIONS.map((v) => [v.title, v] as const))('%s opens at every moment without scolding or a running workout', async (_title, version) => {
    for (const start of version.states) for (const scale of [1, 1.94]) {
      await render(<Take version={version} start={start} motion="reduced" scale={scale} />);
      const words = spoken(screen.toJSON());
      expect(words.length).toBeGreaterThan(40);
      expect(words).not.toMatch(SCOLDS);
      expect(words).not.toContain('!');
      if (start === 'care') expect(words).toMatch(/doctor or physiotherapist/);
      if (start !== 'lifting' && start !== 'found') expect(screen.queryByTestId('sbk-log')).toBeNull();
      await cleanup();
    }
  });

  test('no screen in the source scolds either, including those reached only by tapping', () => {
    const dir = join(__dirname, '../../src/features/sets/sbk');
    for (const file of readdirSync(dir).filter((f) => f.endsWith('.tsx'))) for (const line of readFileSync(join(dir, file), 'utf8').split('\n')) if (!line.trim().startsWith('//')) expect(line).not.toMatch(SCOLDS);
  });

  test('holding a plan offers no workout and no date', async () => {
    await render(<Take version={VERSIONS[0]} start="care" motion="reduced" />);
    await fireEvent.press(screen.getByTestId('sbk-hold'));
    expect(spoken(screen.toJSON())).toMatch(/There is no end date/);
    expect(screen.queryByTestId('sbk-start')).toBeNull();
  });

  test('typing about pain or illness opens "see someone first" and is not repeated', async () => {
    await render(<Take version={VERSIONS[6]} motion="reduced" />);
    await fireEvent.changeText(screen.getByTestId('sbk-ask'), 'I had surgery in November');
    await fireEvent.press(screen.getByTestId('sbk-ask-send'));
    expect(spoken(screen.toJSON())).toMatch(/See someone first/);
    expect(spoken(screen.toJSON())).not.toMatch(/surgery in November/);
  });
});

describe('the rules under them', () => {
  test('a lighter weight exists on the rack and never goes under one step', () => {
    expect(lighter(lift('squat'), 0.7)).toBe(14); expect(lighter(lift('hinge'), 0.7)).toBe(27.5); expect(lighter(lift('press'), 0.05)).toBe(1);
    expect(lighter(lift('pushup'), 0.5)).toBeNull(); expect(lighter(lift('squat'), 1)).toBe(20);
  });

  test('the first set search always settles, between a step and the last weight', () => {
    for (const id of ['squat', 'row', 'press'] as const) for (const heaviest of [0, 2, 5, 9, 12, 16, 20, 99]) {
      const l = lift(id); let s = startSearch(l), n = 0;
      while (s.found === null) { s = answer(l, s, s.kg <= heaviest ? 'easy' : 'heavy'); n += 1; expect(n).toBeLessThan(9); }
      expect(s.found).toBeGreaterThanOrEqual(l.step); expect(s.found).toBeLessThanOrEqual(l.kg!);
      if (heaviest >= l.step) expect(s.found).toBeLessThanOrEqual(Math.max(heaviest, l.step));
    }
  });

  test('time away takes no number and adds nothing to the weeks after it', () => {
    expect(weekNames([70, 0, 0, 90], 15)).toEqual([15, null, null, 16]);
    expect(pushBack([70, 80, 90, 100, 100, 100], 0)).toEqual([0, 70, 80, 90, 100, 100]);
    expect(bigStep([100, 0, 100, 100])).toBe(2); expect(bigStep([70, 80, 90, 100])).toBe(-1);
    expect(yearOf('five-weeks').filter((w) => w.week).at(-1)?.week).toBe(14);
  });

  test('words about illness, pain and treatment are caught, and everyday reasons are not', () => {
    for (const text of ['chest pain', 'I feel dizzy', 'my back is sore', 'after an operation', 'I was ill', 'bad headaches', 'my knee aches', 'a broken wrist']) expect(needsCare(text)).toBe(true);
    for (const text of ['I was travelling', 'too much work', 'looking after my father', 'still at home', 'painting the house', 'a new teacher', 'I reached the end', 'teaching abroad', 'two weeks at beaches']) expect(needsCare(text)).toBe(false);
  });

  test('every movement the figure shows is a valid file without equipment', () => {
    for (const file of Object.values(FIGURE_MOVES)) { const parsed = parseExercise(JSON.parse(JSON.stringify(file))); expect(parsed).toMatchObject({ ok: true, exercise: { load: { kind: 'none' } } }); }
  });
});
