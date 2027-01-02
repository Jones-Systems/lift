// Live coaching: when the coach can hear, what it calls out, what it does with what it hears, its own words, and how it ends.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { Dimensions } from 'react-native';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { callOutAt, liveAs, liveStates, slowFor, slowLength, useLiveCoach, type LiveCoach } from '../../src/whole/areas/people/live';
import { replyTo } from '../../src/whole/areas/people/live/reply';
import { movements } from '../../src/movements/data/movements';
import { scripts, walkFor } from '../../src/whole/areas/people/live/scripts';
import * as S from '../../src/whole/areas/people/live/session';
import { beginWorkout, cuesFor, logSet, originalCues, skipMove, todays } from '../../src/whole/core/facts';
import { sample } from '../../src/whole/core/sample';
import { FormProvider, launch, useForm, type Form } from '../../src/whole/core/store';
import type { Facts } from '../../src/whole/core/types';
import { WholeApp } from '../../src/whole/Shell';

jest.mock('../../src/movements/figure/Moving', () => ({ Moving: () => null }));
const T0 = Date.UTC(2027, 0, 6, 12);
beforeEach(() => { jest.useFakeTimers({ now: T0 }); const phone = { width: 402, height: 874, scale: 3, fontScale: 1 }; Dimensions.set({ window: phone, screen: phone }); });
afterEach(async () => { await cleanup(); jest.useRealTimers(); });
const working = (): Facts => beginWorkout(sample(), todays(sample())!, T0);
const on = (patch: Partial<S.Session> = {}): S.Session => ({ ...S.fresh(), on: true, at: T0, quietFrom: T0, ...patch });
/** Runs the session forward, and gathers what was heard. */
const run = (x: S.Session, ms: number, says = 'make it lighter', paused = false): [S.Session, string[]] => { const got: string[] = []; let n = x; for (let t = x.at + 250; t <= x.at + ms; t += 250) { const [next, said] = S.step(n, t, () => says, paused); n = next; if (said) got.push(said); } return [n, got]; };

describe('when the coach can hear', () => {
  test('each reason, and it never hears itself', () => {
    const why = (p: Partial<S.Session>) => S.hears(on(p)).why, speaking = { words: 'Hello', until: T0 + 999 };
    expect([why({}), why({ held: true }), why({ mic: 'always' }), why({ mic: 'always', muted: true }), why({ mic: 'off' }), why({ refused: true }), why({ interrupted: true }), why({ mic: 'always', speaking }), why({ paused: true, mic: 'always' }), why({ on: false })])
      .toEqual(['not-held', 'listening', 'listening', 'muted', 'off', 'refused', 'interrupted', 'coach-talking', 'paused', 'off']);
    expect(run(on({ mic: 'always', speaking: { words: 'Hello', until: T0 + 99_000 } }), 30_000)[1]).toEqual([]);
  });
  test('holding stops the coach at once, even when muted, and letting go puts mute back', () => {
    const x = S.talk(on({ mic: 'always', muted: true, speaking: { words: 'Hello', until: T0 + 9999 }, queue: ['More'] }), 'go lighter', T0); expect([x.speaking, x.queue, S.hears(x).why, S.musicQuiet(x)]).toEqual([null, [], 'listening', true]);
    const [heard] = run(x, 3000), [after, said] = S.stopTalk(heard); expect(said).toBe('go lighter'); expect(S.hears(after).why).toBe('muted');
  });
  test('holding never ends by itself, and can’t work with the phone locked', () => { const [x, got] = run(S.talk(on(), 'go lighter', T0), 20_000); expect([x.held, got]).toEqual([true, []]); expect(S.talk(on({ locked: true }), 'hi', T0).held).toBe(false); expect(run(on({ locked: true, mic: 'always' }), 12_000)[1]).toEqual(['make it lighter']); });
  test('always listening ends a sentence when it goes quiet, and hears nothing while muted or paused', () => { expect(run(on({ mic: 'always' }), 12_000)[1]).toEqual(['make it lighter']); expect(run(on({ mic: 'always', muted: true }), 30_000)[1]).toEqual([]); expect(run(on({ mic: 'always' }), 30_000, 'x', true)[1]).toEqual([]); });
  test('a call leaves it muted until someone unmutes it', () => { const x = S.interrupt(on({ mic: 'always' })); expect(x.line).toContain('muted'); expect(run(x, 30_000)[1]).toEqual([]); expect(S.hears(S.setMuted(x, false)).why).toBe('listening'); });
  test('music is turned down for either side, and only then', () => { expect(S.musicQuiet(on())).toBe(false); expect(S.musicQuiet(S.speak(on(), 'Hello', T0))).toBe(true); expect(S.musicQuiet(S.end(S.speak(on(), 'Hello', T0), 'asked'))).toBe(false); });
});

