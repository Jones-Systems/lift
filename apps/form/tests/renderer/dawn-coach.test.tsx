import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo } from 'react-native';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { CoreLab } from '../../src/coreLab';
import { answer, lighter } from '../../src/coreLab/dawn/journey/coach/answers';
import { planFor, targetsOf } from '../../src/coreLab/dawn/journey/model';
import { newWorkout, starter } from '../../src/coreLab/demoStore';
import * as motion from '../../src/features/shared/motion';

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name, disabled: false }));
const pick = (name: string | RegExp) => fireEvent.press(screen.getByRole('radio', { name }));
const open = (at: string) => render(<CoreLab launch={{ edition: 'dawn', at: 'today', screen: at, still: true }} />);
const say = async (words: string) => {
  await fireEvent.changeText(screen.getByLabelText('Message to Coach'), words);
  await press('Send');
};
const facts = { profile: starter, plan: planFor('a', starter), active: null };

beforeEach(() => {
  jest.spyOn(motion, 'haptic').mockImplementation(() => undefined);
  jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
});
afterEach(async () => { await cleanup(); });

describe('Dawn Coach', () => {
  test.each([
    'my chest feels tight', 'I feel lightheaded', 'I’m a bit light-headed', 'not feeling well', 'I feel really weird',
    'my back hurts after the row', 'I had to throw up', 'I’m short of breath and in a hurry', 'I nearly passed out', 'sharp pain when I swap legs',
    'I fell over this morning', 'no pain, but my chest feels tight', 'it doesn’t hurt unless I bend', 'I find it hard to breathe when I squat',
  ])('puts safety before any other reading of “%s”', words => {
    const reply = answer(words, facts);
    expect(reply.alert).toBe(true);
    expect(reply.text).toBe('Please don’t exercise right now.');
    expect(reply.more).toMatch(/emergency number/);
    expect(reply.offer).toEqual({ kind: 'rest' });
    expect(reply.next).toEqual([]);
  });

  test.each([
    ['I only have ten minutes', 'choices'], ['the weights are too heavy', 'lighter'], ['how do I do a squat?', 'move'], ['I’m at a hotel', 'choices'],
    ['can I change my days', 'ways'], ['I’m bored of this', 'ways'], ['I can’t do squats', 'ways'], ['swap the squat for something else', 'ways'], ['how do I row?', 'move'],
    ['can I go heavier? these are too easy', 'ways'],
  ])('answers “%s” with something to do', (words, kind) => {
    expect(answer(words, facts)).toMatchObject({ offer: { kind } });
  });

  test.each([
    ['No pain today, feeling great!', /glad/], ['How should I breathe when I squat?', /Breathe out/], ['I want to lose weight', /doctor or a dietitian/],
    ['Should I eat before I exercise?', /doctor or a dietitian/], ['I fell behind this week', /^(?!Please don’t)/],
  ])('does not read “%s” as a symptom or a wish for less', (words, expected) => {
    const reply = answer(words, facts);
    expect(reply.alert).toBeFalsy();
    expect(reply.offer?.kind).not.toBe('lighter');
    expect(reply.text).toMatch(expected);
  });

  test('during a workout, a symptom says to stop first', () => {
    expect(answer('my chest hurts', { ...facts, active: newWorkout(facts.plan, 0) }).text).toBe('Stop exercising now.');
  });

  test('after a symptom it offers rest, and a pause can be ended with the old comfort choice kept', async () => {
    await open('settings');
    await press(/^Go easy on/);
    await pick('Knees');
    await press('Back');
    await fireEvent.press(screen.getByRole('tab', { name: 'Coach' }));
    await press('I have pain or feel unwell');
    expect(screen.queryByRole('button', { name: /snack|lighter|shorter/i })).toBeNull();
    await press('Pause training for now');
    expect(screen.getByText('Training is paused.')).toBeTruthy();
    await say('I feel ready again');
    await press('Resume training');
    expect(screen.getByText('Welcome back. Still going easy on your knees.')).toBeTruthy();
  });

  test('asks before treating a joint as sore, and never as a schedule question', () => {
    expect(answer('my knees are not great', facts).alert).toBeFalsy();
    expect(answer('go easy on my back', facts)).toMatchObject({ offer: { kind: 'choices' } });
    expect(answer('I’m going back to work', facts).text).not.toMatch(/your back/);
  });

  test('always has a text box, sends typed words once and says when it did not follow', async () => {
    await open('coach');
    expect(screen.getByRole('button', { name: 'Send', disabled: true })).toBeTruthy();
    await say('purple elephants');
    expect(screen.getByText('purple elephants')).toBeTruthy();
    expect(screen.getByText(/I’m not sure I followed that/)).toBeTruthy();
    expect(screen.getByLabelText('Message to Coach').props.value).toBe('');
    await press('I have pain or feel unwell');
    expect(screen.getByText('Please don’t exercise right now.')).toBeTruthy();
    expect(screen.getByLabelText('Message to Coach')).toBeTruthy();
  });

  test('a new time changes the plan and undo brings the old one back', async () => {
    await open('coach');
    await press('My time changed');
    await press(/^10 minutes\./);
    expect(screen.getByText(/^Done\. 10 minutes/)).toBeTruthy();
    await press('Undo changes');
    expect(screen.getByText('All back the way it was.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Undo changes' })).toBeNull();
  });

  test('lighter takes a step off every set still to come and leaves logged sets alone', () => {
    const plan = planFor('a', starter);
    const row = plan.moves.find(move => move.weighted)!;
    const session = newWorkout(plan, 0);
    const logged = [{ ...session.entries[0], moveId: row.id }] as typeof session.entries;
    const after = targetsOf(lighter(plan, 'lb', logged).moves.find(move => move.id === row.id)!);
    const before = targetsOf(row);
    expect(after[0]).toEqual(before[0]);
    for (let i = 1; i < before.length; i++) expect(after[i].kg).toBeLessThan(before[i].kg);
  });
});

describe('Dawn Settings', () => {
  test('opens the schedule and each choice, and says where the exercises are edited', async () => {
    await open('settings');
    await press('Equipment. Dumbbells');
    await pick(/^Bodyweight/);
    expect(screen.queryByTestId('settings-sheet')).toBeNull();
    expect(screen.getByRole('button', { name: /^Equipment\. Bodyweight/ })).toBeTruthy();
    await press('Nickname. Alex');
    await fireEvent.changeText(screen.getByLabelText('Nickname, optional'), '  Rowan ');
    await press('Save');
    expect(screen.getByRole('button', { name: 'Nickname. Rowan' })).toBeTruthy();
    expect(screen.getByText(/They’re under Edit workout/)).toBeTruthy();
    for (const label of ['Groups', 'Body proportions', 'Account', 'Revisit setup']) expect(screen.getByRole('button', { name: label })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Schedule\. 3 days a week/ })).toBeTruthy();
  });
});
