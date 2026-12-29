// Say it and watch it change: one sentence changes the workout, one change goes back, the rest is kept and the workout starts.
import React from 'react';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { SayItFlow } from '../../src/features/flows/ed3/SayItFlow';
import { FIRST, linesOf, message, overBy, reduce, stateFor, suggestions, type Action, type State } from '../../src/features/flows/ed3/flow';
import { active, ask, derive, minutesOf, moveOf, nextFor, NOTHING, nowOf, START, understand } from '../../src/features/flows/ed3/model';
import { MotionProvider } from '../../src/features/shared/motionProvider';

const names = (s: State) => active(linesOf(s)).map((r) => moveOf(r.move).name);
/** Applies each action and lets the thinking and the row-by-row changes finish. */
const run = (s: State, ...actions: Action[]) => actions.reduce((x, a) => { let y = reduce(x, a); while (y.phase === 'thinking' || y.phase === 'doing') y = reduce(y, { type: y.phase === 'thinking' ? 'thought' : 'step' }); return y; }, s);
const say = (text: string): Action => ({ type: 'say', text });
const SENTENCE = 'Dumbbells only, twenty minutes, and go easy on my knee';

describe('what a sentence changes', () => {
  test('one sentence sets the equipment, the time and what to go easy on', () => {
    const s = run(FIRST, say(SENTENCE)), rows = active(linesOf(s));
    expect(s.request.wishes.map((w) => w.label)).toEqual(['Dumbbells', '20 min', 'Easy on knee']);
    expect(minutesOf(rows)).toBeLessThanOrEqual(20);
    for (const r of rows) { expect(moveOf(r.move).needs.filter((g) => g !== 'dumbbells')).toEqual([]); expect(moveOf(r.move).bothers).not.toContain('knee'); }
    expect(s.base).toBe(START);
  });

  test('a row put back stays as it was, through later requests, and the time says it is over', () => {
    let s = run(FIRST, say(SENTENCE), { type: 'back', key: 'legs' });
    expect(names(s)[0]).toBe('Back squat');
    expect(overBy(s)).toMatchObject({ asked: 20 });
    expect(suggestions(s)[0].label).toBe('Fit 20 minutes');
    s = run(s, say('20 minutes'));
    expect(names(s)[0]).toBe('Back squat');
    expect(overBy(s)).toBeNull();
    s = run(s, { type: 'again', key: 'legs' });
    expect(names(s)).not.toContain('Back squat');
  });

  test('taking back one request undoes only what it caused; undo all and its undo go both ways', () => {
    const all = run(FIRST, say(SENTENCE)), time = all.request.wishes[1].id, noLimit = run(all, { type: 'withdraw', id: time });
    expect(active(linesOf(noLimit))).toHaveLength(5);
    expect(names(noLimit)).not.toContain('Back squat');
    const none = run(all, { type: 'undo-all' });
    expect(names(none)).toEqual(names(FIRST));
    expect(names(run(none, { type: 'redo-all' }))).toEqual(names(all));
  });

  test('a swap offered after keeping still respects what was kept', () => {
    const s = run(FIRST, say(SENTENCE), { type: 'keep' }), row = linesOf(s)[0];
    expect(s.request).toEqual(NOTHING);
    const next = nextFor(row, linesOf(s), s.standing);
    expect(next?.bothers).not.toContain('knee'); expect(next?.needs).not.toContain('barbell');
    expect(names(run(s, { type: 'unkeep' }, { type: 'undo-all' }))).toEqual(names(FIRST));
  });

  test('words that are unclear, not a change, or a warning sign never change the workout', () => {
    expect(message(run(FIRST, say('make it easier')))).toBe('Easier in what way?');
    const missed = run(FIRST, say('something with waves'));
    expect(missed.draft).toBe('something with waves');
    expect(message(run(FIRST, say('my chest hurts')))).toMatch(/medical help/);
    for (const text of ['make it easier', 'something with waves', 'my chest hurts']) expect(names(run(FIRST, say(text)))).toEqual(names(FIRST));
  });

  test('requests about one exercise are read phrase by phrase', () => {
    const lines = derive(START, NOTHING), heard = understand('Skip the lunges, lighter rows and swap the bench press for push-ups', lines);
    const after = derive(START, ask(NOTHING, heard.asks)), row = (key: string) => nowOf(after.find((l) => l.key === key)!);
    expect(row('single')).toBeNull(); expect(row('pull')?.kg).toBeLessThan(30); expect(row('push')?.move).toBe('push-up');
  });

  test('once the workout has begun, finished sets stay and only what is left changes', () => {
    let s = run(FIRST, { type: 'start' }, { type: 'log' }, { type: 'log' }, { type: 'log' });
    expect(s.done.map((r) => r.move)).toEqual(['back-squat']);
    s = run(s, say('dumbbells only'));
    expect(s.done.map((r) => r.move)).toEqual(['back-squat']);
    expect(names(s)[0]).toBe('Floor press');
    const later = run(s, say('make this one lighter'));
    expect(linesOf(later).filter((l, i) => nowOf(l)?.kg !== nowOf(linesOf(s)[i])?.kg).map((l) => l.key)).toEqual(['push']);
    const sets = (x: State) => active(linesOf(x)).reduce((n, r) => n + r.sets, 0);
    expect(sets(run(s, say('60 minutes')))).toBe(sets(s));
  });
});