describe('the hour', () => {
  test('time left is said twice, and then the coach goes and the microphone with it', () => {
    let x = on({ mic: 'always', used: S.LIMIT - 301, turn: 9 }); [x] = run(x, 310_000); const said = x.lines.map((l) => l.words); expect(said).toHaveLength(2); expect(said[0]).toContain('five minutes'); expect(said[1]).toContain('a minute');
    expect([x.on, x.ended, S.hears(x).is, S.secondsLeft(x)]).toEqual([false, 'time', false, 0]); expect(x.line).toContain('carries on');
  });
  test('a pause doesn’t use it up', () => { expect(run(on(), 60_000, '', true)[0].used).toBe(0); expect(Math.round(run(on(), 60_000)[0].used)).toBe(60); });
});

describe('call-outs', () => {
  const all = (set: Parameters<typeof callOutAt>[0], secs: number) => Array.from({ length: secs + 3 }, (_, i) => [i, callOutAt(set, i)?.words] as const).filter(([, w]) => w);
  test('a hold calls out only times shorter than itself', () => { expect(all({ secs: 30 }, 30)).toEqual([[10, '20'], [20, '10'], [25, '5'], [30, 'Done']]); expect(all({ secs: 20 }, 20).map(([, w]) => w)).toEqual(['10', '5', 'Done']); expect(all({ secs: 5 }, 5).map(([, w]) => w)).toEqual(['Done']); });
  test('slow reps start the way the movement does', () => {
    const squat = { reps: 2, slow: slowFor('goblet-squat') }, bridge = { reps: 1, slow: slowFor('glute-bridge') }; expect(all(squat, slowLength(squat))).toEqual([[0, 'Down'], [3, 'Up'], [5, 'Down'], [8, 'Up'], [10, 'Done']]); expect(all(bridge, 5)).toEqual([[0, 'Up'], [2, 'Down'], [5, 'Done']]);
    expect(all({ reps: 8 }, 60)).toEqual([]); expect(slowFor('bird-dog')).toBeNull();
  });
  test('the same second always gives the same call', () => { expect(callOutAt({ secs: 30 }, 10.9)).toEqual(callOutAt({ secs: 30 }, 10)); expect(callOutAt({ secs: 30 }, -1)).toBeNull(); });
});

