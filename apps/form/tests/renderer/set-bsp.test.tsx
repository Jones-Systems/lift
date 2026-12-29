// Sore spots, ten takes: warning signs come first in every version, counts come only from the notes, old answers can be
// changed and taken back, and nothing on any screen names a condition or promises a result.
import React from 'react';
import { afterEach, describe, expect, jest, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { SoreSpotsSet } from '../../src/features/sets/bsp';
import { badSpells, gettingWorse, initialData, planCount, quietRun, sameDays, sameDaysLine, SIGNS, signsIn, summary, type Day } from '../../src/features/sets/bsp/model';
import { VERSIONS } from '../../src/features/sets/bsp/versions';

jest.mock('expo-font', () => ({ ...(jest.requireActual('expo-font') as object), useFonts: () => [true, null] }));
afterEach(async () => { await cleanup(); });
const days = () => initialData().spots[0].days;
const said = () => JSON.stringify(screen.toJSON());

describe('the rules', () => {
  test('a warning sign in someone’s own words is found, and a plain "no" is not one', () => {
    expect(signsIn('my chest feels tight')).toContain('chest');
    expect(signsIn('I fell on the ice and it is swollen')).toEqual(['fall', 'swelling']);
    expect(signsIn('pins and needles in my foot')).toEqual(['numb']);
    expect(signsIn('it keeps getting worse')).toEqual(['spreading']);
    expect(signsIn('sore on the stairs, no swelling')).toEqual([]);
    expect(signsIn('fine on the stairs, ached after kneeling')).toEqual([]);
  });

  test('shared days are counted, and too few say nothing', () => {
    expect(sameDays(days(), 'lunges')).toMatchObject({ hits: 4, of: 4, otherHits: 1, otherOf: 17, enough: true });
    expect(sameDaysLine(days(), 'drives')).toBe('Only 2 long drives so far. Too few to say anything.');
    const changed = days(); changed[5].level = 0;
    expect(sameDays(changed, 'lunges').hits).toBe(3);
  });

  test('quiet days, worsening and the plan are read from the notes', () => {
    expect(quietRun(days())).toBe(3);
    const note = (level: 0 | 1 | 2): Day => ({ level, follow: {} });
    expect(gettingWorse([note(0), note(1), note(2)])).toBe(true);
    expect(gettingWorse([note(2), note(1), note(2)])).toBe(false);
    expect(planCount(initialData().changes)).toEqual({ all: 14, usual: 11, eased: 2, out: 1 });
  });

  test('the page for an appointment follows the notes and never names a condition or a cause', () => {
    const text = summary(initialData()).map((p) => p.text).join(' ');
    expect(text).toContain('noticed on 2 of 7');
    expect(text).toContain('Operation in March 2014');
    expect(text).not.toMatch(/because|caused|arthritis|tend[io]n|tear|sprain|inflam|heal|cure/i);
  });
});

describe('looking back', () => {
  test('bad spells are found with how long they lasted and what came after', () => {
    expect(badSpells(days()).map((x) => [x.start, x.lasted])).toEqual([[0, 2], [5, 1], [8, 1], [12, 1]]);
  });
});

describe('the ten versions', () => {
  test.each(VERSIONS.map((v, i) => [i + 1, v.title] as const))('version %i opens, and noting something new asks about warning signs first', async (n) => {
    await render(<SoreSpotsSet version={n} state="home" />);
    expect(screen.getByTestId(`bsp-v${n}`)).toBeTruthy();
    expect(said()).not.toMatch(/arthritis|tendin|sprain|will heal|guarantee|!"/i);
    await cleanup();
    await render(<SoreSpotsSet version={n} state="warning" />);
    expect(screen.getByTestId('bsp-see-someone')).toBeTruthy();
    if (n === 2) return;
    await cleanup();
    await render(<SoreSpotsSet version={n} state="new" />);
    if (n === 9) await fireEvent.press(screen.getByTestId('v9-move-Back-squat'));
    for (const sign of SIGNS) expect(screen.getByTestId(`bsp-sign-${sign.id}`)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('bsp-sign-chest'));
    expect(screen.getByText('Call for emergency help now')).toBeTruthy();
    expect(screen.getByTestId('bsp-call')).toBeTruthy();
  });

  test('an answer from weeks ago can be changed, and taken back', async () => {
    await render(<SoreSpotsSet version={6} state="story" />);
    await fireEvent.press(screen.getByTestId('v6-before'));
    await fireEvent.press(screen.getByTestId('v6-day-8'));
    await fireEvent.press(screen.getByTestId('bsp-level-0'));
    await fireEvent.press(screen.getByTestId('bsp-close'));
    expect(said()).toContain('It was quiet on 1 of 7 days');
    await fireEvent.press(screen.getByTestId('bsp-undo'));
    expect(said()).toContain('It was there every day and got in the way twice');
  });

  test('words typed to Coach that hold a warning sign go straight to help', async () => {
    await render(<SoreSpotsSet version={3} state="home" />);
    await fireEvent.changeText(screen.getByTestId('v3-say'), 'my leg went numb this morning');
    await fireEvent.press(screen.getByTestId('v3-say-send'));
    expect(screen.getByTestId('bsp-see-someone')).toBeTruthy();
  });

  test('a bad spell that outlasts the others says to see someone', async () => {
    await render(<SoreSpotsSet version={7} state="later" />);
    expect(screen.getByText(/Day three/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('v7-today-2'));
    expect(screen.getByText(/a reason to see someone/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('bsp-undo'));
    await fireEvent.press(screen.getByTestId('v7-today-1'));
    expect(screen.queryByText(/a reason to see someone/)).toBeNull();
  });

  test('feeling it sooner in a movement than before points to someone', async () => {
    await render(<SoreSpotsSet version={10} state="home" />);
    expect(screen.queryByTestId('v10-sooner')).toBeNull();
    await fireEvent.press(screen.getByTestId('v10-lift-reverse-lunge'));
    await fireEvent.press(screen.getByTestId('v10-sooner'));
    expect(screen.getByTestId('bsp-see-someone')).toBeTruthy();
  });

  test('a mark in a movement is kept, can stop the plan short, and can be taken back', async () => {
    await render(<SoreSpotsSet version={10} state="new" />);
    await fireEvent.press(screen.getByTestId('bsp-none'));
    await fireEvent.press(screen.getByTestId('v10-noticed'));
    expect(said()).toContain('marked at 70%');
    await fireEvent.press(screen.getByTestId('v10-stop'));
    expect(said()).toContain('Your plan stops at ');
    await fireEvent.press(screen.getByTestId('bsp-undo'));
    expect(said()).not.toContain('marked at 70%');
  });

  test('a suggested change waits for a yes, and can be put back', async () => {
    await render(<SoreSpotsSet version={9} state="home" />);
    expect(said()).toContain('"11"');
    await fireEvent.press(screen.getByTestId('v9-use'));
    expect(said()).toContain('"10"');
    await fireEvent.press(screen.getByTestId('bsp-undo'));
    expect(said()).toContain('"11"');
  });
});
