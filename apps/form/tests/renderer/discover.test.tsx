import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { DiscoverRoot } from '../../src/discover';
import { articles } from '../../src/discover/data/articles.generated';
import { clips } from '../../src/discover/figure/clips';
import { movementById, movements, searchMovements } from '../../src/discover/data/movements';
import { notes } from '../../src/discover/data/notes';
import { lookup } from '../../src/discover/data/lookup';
import { addressOf } from '../../src/discover/address';

afterEach(async () => { await cleanup(); });
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('expo-font', () => ({ useFonts: () => [true, null] }));
// The people need a graphics context. Their poses and data are checked below.
jest.mock('../../src/discover/figure/Mover', () => ({ Mover: () => null }));

// The renderer never answers a position question, and a note opens beside the mark that was pressed.
const native: { default: { measureInWindow: jest.Mock } } = jest.requireActual('@react-native/jest-preset/jest/MockNativeMethods');
beforeEach(() => {
  native.default.measureInWindow.mockImplementation(((answer: (x: number, y: number, w: number, h: number) => void) => answer(100, 200, 48, 48)) as never);
});

const open = (query: string) => render(<DiscoverRoot query={new URLSearchParams('calm=1&keep=0&' + query)} />);

describe('movement data', () => {
  it('gives every movement a pose, a cue, a care note and matching neighbours', () => {
    expect(new Set(movements.map(m => m.id)).size).toBe(movements.length);
    for (const item of movements) {
      expect(clips[item.id]).toBeDefined();
      expect(item.cues.length).toBeGreaterThan(0);
      expect(item.care).toBeTruthy();
      if (item.easier) expect(movementById[item.easier.id].harder?.id).toBe(item.id);
      if (item.harder) expect(movementById[item.harder.id].easier?.id).toBe(item.id);
    }
  });
  it('finds movements by everyday words and by what someone has', () => {
    expect(searchMovements(movements, { query: 'chair' })[0].id).toBe('sit-to-stand');
    expect(searchMovements(movements, { gear: 'none' }).every(m => m.gear.length === 0)).toBe(true);
  });
  it('guesses at a slip without offering half the library', () => {
    const found = searchMovements(movements, { query: 'sqat' });
    expect(found.length).toBeLessThan(8);
    expect(found.slice(0, 2).every(m => /squat/i.test(m.name))).toBe(true);
  });
  it('points every question mark at something that exists', () => {
    for (const note of Object.values(notes)) {
      const route = 'link' in note ? note.link?.route : undefined;
      if (route?.screen === 'movement') expect(movementById[route.id ?? '']).toBeDefined();
      if (route?.screen === 'article') expect(articles.some(a => a.slug === route.id)).toBe(true);
    }
  });
});