describe('what it does with what it hears', () => {
  test('feeling faint or hurt opens help and never changes the set', () => { for (const open of [true, false]) { expect(replyTo(working(), 'I feel dizzy', [], open)).toMatchObject({ help: 'get-help' }); expect(replyTo(working(), 'my knee hurts', [], open)).toMatchObject({ help: 'unwell' }); expect(replyTo(working(), 'my knee hurts', [], open).change).toBeUndefined(); } });
  test('always listening lets other people’s talk go by, and asks when it isn’t sure', () => {
    expect(replyTo(working(), 'Did you remember to call your sister?', [], true)).toEqual({ line: null }); const unsure = replyTo(working(), 'he said this is too heavy', [], true); expect(unsure.ask).toContain('Was that for me?'); expect(unsure.change).toBeUndefined();
    expect(replyTo(working(), 'This feels heavy, can we go lighter?', [], true).change).toBeTruthy(); expect(replyTo(working(), 'Did you remember to call your sister?').line).toContain('didn’t catch');
  });
  test('asked to turn it down, it asks whether the weight is meant', () => { const r = replyTo(working(), 'Can you turn it down?'); expect(r.change).toBeUndefined(); expect(r.line).toContain('the weight'); expect(replyTo(working(), r.picks![0].say).change).toBeTruthy(); });
  test('everything the guide says to try works', () => { for (const open of [true, false]) { const f = working(), said = (x: string) => replyTo(f, x, [], open); expect(said('How do I do this?').walk).toBe(true); expect(said('This feels heavy').change).toBeTruthy(); expect(said('Swap this one').picks!.length).toBeGreaterThan(0); expect(said('What did I do last time?').line).toMatch(/^Last /); } });
  test('the set and the rest under way: log, ready, more rest, what comes next', () => {
    const f = working(), log = replyTo(f, 'I’m done', [], true, T0), rest = log.change![1](f); expect(log.line).toContain('set 1'); expect(rest.live!.phase).toBe('rest'); expect(replyTo(f, 'I’m done with my phone', [], true, T0).change).toBeUndefined();
    expect(replyTo(rest, 'I’m ready', [], true, T0).change![1](rest).live!.phase).toBe('move'); expect(replyTo(rest, 'I need more rest', [], true, T0).change![1](rest).live!.restEnds! - rest.live!.restEnds!).toBe(30_000);
    expect(replyTo(rest, 'How long do I rest?', [], true, T0).line).toContain(`${rest.live!.restFor} seconds`); expect(replyTo(f, 'How long do I rest?', [], true, T0).line).toContain('75 seconds'); expect(replyTo(f, 'What’s next?', [], true, T0).line).toContain('and then it’s'); expect(replyTo(f, 'Talk me through it').walk).toBe(true);
  });
  test('“done”, “ready” and “count with me” count only as the whole sentence', () => {
    const f = working(), rest = logSet(f, T0), can = { log: true, ready: true, pace: true }, act = (x: Facts, said: string, c: typeof can | undefined = can) => replyTo(x, said, [], true, T0, c).act;
    for (const x of ['Done', 'I’m done.', 'That’s my set', 'Log it', 'Okay, done']) expect([x, act(f, x)]).toEqual([x, 'log']); for (const x of ['Ready', 'Let’s go', 'I’m ready', 'Start the next set']) expect([x, act(rest, x)]).toEqual([x, 'ready']); for (const x of ['Count with me', 'Slow reps', 'Pace me']) expect([x, act(f, x)]).toEqual([x, 'pace']);
    for (const x of ['are you done with the car', 'dinner is ready', 'let’s go lighter', 'let’s go to the store later', 'I’m done with my phone']) expect([x, act(rest, x), act(f, x)]).toEqual([x, undefined, undefined]);
    expect(act(rest, 'Done')).toBeUndefined(); expect(act(f, 'Ready')).toBe('ready'); expect(replyTo(f, 'Ready', [], true, T0).act).toBeUndefined();
    expect(replyTo(f, 'Done', [], false, T0, { ready: true })).toEqual({ line: 'You haven’t started a set yet, so there’s nothing to log.' }); const bird = { ...f, live: { ...f.live!, moves: [{ ...f.live!.moves[0], id: 'bird-dog' }] } }; expect(replyTo(bird, 'Count with me', [], false, T0, can)).toEqual({ line: 'I can’t pace this one, so go at your own speed.' });
  });
  test('heavy means lighter, and too light doesn’t', () => { const f = working(), load = f.live!.draft.load!, after = (x: string) => replyTo(f, x).change?.[1](f).live!.draft.load; expect(after('This feels heavy')).toBe(load - 5); expect(after('This is too light')).toBe(load + 5); expect(after('That’s not heavy')).toBeUndefined(); });
  test('the past is said as a sentence', () => { expect(replyTo(working(), 'What did I do last time?').line).toMatch(/^Last Wednesday you did .+ reps.+\.$/); });
});

