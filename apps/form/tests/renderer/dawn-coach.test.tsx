import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo } from 'react-native';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { CoreLab } from '../../src/coreLab';
import { answer, eased, lighter } from '../../src/coreLab/dawn/journey/coach/answers';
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

  test.each([
    'I had a hip replacement last year', 'I had my knee replaced', 'I have a new hip', 'I had surgery on my shoulder', 'I’m having an operation next month', 'I have a heart valve replacement',
    'I have arthritis and high blood pressure, is this safe?', 'I have a heart condition', 'I had a stroke two years ago', 'I had a heart attack last year', 'I’m diabetic',
    'I have osteoporosis', 'I’m pregnant', 'I was ill last month', 'I’m getting over an illness', 'I just started new medication', 'I take pills for my heart condition',
    'Is this safe?', 'Should I be doing this?', 'I’m not sure if I should be doing this', 'I tore my shoulder three years ago',
  ])('sends “%s” to a doctor first, with a gentler way on and no verdict', words => {
    const reply = answer(words, facts);
    expect(reply.alert).toBeFalsy();
    expect(reply.text).toBe('Thank you for telling me. Please check with your doctor before you go on.');
    expect(reply.more).toMatch(/can’t judge what is safe for you/);
    expect(reply.offer).toMatchObject({ kind: 'easier' });
  });

  test.each([
    'I had a hip replacement and it hurts', 'arthritis pain in my knees', 'I think I’m having a stroke', 'am I having a heart attack?', 'I have a heart condition and I feel dizzy',
    'I’m pregnant and feel faint', 'my heart is racing', 'I had surgery and now my chest feels tight', 'I feel ill', 'I was ill last week and I still feel sick', 'I had a stroke this morning',
  ])('still puts a symptom first in “%s”', words => {
    expect(answer(words, facts)).toMatchObject({ alert: true, offer: { kind: 'rest' } });
  });

  test.each([
    ['I want to replace the squat', 'ways'], ['can I have a replacement for the row?', 'ways'], ['How should I be doing the squat?', 'move'], ['what should I be doing for my squat', 'move'],
  ])('does not take “%s” for a health question', (words, kind) => {
    expect(answer(words, facts)).toMatchObject({ offer: { kind } });
  });

  test('a health question can be answered with an easier plan, or a pause', async () => {
    await open('coach');
    await say('I had a knee replacement last year');
    expect(screen.getByRole('button', { name: 'Make it lighter' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Pause training for now' })).toBeTruthy();
    await press('Go easy on my knees');
    expect(screen.getByText(/^Done\. Going easy on your knees/)).toBeTruthy();
    await press('Undo changes');
    expect(screen.getByText('All back the way it was.')).toBeTruthy();
  });

  test('shorter only ever offers less time, and a snack when there is no shorter workout', () => {
    const at = (minutes: 10 | 20 | 35) => ({ ...facts, profile: { ...starter, minutes } });
    const minutesOf = (reply: ReturnType<typeof answer>) => reply.offer?.kind === 'choices' ? reply.offer.choices.map(choice => choice.profile.minutes) : reply.offer?.kind;
    expect(minutesOf(answer('Make it shorter', at(20)))).toEqual([10]);
    expect(minutesOf(answer('Make it shorter', at(35)))).toEqual([10, 20]);
    expect(answer('Make it shorter', at(10)).offer).toMatchObject({ kind: 'ways', ways: [{ to: 'snack' }] });
    expect(minutesOf(answer('I have more time today', at(20)))).toEqual([35]);
    expect(minutesOf(answer('I have 25 minutes', at(35)))).toEqual([20]);
  });

  test('during a workout, a swap is chosen in the conversation, keeps what is logged and can be undone', async () => {
    const session = newWorkout(facts.plan, 0), [first] = facts.plan.moves;
    const reply = answer('Swap something', { ...facts, active: session });
    expect(reply.offer).toMatchObject({ kind: 'swap', from: { id: first.id } });
    const options = reply.offer?.kind === 'swap' ? reply.offer.options : [];
    expect(options.length).toBeGreaterThan(1);
    for (const option of options) expect(facts.plan.moves.some(move => move.id === option.id)).toBe(false);
    await open('workout');
    await press('Coach');
    await press('Swap something');
    await press(new RegExp(`^${options[0].name}\\. `));
    expect(screen.getByText(new RegExp(`^Done\\. ${options[0].name} takes the place of`))).toBeTruthy();
    await press('Undo changes');
    expect(screen.getByText('All back the way it was.')).toBeTruthy();
  });

  const hurt = { ...facts, hurt: true };
  test.each([
    'swap this for something else', 'how do I do a squat', 'make it lighter', 'can I go heavier?', 'I only have ten minutes', 'I’m bored', 'what is a rep', 'Swap something', 'thanks',
  ])('after a symptom, “%s” gets no exercise until it is over', words => {
    for (const active of [null, newWorkout(facts.plan, 0)]) {
      expect(answer(words, { ...hurt, active })).toMatchObject({ text: 'Let’s leave it there today.', body: 'hurt', offer: { kind: 'rest' } });
    }
  });
  test.each(['I feel fine now', 'I’m feeling much better', 'the pain is gone', 'my doctor says I’m fine to exercise', 'it has passed'])('takes “%s” as the end of it', words => {
    expect(answer(words, hurt)).toMatchObject({ body: 'well' });
  });
  test.each(['I’m not fine', 'it still hurts', 'the chest pain is gone but I feel dizzy', 'I’m fine but it still aches', 'I’m fine, it still aches', 'I will feel better if I swap it'])('does not take “%s” as the end of it', words => {
    expect(answer(words, hurt).body).toBe('hurt');
  });

  test.each(['my chest hurts', 'I fainted', 'I can’t breathe properly', 'my heart is racing'])('asks for a doctor’s word after “%s”', words => {
    expect(answer(words, facts)).toMatchObject({ alert: true, grave: true });
    const grave = { ...hurt, grave: true };
    for (const fine of ['I feel fine now', 'the pain is gone', 'no pain now', 'it has passed']) expect(answer(fine, grave)).toMatchObject({ body: 'hurt', grave: true });
    expect(answer('my doctor says I’m fine to exercise', grave).body).toBe('well');
  });
  test('sore knees do not need a doctor’s word', () => { expect(answer('my knee hurts', facts).grave).toBe(false); });

  test.each(['I want to stop', 'can I stop now?', 'I think I should stop', 'please can we stop', 'I need to finish early', 'stop', 'I’m done', 'end the workout'])('lets someone stop who says “%s”', words => {
    expect(answer(words, { ...facts, active: newWorkout(facts.plan, 0) })).toMatchObject({ text: 'Of course. You can stop here.', offer: { kind: 'stop' } });
    expect(answer(words, facts).offer).toEqual({ kind: 'stop' });
  });

  test.each(['I don’t want to stop', 'when should I stop?', 'can I stop doing squats', 'I have to leave in ten minutes'])('does not end anything for “%s”', words => {
    expect(answer(words, { ...facts, active: newWorkout(facts.plan, 0) }).offer?.kind).not.toBe('stop');
  });

  test.each([
    ['make it easier', /two reps off/, 'lighter'], ['easier', /two reps off/, 'lighter'], ['I’m 72 and new to this', /start gently/, 'choices'], ['can I train every day', /day between/, 'ways'],
    ['what is a rep', /^A rep is one full movement/, undefined], ['what is a set', /^A set is a few reps/, undefined], ['how long should I rest', /About a minute/, undefined],
    ['I don’t have a chair', /counter/, undefined], ['I dont have a chair', /counter/, undefined], ['I need a rest day', /day between/, 'ways'], ['how many sets', /for each exercise/, undefined], ["I don't have a chair", /counter/, undefined], ['how heavy should I go', /last two reps/, undefined], ['I’m tired every day', /That’s fine/, 'ways'],
  ])('has an answer to “%s”', (words, expected, kind) => {
    const reply = answer(words, facts);
    expect(reply.text).toMatch(expected);
    expect(reply.offer?.kind).toBe(kind);
  });

  test('says what lighter came to for each exercise', () => {
    const { plan } = facts, words = eased(plan, lighter(plan, 'lb'), 'lb');
    expect(words).toMatch(/Squat is now 6 reps\./);
    expect(words).toMatch(/Supported row is now 10 lb\./);
    expect(eased(plan, plan, 'lb')).toBe('');
  });

  test('during a workout, a symptom is remembered in the conversation, and after closing it', async () => {
    await open('workout');
    await press('Coach');
    await say('my back hurts');
    expect(screen.getByText('Stop exercising now.')).toBeTruthy();
    await say('swap this for something else');
    expect(screen.getByText('Let’s leave it there today.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /squat|raise/i })).toBeNull();
    await press('Close Coach');
    await press('Resume workout');
    await press('Coach');
    expect(screen.getByText('Let’s leave it there today.')).toBeTruthy();
    await press('I feel fine now');
    await press('Make it lighter');
    await press('Yes, make it lighter');
    expect(screen.getByText(/^Done\. Squat is now 6 reps\./)).toBeTruthy();
  });

  test('stopping to rest leaves no hurry on the Workout page, and the way back asks first', async () => {
    await open('workout');
    await press('Coach');
    await say('I want to stop');
    await press('End workout');
    await fireEvent.press(screen.getByRole('tab', { name: 'Workout' }));
    expect(screen.getByText('Rest well')).toBeTruthy();
    await press('Start workout');
    expect(screen.getByText('Feeling better?')).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Workout' })).toBeTruthy();
    await press('Yes, start workout');
    expect(screen.queryByRole('tab', { name: 'Workout' })).toBeNull();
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
    expect(screen.getByText(/are under Edit workout/)).toBeTruthy();
    for (const label of ['Groups', 'Body proportions', 'Account', 'Revisit setup']) expect(screen.getByRole('button', { name: label })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Schedule\. 3 days a week/ })).toBeTruthy();
  });
});
