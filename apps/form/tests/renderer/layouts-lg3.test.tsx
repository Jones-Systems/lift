// The ten full-screen color versions: each one goes from today to done, a saved set can be taken back, and every color stays
// light with readable words. The live 3D person needs WebGL, so a still picture stands in here.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, describe, expect, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { LayoutsLg3Page } from '../../src/features/layouts/lg3/LayoutsLg3Page';
import { launch, reducer } from '../../src/features/layouts/lg3/model';
import { bright, calm } from '../../src/features/layouts/lg3/tokens';
import { versions } from '../../src/features/layouts/lg3/versions';

afterEach(async () => { await cleanup(); });
const light = (hex: string) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a: string, b: string) => { const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };

describe('full-screen color layouts', () => {
  test.each(versions.map((v, i) => [v.title, i + 1] as const))('%s goes from today to done', async (_, version) => {
    await render(<LayoutsLg3Page version={version} state="today" />);
    let taps = 0;
    while (!screen.queryByText('Back to today') && taps < 40) { await fireEvent.press(screen.queryByTestId('lg3-save') ?? screen.getByTestId('lg3-main')); taps += 1; }
    expect(screen.getByText('Back to today')).toBeTruthy();
    expect(taps).toBeGreaterThan(12);
  });

  test('Undo beside a saved set goes back to that set', async () => {
    await render(<LayoutsLg3Page version={4} state="work" />);
    await fireEvent.press(screen.getByTestId('lg3-main'));
    expect(screen.getByText('Saved 8 × 8 kg')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('lg3-undo'));
    expect(screen.getByText('Working')).toBeTruthy();
  });

  test('stopping early keeps the sets that were saved, and a set can be put right in the rest', () => {
    const rest = reducer(launch('rest'), { type: 'step', what: 'reps', by: -1 });
    expect(rest.log).toEqual([{ move: 'reverse-lunge', set: 0, reps: 7, kg: 8 }]);
    expect(reducer(rest, { type: 'finish' })).toMatchObject({ phase: 'done', log: rest.log });
  });

  test('every state is a light color with words at 4.5:1 or better', () => {
    for (const set of [calm, bright]) for (const tone of Object.values(set)) {
      expect(light(tone.bg)).toBeGreaterThan(0.6);
      for (const words of [tone.fg, tone.soft]) expect(contrast(words, tone.bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(tone.onAct, tone.act)).toBeGreaterThanOrEqual(4.5);
    }
  });
});
