// The health questions set (?page=set-asq). The rules that must hold in all ten versions are tested on the shared state; the
// screens are only checked for opening at every main state.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, describe, expect, test } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { localStop } from '../../src/features/adaptive/safety';
import { SetAsqPage, STATES, VERSIONS } from '../../src/features/sets/asq';
import { canTrain, EMPTY, hear, planFor, reduce, SAMPLE, SIGNS, soundsWell, stopWords, TOPICS, verdict, waitsFor, type Action, type State } from '../../src/features/sets/asq/state';

afterEach(async () => { await cleanup(); });
const run = (s: State, ...actions: Action[]) => actions.reduce(reduce, s);

describe('what an answer does', () => {
  test('nothing applies opens workouts, and every yes that needs someone holds them', () => {
    expect(verdict(run(EMPTY, { type: 'none' }, { type: 'send' }))).toBe('open');
    for (const x of TOPICS.filter((t) => t.waits !== 'area')) for (const value of ['yes', 'unsure'] as const) {
      const s = run(EMPTY, { type: 'answer', id: x.id, value }, { type: 'none' }, { type: 'send' });
      expect([x.id, value, verdict(s), canTrain(s)]).toEqual([x.id, value, 'wait', false]);
    }
  });

  test('a warning that was sent cannot be edited or deleted away', () => {
    const edited = run(SAMPLE.wait, { type: 'answer', id: 'heart', value: 'no' }, { type: 'none' }, { type: 'send' });
    expect(edited.kept).toEqual(['heart']);
    expect(canTrain(edited)).toBe(false);
    const gone = run(SAMPLE.wait, { type: 'forget' });
    expect(gone).toMatchObject({ answers: {}, waiting: [], history: [], unnamed: true });
    expect(canTrain(run(gone, { type: 'none' }, { type: 'send' }))).toBe(false);
    expect(canTrain(run(SAMPLE.stopped, { type: 'answer', id: 'chest', value: 'no' }, { type: 'send' }))).toBe(false);
  });

  test('only what someone told them opens workouts, and a new warning closes them again', () => {
    for (const said of ['not-yet', 'unclear'] as const) expect(canTrain(run(SAMPLE.wait, { type: 'seen', said }))).toBe(false);
    const seen = run(SAMPLE.wait, { type: 'seen', said: 'limits', limits: ['overhead'] });
    expect(canTrain(seen)).toBe(true);
    expect(planFor(seen).filter((m) => m.left)).toMatchObject([{ name: 'Overhead press', because: '“Nothing overhead”' }]);
    expect(canTrain(run(seen, { type: 'undo' }))).toBe(false);
    expect(canTrain(run(seen, { type: 'send' }))).toBe(true);
    expect(canTrain(run(seen, { type: 'answer', id: 'chest', value: 'yes' }, { type: 'send' }))).toBe(false);
  });

  test('a joint leaves its movements out, and holds only those when it is new', () => {
    const knee = run(EMPTY, { type: 'answer', id: 'joint', value: 'yes' }, { type: 'part', value: 'knee' }, { type: 'none' });
    expect(verdict(run(knee, { type: 'part-new', value: 'no' }, { type: 'send' }))).toBe('around');
    expect(verdict(run(knee, { type: 'part-new', value: 'yes' }, { type: 'send' }))).toBe('area');
    expect(planFor(knee).filter((m) => m.left).map((m) => m.name)).toEqual(['Chair squat', 'Step-up']);
  });

  test('a sign during a workout uses the app’s own words, unchanged', () => {
    for (const { warning } of SIGNS) expect(stopWords(run(SAMPLE.open, { type: 'report', warning }))).toEqual(localStop(new Set([warning])));
  });

  test('a sentence is sorted into the questions, with its no and not sure', () => {
    expect(hear('I take pills for blood pressure and my knee plays up').map((x) => [x.id, x.value])).toEqual([['heart', 'yes'], ['joint', 'yes']]);
    expect(hear('No chest pain, but I might have diabetes').map((x) => [x.id, x.value])).toEqual([['chest', 'no'], ['condition', 'unsure']]);
    expect(hear('I had my hip replaced in May').map((x) => x.id)).toEqual(['operation']);
    expect(waitsFor(EMPTY)).toEqual([]);
  });
});

