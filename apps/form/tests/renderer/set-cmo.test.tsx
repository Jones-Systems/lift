// Only the parts I use (gallery page set-cmo): turning a part off keeps what it saved, turning one on asks for nothing by
// itself, and every version keeps Start and the three fixed tabs whatever is on or off.
import React from 'react';
import { afterEach, describe, expect, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { FormApp } from '../../src/features/sets/cmo/app';
import { VERSIONS } from '../../src/features/sets/cmo/CmoPage';
import { EVERYTHING, hear, NORMAL, NOTHING, noticesAWeek, reduce, start, tabsOf } from '../../src/features/sets/cmo/model';
import { shared } from '../../src/features/sets/cmo/shared';

afterEach(async () => { await cleanup(); });

describe('the rules', () => {
  test('off keeps what is saved, stops the notices, and Undo brings the part back', () => {
    const off = reduce(start(), { type: 'set', part: 'snacks', level: 'off' });
    expect(off.deleted).toEqual([]);
    expect(noticesAWeek(start()) - noticesAWeek(off)).toBe(5);
    expect(reduce(off, { type: 'undo' }).level).toEqual(NORMAL);
  });

  test('quiet keeps the part and sends nothing', () => {
    const quiet = reduce(start(), { type: 'set', part: 'coach', level: 'quiet' });
    expect(tabsOf(quiet.level)).toContain('coach');
    expect(noticesAWeek(quiet)).toBe(noticesAWeek(start()) - 1);
  });

  test('turning things on never answers for the person, and Community waits for its invitation', () => {
    const s = start(NOTHING, { notices: 'unasked' }), all = reduce(s, { type: 'all', level: EVERYTHING, text: 'All on.' });
    expect(all.access).toEqual(s.access);
    expect(all.level.community).toBe('off');
    expect(noticesAWeek(all)).toBe(0);
    const joined = reduce(all, { type: 'answer', need: 'invite', answer: 'yes' });
    expect(joined.level.community).toBe('off');
    expect(reduce(joined, { type: 'set', part: 'community', level: 'on' }).level.community).toBe('on');
  });

  test('a sentence says which word it used, and words with no part change nothing', () => {
    expect(hear('I lift twice a week and talk to nobody').map((h) => [h.part, h.level, h.because])).toEqual([['coach', 'off', 'talk'], ['community', 'off', 'nobody']]);
    expect(hear('Only the workout').every((h) => h.level === 'off')).toBe(true);
    expect(hear('I want to write down what I eat')).toEqual([{ part: 'food', level: 'on', because: 'eat' }]);
    expect(hear('Make it nicer')).toEqual([]);
  });
});

describe('the ten versions', () => {
  test('stopping a part from its line counts the week to come down, and Undo counts it back', async () => {
    await render(<FormApp version={VERSIONS[2]} shared={shared} state="change" scale={1} calm />);
    await fireEvent.press(screen.getByTestId('cmo-line-snacks-was-0'));
    await fireEvent.press(screen.getByTestId('cmo-stop'));
    expect(screen.getByTestId('cmo-next')).toHaveTextContent('Next week: 4 times at most.');
    await fireEvent.press(screen.getByTestId('cmo-undo'));
    expect(screen.getByTestId('cmo-next')).toHaveTextContent('Stop any of it from its own line.');
  });

  test('lifting days can hold only the workout while the other days keep their parts', async () => {
    await render(<FormApp version={VERSIONS[7]} shared={shared} state="start" scale={1} calm />);
    expect(screen.getByTestId('cmo-piece-food')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('cmo-days'));
    await fireEvent.press(screen.getByTestId('cmo-clear'));
    await fireEvent.press(screen.getByTestId('cmo-tab-today'));
    expect(screen.queryByTestId('cmo-piece-food')).toBeNull();
    expect(screen.queryByTestId('cmo-tab-coach')).toBeNull();
    await fireEvent.press(screen.getByTestId('cmo-day-2'));
    expect(screen.getByTestId('cmo-piece-food')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('cmo-undo'));
    expect(screen.getByTestId('cmo-tab-coach')).toBeTruthy();
  });

  test('there are ten, four standard, three refined and three clinical', () => {
    expect(VERSIONS.map((v) => v.n)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(VERSIONS.map((v) => v.skin)).toEqual([...Array(4).fill('standard'), ...Array(3).fill('refined'), ...Array(3).fill('clinical')]);
  });

  test.each(VERSIONS.map((v) => [v.title, v] as const))('%s keeps Start and the fixed tabs with everything off and everything on', async (_title, version) => {
    for (const state of ['off', 'all']) {
      await render(<FormApp version={version} shared={shared} state={state} scale={1} calm />);
      for (const tab of ['today', 'workout', 'history']) expect(screen.getByTestId(`cmo-tab-${tab}`)).toBeTruthy();
      await fireEvent.press(screen.getByTestId('cmo-tab-today'));
      expect(screen.getByTestId('cmo-start')).toBeTruthy();
      expect(screen.queryByTestId('cmo-question')).toBeNull();
      expect(!!screen.queryByTestId('cmo-tab-coach')).toBe(state === 'all');
      await cleanup();
    }
  });
});