describe('everything it says is a sentence', () => {
  const asks = ['How many sets are left?', 'What did I do last time?', 'This feels heavy', 'This is too light', 'I’m tired', 'I’m tired, one set fewer please', 'Swap this one', 'Use bodyweight squat instead', 'Skip this movement', 'use 15 lb', 'make it 6 reps', 'What’s next?', 'What is in my plan?', 'next week', 'Why this one?', 'Am I getting stronger?', 'When did I last do glute bridge?', 'I feel sick', 'my knee hurts', 'I feel dizzy', 'I only have ten minutes', 'Finish early', 'Are you a real person?', 'What can you do?', 'undo that', 'What do you know about me?', 'remember I like mornings', 'blah blah', 'How long have I been going?', 'pause', 'thank you', 'I’m done', 'How long do I rest?', 'more rest', 'I’m ready'];
  const whole = (x: string) => { expect(x).toMatch(/^[A-Z].*[.?]$/); expect(x).not.toMatch(/\blbs?\b|\bkg\b|:|—|\. \./); for (const part of x.split(/(?<=[.?]) /)) expect([x, /^(Done|Set|Skipped|Put|Builds|Works|Only|\d)/.test(part), part.split(' ').length > 1]).toEqual([x, false, true]); };
  const first = working(), body = skipMove(skipMove(first)), rest = logSet(first, T0), helped = { ...first, profile: { ...first.profile, units: 'kg' as const, limits: ['floor' as const] } }; let over = first; while (over.live!.at < over.live!.moves.length) over = skipMove(over);
  test.each([['with weights', first], ['with no weights', body], ['resting', rest], ['in kilos', helped], ['with every set done', over]] as [string, Facts][])('%s', (_, f) => { for (const ask of asks) { const { line } = replyTo(f, ask, [], false, T0 + 60_000); if (line) whole(line); } });
  test('so are the call-outs, the time left and every ending', () => { for (const s of [10, 20, 25, 30]) whole(callOutAt({ secs: 30 }, s)!.long!); for (const x of Object.values(S.END)) whole(x); for (const m of ['hold', 'always', 'off'] as const) whole(S.hello(m)); });
  test('the same set done three times is said once, and last week is never taken for today', () => { expect(replyTo(body, 'What did I do last time?').line).toBe('Last Wednesday you did 3 sets of 8 reps.'); expect(replyTo(first, 'When did I last do dumbbell deadlift?').line).toBe('On Friday you did 10 reps, 10 reps, then 9 reps, all with 30 pounds in each hand.'); });
  test('“this one” is the movement in front of someone', () => { expect(replyTo(first, 'Why this one?').line).toContain('stairs and chairs'); });
  test('what someone asks it to remember is kept', () => { expect(replyTo(first, 'remember I like mornings').remember).toBe('I like mornings'); });
  test('a number of reps and fewer sets are done, and a weight is never put on a push-up', () => { expect(replyTo(first, 'make it 6 reps').change![1](first).live!.draft.reps).toBe(6); expect(replyTo(first, 'I’m tired, one set fewer please').change).toBeTruthy(); expect(replyTo(body, 'use 15 lb').change).toBeUndefined(); });
});

describe('its own words', () => {
  const f = sample(), plain = (x: string) => x.toLowerCase().replace(/[^a-z ]/g, '').trim();
  const ids = [...new Set([...f.workouts.flatMap((w) => w.moves.map((m) => m.id)), ...f.sessions.flatMap((x) => x.moves.map((m) => m.id))])];
  test('every movement in the workouts has a whole walk-through', () => { for (const id of ids) expect([id, walkFor(f, id)?.length]).toEqual([id, originalCues(id).length + 2]); });
  test('every movement in the library has one too, so a swap never loses it', () => { expect(movements.filter((m) => !walkFor(f, m.id)).map((m) => m.id)).toEqual([]); });
  test.each(Object.keys(scripts))('%s is said in whole sentences, never the cue read aloud', (id) => {
    const steps = walkFor(f, id)!; expect(Object.keys(scripts[id].lines).sort()).toEqual(originalCues(id).map((x) => x.text).sort());
    for (const { cue, words } of steps) { expect(words).toMatch(/^[A-Z].+[.?]$/); expect(words).not.toContain('—'); if (cue) { expect(plain(words).startsWith(plain(cue))).toBe(false); expect(words.split(' ').length).toBeGreaterThan(6); } }
  });
  test('someone’s own cue is introduced, then said as they wrote it, and hidden ones are left out', () => {
    const id = 'goblet-squat', [a, ...rest] = originalCues(id), mine = { ...f, cues: { [id]: [{ ...a, hidden: true }, ...rest, { ...a, id: 'mine', text: 'Slow like honey', own: true }] } } as Facts, steps = walkFor(mine, id)!;
    expect(cuesFor(mine, id)).toHaveLength(4); expect(steps).toHaveLength(5); expect(steps.at(-2)!.words).toBe('And the one you wrote for yourself: Slow like honey');
  });
  test('a movement with no script has no walk-through', () => { expect(walkFor(f, 'not-written-yet')).toBeNull(); });
  test('one start goes through every step by itself, and pause, again and skip work', () => {
    const steps = walkFor(f, 'goblet-squat')!; let x = S.startWalk(on(), 'goblet-squat', steps); [x] = run(x, 90_000); expect(x.walk).toBeNull(); expect(x.lines.map((l) => l.words)).toEqual(steps.map((s) => s.words));
    x = run(S.startWalk(on(), 'goblet-squat', steps), 500)[0]; x = S.pauseWalk(x, true); expect([x.speaking, run(x, 60_000)[0].walk!.i]).toEqual([null, 0]); x = S.skipStep(x); expect([x.walk!.i, x.walk!.paused]).toEqual([1, false]);
    x = run(x, 500)[0]; expect(x.line).toBe(steps[1].words); x = run(S.againWalk(x), 500)[0]; expect([x.walk!.i, x.line]).toEqual([1, steps[1].words]);
  });
});