describe('a sentence Form does not fully understand', () => {
  test('only a plain "I am well" counts as none of these', () => {
    for (const x of ['I’m fit and well', 'I\'m fit and healthy, no problems', 'Nothing to mention', 'No chest pain or dizziness', 'I’m healthy, I don’t have diabetes']) expect([x, soundsWell(x)]).toEqual([x, true]);
    for (const x of ['I’m healthy, but I get out of breath', 'No chest pain, but I get out of breath', 'I’m fine except my ankle', 'Healthy, some numbness in my hand', 'Fine, my leg hurts', 'I’m well, with swelling in my feet', 'I’m fit, just weak lately', 'I’m not well', 'I had a fit', 'Well, I have problems', 'I feel fine since my stroke']) expect([x, soundsWell(x)]).toEqual([x, false]);
  });

  test.each(['I’m healthy, but I get out of breath', 'No chest pain, but I get out of breath'])('Coach offers no confirm button for “%s” until something is chosen', async (words) => {
    await render(<SetAsqPage version={2} state="find" />);
    await fireEvent.changeText(screen.getByTestId('asq-words'), words);
    await fireEvent.press(screen.getByTestId('asq-words-send'));
    expect(screen.getByText(/^I couldn’t match that/)).toBeTruthy();
    expect(screen.queryByTestId('asq-right')).toBeNull();
    await fireEvent.press(screen.getByTestId('asq-add-condition'));
    expect(screen.getByTestId('asq-right')).toBeTruthy();
  });

  test.each(['My knee hurts and I get out of breath climbing stairs.', 'My knee hurts and I get out of breth.', 'My knee hurts and I see spots.'])('Coach asks about unmatched words alongside a known problem: %s', async (words) => {
    await render(<SetAsqPage version={2} state="find" />);
    await fireEvent.changeText(screen.getByTestId('asq-words'), words);
    await fireEvent.press(screen.getByTestId('asq-words-send'));
    expect(screen.getByTestId('asq-wrong-joint')).toBeTruthy();
    expect(screen.getByTestId('asq-again')).toBeTruthy();
    expect(screen.queryByTestId('asq-right')).toBeNull();
  });

  test('Coach reads repeated topics and keeps positive and negative clauses separate', () => {
    expect(hear('I have asthma and diabetes.').map((x) => x.words)).toEqual(['asthma', 'diabetes']);
    expect(hear('No chest pain and I get dizzy').map((x) => x.value)).toEqual(['no', 'yes']);
    expect(hear('My chest hurts but no chest pressure').map((x) => x.value)).toEqual(['yes', 'no']);
  });

  test.each(['I’m dizzy and I can’t breathe', 'I can’t breath and I’m dizzy', 'No chest pain but I am struggling to breathe and feel dizzy'])('the strongest warning wins during a set: %s', async (words) => {
    await render(<SetAsqPage version={2} state="workout" />);
    await fireEvent.press(screen.getByTestId('asq-wrong'));
    await fireEvent.changeText(screen.getByTestId('asq-say-wrong'), words);
    await fireEvent.press(screen.getByTestId('asq-say-wrong-send'));
    expect(screen.getByText('Call local emergency services now.')).toBeTruthy();
    expect(screen.getByText(/Dizzy or about to faint/)).toBeTruthy();
  });

  test('a negative chest symptom does not escalate dizziness', async () => {
    await render(<SetAsqPage version={2} state="workout" />);
    await fireEvent.press(screen.getByTestId('asq-wrong'));
    await fireEvent.changeText(screen.getByTestId('asq-say-wrong'), 'No chest pain but I’m dizzy');
    await fireEvent.press(screen.getByTestId('asq-say-wrong-send'));
    expect(screen.queryByText('Call local emergency services now.')).toBeNull();
    expect(screen.getByText(/Dizzy or about to faint/)).toBeTruthy();
  });

  test('the answer follows the list inside the scroll view, and deletion is reversible there', async () => {
    await render(<SetAsqPage version={9} state="private" />);
    for (const id of ['asq-forget', 'asq-forget-yes']) await fireEvent.press(screen.getByTestId(id));
    let list = screen.getByTestId('asq-none').parent;
    while (list && !list.type.includes('Scroll')) list = list.parent;
    expect(list).toBeTruthy();
    expect(screen.getByText('Answers deleted')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('asq-undo-button'));
    expect(screen.queryByTestId('asq-none')).toBeNull();
  });

  test('Coach still takes a plain “I’m fit and healthy, no problems”', async () => {
    await render(<SetAsqPage version={2} state="find" />);
    await fireEvent.changeText(screen.getByTestId('asq-words'), 'I’m fit and healthy, no problems');
    await fireEvent.press(screen.getByTestId('asq-words-send'));
    expect(screen.getByText('That’s right, none of these')).toBeTruthy();
  });
});

describe('the ten versions', () => {
  test('having asked before opens the plan for most answers, never for chest pain', async () => {
    for (const [line, closes] of [['heart', false], ['chest', true]] as const) {
      await render(<SetAsqPage version={9} state="find" />);
      for (const id of ['asq-lane-asked', `asq-line-${line}`, 'asq-send']) await fireEvent.press(screen.getByTestId(id));
      expect([line, !!screen.queryByTestId('asq-say')]).toEqual([line, closes]);
      await cleanup();
    }
  });

  test('an ordinary day turns into words for the doctor', async () => {
    await render(<SetAsqPage version={8} state="ask" />);
    for (const id of ['asq-say-chest', 'asq-none', 'asq-send', 'asq-what']) await fireEvent.press(screen.getByTestId(id));
    expect(screen.getByText(/On the stairs, or at other times, my chest hurts or feels tight\./)).toBeTruthy();
  });

  test.each(VERSIONS.map((x, i) => [x.title, i + 1] as const))('%s opens at every main state', async (_, version) => {
    for (const state of STATES) {
      await render(<SetAsqPage version={version} state={state} />);
      expect(screen.getByTestId('set-asq')).toBeTruthy();
      if (state === 'stop') expect(screen.getByText('Stop exercising.')).toBeTruthy();
      if (state === 'workout') { await fireEvent.press(screen.getByTestId('asq-log')); expect(screen.getByTestId('asq-wrong')).toBeTruthy(); }
      await cleanup();
    }
  });
});