describe('the screen', () => {
  beforeEach(() => { jest.useFakeTimers(); });
  afterEach(async () => { await cleanup(); jest.useRealTimers(); });
  const settle = async () => { for (let i = 0; i < 12; i += 1) await act(async () => { jest.advanceTimersByTime(600); }); };

  test('type a request, undo one change, keep the rest and start', async () => {
    await render(<MotionProvider reduceMotion><SayItFlow initial="ready" /></MotionProvider>);
    await fireEvent.changeText(screen.getByTestId('ed3-field'), 'dumbbells only');
    expect(screen.getByTestId('ed3-message').props.children).toBe('Will change: dumbbells');
    await fireEvent.press(screen.getByTestId('ed3-send'));
    expect(screen.getByTestId('ed3-stop')).toBeTruthy();
    await settle();
    expect(screen.getByTestId('ed3-message').props.children).toBe('3 changes, not kept yet.');
    await fireEvent.press(screen.getByTestId('ed3-undo-legs'));
    expect(screen.getByTestId('ed3-redo-legs')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('ed3-keep'));
    expect(screen.getByTestId('ed3-suggest-unkeep')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('ed3-start'));
    expect(screen.getByTestId('ed3-now-name').props.children).toBe('Back squat');
    expect(screen.getByTestId('ed3-log')).toBeTruthy();
  });

  test('speaking plays sample words where there is no microphone, and says so', async () => {
    await render(<MotionProvider reduceMotion><SayItFlow initial="ready" /></MotionProvider>);
    await fireEvent.press(screen.getByTestId('ed3-mic'));
    await act(async () => { jest.advanceTimersByTime(700); });
    expect(screen.getByText('Sample words: no microphone here')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('ed3-edit-words'));
    expect(screen.getByTestId('ed3-field').props.value).toMatch(/^Dumbbells only/);
  });

  test('every named state opens', async () => {
    for (const name of ['listening', 'typing', 'thinking', 'doing', 'done', 'exercise', 'undone-one', 'undone-all', 'over-time', 'question', 'not-understood', 'cut-off', 'stop', 'kept', 'workout']) {
      expect(stateFor(name).state).not.toEqual(FIRST);
      await render(<MotionProvider reduceMotion><SayItFlow initial={name} /></MotionProvider>);
      expect(screen.getByTestId('ed3-message')).toBeTruthy();
      await cleanup();
    }
  });
});
