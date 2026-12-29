// Ten takes on onboarding into membership: both answers to membership land in the same app, a warning sign holds the workout,
// and what a person says changes the plan and can be taken back. The live 3D person needs WebGL and is not drawn here.
import React from 'react';
import { afterEach, describe, expect, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { SheetHost } from '../../src/features/sets/mob/common';
import { Look } from '../../src/features/sets/mob/kit';
import { VERSIONS } from '../../src/features/sets/mob/SetMob';
import { fit } from '../../src/features/sets/mob/v10';
import { dropOne, keepOne, match } from '../../src/features/sets/mob/v2';
import { answersFrom, understand } from '../../src/features/sets/mob/v5';
import { additions, readRoutine } from '../../src/features/sets/mob/v8';
import { span } from '../../src/features/sets/mob/v9';
import { NOTHING, planOf, warns } from '../../src/features/sets/mob/flow';
import { MotionProvider } from '../../src/features/shared/motionProvider';

afterEach(async () => { await cleanup(); });
const press = async (...ids: string[]) => { for (const id of ids) await fireEvent.press(screen.getByTestId(id)); };
const show = async (v: number, state?: string) => {
  const { View, style } = VERSIONS[v - 1];
  await render(<MotionProvider reduceMotion><Look name={style} scale={1}><SheetHost><View state={state} /></SheetHost></Look></MotionProvider>);
};

describe('onboarding into membership', () => {
  test.each(VERSIONS.map((x, i) => [i + 1, x.title] as const))('%i lands in the app after "not now" and after a purchase', async (v) => {
    await show(v, 'member');
    for (const id of ['restore', 'terms', 'not-now']) expect(screen.getByTestId(id)).toBeTruthy();
    expect(screen.getAllByText('Sample prices').length).toBeGreaterThan(0);
    await press('not-now');
    expect(screen.getByTestId('tab-today')).toBeTruthy();
    expect(screen.queryByTestId('buy')).toBeNull();
    await cleanup();

    await show(v, 'member');
    await press('buy', 'apple-no');
    expect(screen.getByText(/Nothing was bought or charged/)).toBeTruthy();
    await press('buy', 'apple-yes');
    expect(screen.getByTestId('tab-today')).toBeTruthy();
  });

  test.each(VERSIONS.map((_, i) => [i + 1] as const))('%i holds the workout after a warning sign, and still lets people look around', async (v) => {
    await show(v, 'stop');
    expect(screen.getByText('Talk to someone first.')).toBeTruthy();
    await press('look');
    expect(screen.queryByTestId('log')).toBeNull();
  });

  test('a question only changes the plan once the person says it is theirs, and Undo takes it back', async () => {
    await show(2);
    await press('ask-knees', 'thats-me', 'undo', 'thats-me', 'enough');
    expect(screen.getByText('High seat stand')).toBeTruthy();
    const later = { ...keepOne(NOTHING, [], 'knees').a, days: 3 as const };
    expect(dropOne(later, ['knees'], 'knees')).toEqual({ a: { ...NOTHING, days: 3 }, x: { mine: [] } });
    expect(keepOne(NOTHING, ['look'], 'train').x.mine).toEqual(['train']);
    expect([match('How much is it?'), match('Why does my knee hurt?'), match('How long until I see results?')]).toEqual(['cost', null, null]);
  });

  test('a warning sign in someone’s own words comes before anything else in them', async () => {
    expect(['I get chest pain when I train', 'Dizzy on stairs', 'Out of breath at the gym', 'How heavy should my chest press be?'].map(warns)).toEqual([0, 1, 2, null]);
    await show(2);
    await fireEvent.changeText(screen.getByTestId('own-question'), 'I get chest pain when I train');
    await press('own-send');
    expect(screen.getByText('Talk to someone first.')).toBeTruthy();
  });

  test('a workout starts from the weight in the routine, and the person changes it', async () => {
    await show(8, 'today');
    await press('start-workout');
    expect(screen.getByTestId('weight').props.value).toBe('185');
    await press('heavier', 'log');
    expect(screen.getByTestId('weight').props.value).toBe('190');
    expect(screen.getByText('Set 2 of 3')).toBeTruthy();
  });

  test('one imported lift stays singular on the finish screen and Today', async () => {
    await show(8);
    await fireEvent.changeText(screen.getByTestId('routine'), 'Bench press 4x6 50 kg');
    await press('bring-next', 'read-next', 'health-clear', 'not-now', 'start-workout', 'log', 'log', 'log', 'log');
    expect(screen.getByText(/^1 movement, 4 sets\./)).toBeTruthy();
    await press('workout-done');
    expect(screen.getByText('movement')).toBeTruthy();
  });

  test.each([1, 2])('every day of a short plan has a movement (shorten taps: %i)', async (count) => {
    await show(10, 'pattern');
    for (let i = 0; i < count; i++) await press('shorter');
    await press('pattern-yes');
    expect(screen.getByText(/^Legs.*?, a little more$/)).toBeTruthy();
  });

  test('words, a routine, minutes and a time are read the way they were meant', () => {
    const words = understand('My knees grumble. Two mornings a week would suit me, at home.');
    expect(answersFrom(words, [])).toMatchObject({ days: 2, place: 'home', care: ['knees'], minutes: null });
    expect(answersFrom(words, ['at home'])).toMatchObject({ place: null });
    const lines = readRoutine('Bench press 4x6 135\nWalk most days\nBB thing 3x10 95');
    expect(lines.map((l) => [l.kind, l.sets, l.lb])).toEqual([['lift', 4, 135], ['life', 0, null], ['unknown', 3, 95]]);
    expect(additions(lines, NOTHING).map((m) => m.slot)).toEqual(['pull', 'hinge', 'step']);
    for (const minutes of [5, 10, 20, 35, 50]) { const day = fit(minutes, 'home', 'usual', null); expect(day.warm + day.each.reduce((a, b) => a + b, 0)).toBe(minutes); }
    expect([span(450, 20), span(690, 45)]).toEqual(['7:30 to 7:50 am', '11:30 am to 12:15 pm']);
    expect(planOf({ ...NOTHING, minutes: 10 })).toHaveLength(3);
  });
});