describe('on a screen', () => {
  let live: LiveCoach, form: Form;
  function Part() { live = useLiveCoach(); return null; } function Two() { form = useForm(); return <><Part /><Part /></>; }
  const mount = (make: (f: Facts) => Facts = liveAs({ greeted: false })) => render(<FormProvider start={() => ({ ...launch('today'), ...make(working()), nav: launch('today').nav })}><Two /></FormProvider>);
  const wait = (ms: number) => act(async () => { jest.advanceTimersByTime(ms); });
  test('says hello, hears a hold, makes the change, and Undo puts back the weight but not the talk', async () => {
    await mount(); await wait(500); expect(live.line).toContain('I’m here with you'); const was = form.s.live!.draft.load!;
    await act(async () => live.talk()); expect(live.hears.why).toBe('listening'); await wait(4000); await act(async () => live.stopTalk()); expect(form.s.live!.draft.load).toBe(was - 5); expect(form.s.notice!.before).toBeTruthy();
    const said = live.lines.length; await act(async () => form.undo()); expect(form.s.live!.draft.load).toBe(was); expect(live.lines.length).toBe(said); expect(live.on).toBe(true);
  });
  test('ends with the workout, when asked, and with no internet, each time with the microphone off', async () => {
    await mount(); await wait(500); await act(async () => live.end()); expect([live.on, live.hears.is, live.ended]).toEqual([false, false, 'asked']); await act(async () => live.start()); expect(live.on).toBe(true);
    await act(async () => form.set((f) => ({ ...f, live: null }))); expect([live.on, live.ended]).toEqual([false, 'gone']); expect(form.s.notice!.text).toContain('microphone is off');
  });
  test('the walk-through stops when the set is logged, and a pause holds it', async () => {
    await mount(liveAs()); await act(async () => live.startWalk()); await wait(500); expect(live.walk).toMatchObject({ id: 'goblet-squat', cue: null, step: 0, of: 5 }); await act(async () => form.set((f) => logSet(f, Date.now()))); expect(live.walk).toBeNull();
  });
  test('one sore calf: it asks out loud, and a spoken yes, or not sure, holds the workout and opens the page', async () => {
    for (const said of ['yes', 'I’m not sure']) { await mount(liveAs({})); await act(async () => live.say('my calf is sore')); expect(live.line).toMatch(/^Let’s stop this one\. Is your calf swollen/); expect(live.picks.map((x) => x.label)).toEqual(['Yes', 'Not sure', 'No']); expect(form.s.live!.pausedAt).toBeNull(); await act(async () => live.say(said)); expect(form.s.live!.pausedAt).not.toBeNull(); expect(form.s.nav.covers.at(-1) ?? form.s.nav.stacks[form.s.nav.tab].at(-1)).toMatchObject({ name: 'get-help', p: { sign: 'swollen' } }); await cleanup(); }
    await mount(liveAs({})); await act(async () => live.say('my calf is sore')); await act(async () => live.say('no')); expect(live.line).toMatch(/If it swells, throbs, feels warm or changes color, get medical help now/); expect(form.s.live!.pausedAt).toBeNull();
  });
  test.each([['No, but my foot is numb', 'numb'], ['No, my toes are tingling', 'numb'], ['No, but I fell on it', 'fall'], ['No, I can’t put weight on it', 'fall'], ['No, but the pain is severe', 'severe'], ['Nope, it just hurts really badly', 'severe'], ['No, but I feel dizzy', undefined], ['No, but I have a fever', 'swollen'], ['Yes, and my foot is numb', 'numb']] as [string, string | undefined][])('asked out loud about a sore calf, a spoken "%s" holds the workout and opens help', async (said, sign) => {
    await mount(liveAs({})); await act(async () => live.say('my calf is sore')); await act(async () => live.say(said)); expect(form.s.live!.pausedAt).not.toBeNull(); const page = form.s.nav.covers.at(-1) ?? form.s.nav.stacks[form.s.nav.tab].at(-1); expect([page!.name, page!.p.sign]).toEqual(['get-help', sign]);
  });
  test.each(['No, it did last night', 'No, only a little', 'No, all of those', 'No, it is', 'Not anymore'])('asked out loud about a sore calf, a spoken "%s" is asked again', async (said) => {
    await mount(liveAs({})); await act(async () => live.say('my calf is sore')); await act(async () => live.say(said)); expect(live.line).toMatch(/Is your calf swollen/); expect(live.picks).toHaveLength(3); await act(async () => live.say('yes')); expect(form.s.live!.pausedAt).not.toBeNull();
  });
  test('asks the phone before it first hears anything, and a no leaves the rest working', async () => {
    await mount((f) => ({ ...f, areas: { ...f.areas, live: { guideSeen: true, mic: 'hold' } } })); await act(async () => live.start()); await wait(500); await act(async () => live.talk()); expect(live.hears.is).toBe(false); expect(form.s.nav.sheet?.name).toBe('ask-mic');
    await cleanup(); await mount(liveAs({ refused: true })); expect(live.hears.why).toBe('refused'); await act(async () => live.say('make it lighter')); expect(form.s.notice!.before).toBeTruthy();
  });
  test('the workout’s own ways are used when it passes them, once each, and only while it is there', async () => {
    const log = jest.fn(), ready = jest.fn(), pace = jest.fn(); let acts = true; function Own() { useLiveCoach({ log, ready, pace }); return null; } function All() { form = useForm(); return <><Part />{acts ? <Own /> : null}</>; }
    const app = () => <FormProvider start={() => ({ ...launch('today'), ...liveAs()(working()), nav: launch('today').nav })}><All /></FormProvider>; const view = await render(app()); const was = form.s.live!;
    await act(async () => live.say('Done')); await act(async () => live.say('Count with me')); await act(async () => live.say('Ready')); expect([log, pace, ready].map((x) => x.mock.calls.length)).toEqual([1, 1, 1]); expect(form.s.live).toEqual(was);
    acts = false; await view.rerender(app()); await act(async () => live.say('Done')); expect(log).toHaveBeenCalledTimes(1); expect(form.s.live!.set).toBe(1);
  });
  test('touching its words stops it and gives someone time to talk, then the same step starts again', async () => {
    await mount(liveAs({ mic: 'always', turn: 99 })); await act(async () => live.startWalk()); await wait(500); expect(live.talking).toBe(true); await act(async () => live.say('')); expect([live.talking, live.hears.why]).toEqual([false, 'listening']); await wait(4000); expect(live.talking).toBe(false); await wait(2000); expect([live.talking, live.walk!.step]).toEqual([true, 0]);
  });
  test('every ready-made moment opens', async () => { for (const [name, make] of Object.entries(liveStates)) { await mount(make); await wait(500); expect([name, live.on || !!live.ended]).toEqual([name, true]); await cleanup(); } });
});