describe('the rest of the app', () => {
  it('opens the library from More', async () => {
    await open('screen=today');
    await fireEvent.press(screen.getByTestId('more'));
    await fireEvent.press(screen.getByLabelText(/^Movement library/));
    expect(screen.getByTestId('screen-library')).toBeTruthy();
    expect(screen.queryByTestId('more-menu')).toBeNull();
  });
  it('explains a word and leads to its article', async () => {
    await open('screen=today');
    await fireEvent.press(screen.getByTestId('ask-plan'));
    await act(async () => { await Promise.resolve(); });
    const link = notes.plan.link;
    expect(link).toBeDefined();
    await fireEvent.press(screen.getByLabelText(link!.label));
    expect(screen.getByTestId('screen-' + link!.route.screen)).toBeTruthy();
  });
  it('never starts a workout from the Workout tab without asking first', async () => {
    await open('screen=today');
    await fireEvent.press(screen.getByRole('tab', { name: 'Workout' }));
    expect(screen.queryByText('Start Full body?')).toBeNull();
    await fireEvent.press(screen.getByLabelText('See it and start'));
    expect(screen.getByText('Start Full body?')).toBeTruthy();
    for (const name of ['Goblet squat', 'One-arm row', 'Wall push-up', 'Dead bug']) expect(screen.getByText(name)).toBeTruthy();
  });
  it('swaps a movement and puts it back', async () => {
    await open('screen=workout');
    await fireEvent.press(screen.getByLabelText(/^One-arm row/));
    await fireEvent.press(screen.getByLabelText('Swap for harder: Bent-over row'));
    expect(screen.getByLabelText(/^Bent-over row/)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Undo'));
    expect(screen.getByLabelText(/^One-arm row/)).toBeTruthy();
  });
  it('shows weights in the unit someone picked, and keeps bodyweight as a word', async () => {
    await open('screen=settings');
    await fireEvent.press(screen.getByLabelText('Kilograms'));
    await fireEvent.press(screen.getByRole('tab', { name: 'Workout' }));
    expect(screen.getByLabelText(/^Goblet squat\. .*7 to 9\skg$/)).toBeTruthy();
    expect(screen.getByLabelText(/^Wall push-up\. .*bodyweight$/)).toBeTruthy();
    expect(screen.queryByText(/\blb\b/)).toBeNull();
  });
  it.each([['my back hurts', false], ['My knees hurt on the stairs', false], ['sore shoulder', false], ['I have chest pain', true], ['my chest feels tight', true],
    ['I can’t catch my breath', true], ['my heart is racing', true], ['I nearly passed out', true], ['my left arm went numb', true], ['I think I am having a heart attack', true], ['is this a stroke', true], ['pressure in my chest', true], ['im having chest pains', true], ['my heart is beating really fast', true], ['i have a tight chest', true], ['call an ambulance', true],
    ['I dont want to live anymore', true], ['no point in living', true], ['my left arm hurts and i feel sweaty', true], ['bad knees', false], ['my knees are bad', false], ['I keep falling', false], ['I want to die', true]])('never answers pain with an exercise: %s', async (words, emergency) => {
    expect(lookup(words).some(hit => hit.item)).toBe(false);
    await open('screen=coach');
    await fireEvent.changeText(screen.getByLabelText('Your message'), words);
    await fireEvent.press(screen.getByLabelText('Send'));
    expect(screen.getByText(emergency ? /emergency number/ : /care team/)).toBeTruthy();
    // An emergency gets the number to call and nothing to read.
    if (emergency) expect(screen.queryByLabelText('Returning after an injury')).toBeNull();
    else expect(screen.getByLabelText('Returning after an injury')).toBeTruthy();
    for (const item of movements) expect(screen.queryByLabelText(item.name)).toBeNull();
  });
  it.each(['can I train with high blood pressure', 'is this safe after surgery'])('sends a health question to the care team, not to an exercise: %s', async words => {
    await open('screen=coach');
    await fireEvent.changeText(screen.getByLabelText('Your message'), words);
    await fireEvent.press(screen.getByLabelText('Send'));
    expect(screen.getByText(/doctor or care team/)).toBeTruthy();
    for (const item of movements) expect(screen.queryByLabelText(item.name)).toBeNull();
  });
  it.each([['what is a set', /A set is a group/], ['I have no dumbbells', /don’t need any/], ['i want to talk to a person', /can’t put you through/], ['how do I change the text size', /in Settings/], ['where do I start', /today’s plan/], ['hello', /You can ask/], ['my hip is stiff', /gently/], ['purple monkey dishwasher', /don’t have a good answer/]])('answers in plain words: %s', async (words, reply) => {
    await open('screen=coach');
    await fireEvent.changeText(screen.getByLabelText('Your message'), words);
    await fireEvent.press(screen.getByLabelText('Send'));
    expect(screen.getByText(reply)).toBeTruthy();
  });
  it('tells someone who is unwell to rest, with no exercise', async () => {
    await open('screen=coach');
    await fireEvent.press(screen.getByLabelText('I’m not feeling well'));
    expect(screen.getByText(/rest today/)).toBeTruthy();
    for (const item of movements) expect(screen.queryByLabelText(item.name)).toBeNull();
  });
  it('answers pain in the library with care, and leads to the note about it', async () => {
    await open('screen=library');
    await fireEvent.changeText(screen.getByPlaceholderText('Search movements'), 'my back hurts');
    expect(screen.getByText(/care team/)).toBeTruthy();
    for (const item of movements) expect(screen.queryByLabelText(new RegExp('^' + item.name))).toBeNull();
    await fireEvent.press(screen.getByLabelText('Returning after an injury'));
    expect(screen.getByLabelText(/^Returning after an injury\. /).props.accessibilityState.expanded).toBe(true);
  });
  it('offers a movement, not a start, once a workout is empty', async () => {
    await open('screen=workout');
    for (const name of ['Goblet squat', 'One-arm row', 'Wall push-up', 'Dead bug']) {
      await fireEvent.press(screen.getByLabelText(new RegExp('^' + name + '\\.')));
      await fireEvent.press(screen.getByLabelText('Take out ' + name.toLowerCase()));
    }
    expect(screen.queryByLabelText('See it and start')).toBeNull();
    expect(screen.getByLabelText('Find a movement')).toBeTruthy();
  });
});
describe('a workout under way', () => {
  it('logs a set, takes it back, and keeps the place when someone leaves', async () => {
    await open('screen=start');
    await fireEvent.press(screen.getByLabelText('Yes, start'));
    await fireEvent.press(screen.getByLabelText('I’ve done set 1 of 3'));
    expect(screen.getByLabelText('Go to Goblet squat, 1 of 3 sets done')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Undo'));
    expect(screen.getByLabelText('I’ve done set 1 of 3')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('I’ve done set 1 of 3'));
    await fireEvent.press(screen.getByLabelText('Leave, and carry on later'));
    expect(screen.getByLabelText('Carry on')).toBeTruthy();
  });
  it('takes back a set after the rest is over, and steps to the next movement', async () => {
    await open('screen=session&id=w1');
    await fireEvent.press(screen.getByLabelText('I’ve done set 1 of 3'));
    await fireEvent.press(screen.getByLabelText('Ready for the next set'));
    await fireEvent.press(screen.getByLabelText('Take back set 1'));
    expect(screen.getByLabelText('I’ve done set 1 of 3')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Next movement'));
    expect(screen.getByText('Reps, each side')).toBeTruthy();
  });
  it('keeps the sets already done when a movement is swapped in the middle, and Undo joins them again', async () => {
    await open('screen=session&id=w1');
    await fireEvent.press(screen.getByLabelText('I’ve done set 1 of 3'));
    await fireEvent.press(screen.getByLabelText('Pause or get help'));
    await fireEvent.press(screen.getByLabelText('This isn’t working for me'));
    await fireEvent.press(screen.getByLabelText('Easier: Bodyweight squat'));
    expect(screen.getByLabelText('Go to Goblet squat, 1 of 1 sets done')).toBeTruthy();
    expect(screen.getByLabelText('Go to Bodyweight squat, 0 of 2 sets done').props.accessibilityState.selected).toBe(true);
    await fireEvent.press(screen.getAllByLabelText('Undo').pop()!);
    expect(screen.getByLabelText('Go to Goblet squat, 1 of 3 sets done').props.accessibilityState.selected).toBe(true);
  });
  it('stays on the same movement when the plan is rearranged during a workout', async () => {
    await open('screen=session&id=w1');
    await fireEvent.press(screen.getByLabelText('Next movement'));
    await fireEvent.press(screen.getByLabelText('Leave, and carry on later'));
    await fireEvent.press(screen.getByLabelText('Edit'));
    await fireEvent.press(screen.getByLabelText('Take out goblet squat'));
    await fireEvent.press(screen.getByLabelText('Carry on'));
    expect(screen.getByLabelText('Go to One-arm row, 0 of 3 sets done').props.accessibilityState.selected).toBe(true);
  });
  it('saves a finished workout, and Undo opens it again', async () => {
    await open('screen=session&id=w1');
    for (let set = 0; set < 10; set++) {
      await fireEvent.press(screen.getByLabelText(/^I’ve done set \d of \d$/));
      if (set < 9) await fireEvent.press(screen.getByLabelText('Ready for the next set'));
    }
    expect(screen.getByText('Full body is done')).toBeTruthy();
    // 10 × 15, 8 × 20 twice, then three rows of 8 × 20 with each arm.
    expect(screen.getByText('1,430')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Undo'));
    expect(screen.queryByText('Full body is done')).toBeNull();
  });
  it('lets someone who feels unwell stop, and offers no exercise', async () => {
    await open('screen=pause');
    await fireEvent.press(screen.getByLabelText('I’m not feeling well'));
    expect(screen.getByText(/emergency number/)).toBeTruthy();
    expect(screen.getByLabelText('Leave it for today')).toBeTruthy();
    for (const item of movements) expect(screen.queryByLabelText(item.name)).toBeNull();
  });
  it.each([['I’m not feeling well', 'Rest for 5 minutes'], ['i want to stop', 'Rest for 5 minutes'], ['I need a rest', 'Rest for 5 minutes'], ['something feels off in my head, help', 'Rest for 5 minutes'], ['too heavy', 'Easier: Bodyweight squat'], ['next exercise', 'Go to the next movement'], ['how do i do this', 'See goblet squat step by step'], ['skip this', 'Go to the next movement']])('acts on the workout when someone types: %s', async (words, way) => {
    await open('screen=pause');
    await fireEvent.press(screen.getByLabelText('Ask the coach'));
    await fireEvent.changeText(screen.getByLabelText('Your message'), words);
    await fireEvent.press(screen.getByLabelText('Send'));
    expect(screen.getByLabelText(way)).toBeTruthy();
    for (const item of movements) expect(screen.queryByLabelText(item.name)).toBeNull();
  });
  it('keeps a lighter weight for the sets that are left', async () => {
    await open('screen=session&id=w1');
    await fireEvent.press(screen.getByLabelText('Next movement'));
    await fireEvent.press(screen.getByLabelText('Less, weight'));
    await fireEvent.press(screen.getByLabelText('I’ve done set 1 of 3'));
    await fireEvent.press(screen.getByLabelText('Ready for the next set'));
    expect(screen.getByText('15\u00a0lb')).toBeTruthy();
  });
  it('says how much was done when a workout stops early, and carries on from there', async () => {
    await open('screen=session&id=w1');
    await fireEvent.press(screen.getByLabelText('I’ve done set 1 of 3'));
    await fireEvent.press(screen.getByLabelText('Pause or get help'));
    await fireEvent.press(screen.getByLabelText('Finish here'));
    await fireEvent.press(screen.getByRole('tab', { name: 'Today' }));
    expect(screen.getByText('1 of 10 sets')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Do the rest'));
    expect(screen.getByLabelText('I’ve done set 2 of 3')).toBeTruthy();
  });
  it('never writes over a workout that is open when another is carried on', async () => {
    await open('screen=session&id=w1');
    const stop = async () => { await fireEvent.press(screen.getByLabelText('Pause or get help')); await fireEvent.press(screen.getByLabelText('Finish here')); };
    await fireEvent.press(screen.getByLabelText('I’ve done set 1 of 3'));
    await stop();
    await fireEvent.press(screen.getByRole('tab', { name: 'Workout' }));
    await fireEvent.press(screen.getByLabelText(/^Thursday, Legs and balance|, Legs and balance,/));
    await fireEvent.press(screen.getByLabelText('See it and start'));
    await fireEvent.press(screen.getByLabelText('Yes, start'));
    await fireEvent.press(screen.getByLabelText('I’ve done set 1 of 2'));
    await fireEvent.press(screen.getByLabelText('Leave, and carry on later'));
    await fireEvent.press(screen.getByRole('tab', { name: 'Today' }));
    await fireEvent.press(screen.getByLabelText('Do the rest'));
    expect(screen.getByText('What you did of Legs and balance is saved')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Leave, and carry on later'));
    await fireEvent.press(screen.getByRole('tab', { name: 'Today' }));
    expect(screen.getByLabelText('Legs and balance, 1 of 6 sets')).toBeTruthy();
  });
  it('keeps what was done when a stopped workout is changed and then carried on', async () => {
    await open('screen=session&id=w1');
    await fireEvent.press(screen.getByLabelText('I’ve done set 1 of 3'));
    await fireEvent.press(screen.getByLabelText('Pause or get help'));
    await fireEvent.press(screen.getByLabelText('Finish here'));
    await fireEvent.press(screen.getByRole('tab', { name: 'Workout' }));
    await fireEvent.press(screen.getByLabelText(/^Goblet squat\./));
    await fireEvent.press(screen.getByLabelText('Swap for easier: Bodyweight squat'));
    await fireEvent.press(screen.getByLabelText('Do the rest'));
    expect(screen.getByLabelText('Go to Goblet squat, 1 of 1 sets done')).toBeTruthy();
    expect(screen.getByLabelText('Go to Bodyweight squat, 0 of 2 sets done').props.accessibilityState.selected).toBe(true);
  });
  it('never carries a heavy weight over to another movement', async () => {
    await open('screen=workout');
    await fireEvent.press(screen.getByLabelText(/^One-arm row/));
    await fireEvent.press(screen.getByLabelText('Swap for harder: Bent-over row'));
    expect(screen.getByText('Bent-over row is in instead, starting at 8\u00a0lb\u00a0each')).toBeTruthy();
    expect(screen.getByLabelText(/^Bent-over row\. .*8\slb\seach$/)).toBeTruthy();
  });
  it('keeps today’s plan when another workout is done today', async () => {
    await open('screen=session&id=w2');
    await fireEvent.press(screen.getByLabelText('I’ve done set 1 of 2'));
    await fireEvent.press(screen.getByLabelText('Pause or get help'));
    await fireEvent.press(screen.getByLabelText('Finish here'));
    await fireEvent.press(screen.getByRole('tab', { name: 'Today' }));
    expect(screen.getByText('Full body')).toBeTruthy();
    expect(screen.getByLabelText('See it and start')).toBeTruthy();
    expect(screen.getByLabelText('Legs and balance, 1 of 6 sets')).toBeTruthy();
  });
  it('changes one set of the plan and puts it back', async () => {
    await open('screen=workout');
    await fireEvent.press(screen.getByLabelText(/^Goblet squat\./));
    await fireEvent.press(screen.getByLabelText('Set 1: 10 reps, 15\u00a0lb. Change it'));
    await fireEvent.press(screen.getByLabelText('More, reps'));
    expect(screen.getByLabelText('Set 1: 11 reps, 15\u00a0lb. Change it')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Undo'));
    expect(screen.getByLabelText('Set 1: 10 reps, 15\u00a0lb. Change it')).toBeTruthy();
  });
});
describe('addresses', () => {
  it('names the page and keeps the look someone chose', () => {
    const search = '?design=lb1&screen=learn&id=quick&skin=harbor&note=plan';
    expect(addressOf({ stack: [{ screen: 'learn' }, { screen: 'article', id: 'a-movement-week-that-fits' }], overlay: null }, search))
      .toBe('?design=lb1&skin=harbor&screen=article&id=a-movement-week-that-fits');
    expect(addressOf({ stack: [{ screen: 'movement', id: 'push-up' }], overlay: { kind: 'add', id: 'push-up' } }, search)).toBe('?design=lb1&skin=harbor&screen=add&id=push-up');
  });
});