describe('the guide and the three ways to hear', () => {
  const by = (id: string) => screen.getByTestId(id, { includeHiddenElements: true }), tap = (id: string) => fireEvent.press(by(id)), open = (at: string, state?: string) => render(<WholeApp start={() => launch(at, state)} />);
  test('the guide can be skipped, and leads to the choices and back', async () => { await open('live-guide'); await tap('live-guide-mic'); expect(by('live-mic')).toBeTruthy(); await tap('live-mic-guide'); expect(by('live-guide')).toBeTruthy(); await tap('live-guide-done'); expect(screen.queryByTestId('live-guide', { includeHiddenElements: true })).toBeNull(); });
  test('on a locked phone, one tap mutes, and holding says to unlock', async () => { await open('live-lock'); await act(async () => { jest.advanceTimersByTime(500); }); expect(by('lock-sign').props.children).toBe('Listening'); await tap('lock-mute'); expect(by('lock-sign').props.children).toBe('Muted'); await cleanup(); await open('live-lock', 'hold'); expect(by('lock-sign').props.children).toBe('Unlock to talk'); expect(screen.queryByTestId('lock-mute')).toBeNull(); });
  test('choosing one is kept', async () => { await open('live-mic'); await tap('live-mic-always'); expect(by('live-mic-always').props.accessibilityState).toMatchObject({ checked: true }); });
});
