// Coach and real people: what Coach may change, how talking works, and every control in groups, chat, sharing and a trainer.
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { Dimensions } from 'react-native';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react-native';
import { movementById } from '../../src/movements/data/movements';
import { differences } from '../../src/whole/areas/people/changed';
import { answer, type Where } from '../../src/whole/areas/people/coachTalk';
import { replyTo } from '../../src/whole/areas/people/live/reply';
import { answer as crewAnswer } from '../../src/daylight/crew/talk';
import { answer as reasonsAnswer } from '../../src/daylight/reasons/talk';
import { replyTo as tallyTo } from '../../src/daylight/tally/coaching/reply';
import { reply as tallyReply } from '../../src/daylight/tally/talk';
import { ask } from '../../src/daylight/words/talk';
import { legSays, replyAbout, type Leg } from '../../src/whole/areas/body/heard';
import { crewLine, groups, moreGroups } from '../../src/whole/areas/people/groups';
import { takeOut } from '../../src/whole/areas/people/told';
import { fits, limitIds, limits, limitWord, mayChoose } from '../../src/whole/core/care';
import { addDays, TODAY } from '../../src/whole/core/dates';
import { beginWorkout, logSet, todays, workoutOn } from '../../src/whole/core/facts';
import { sample } from '../../src/whole/core/sample';
import { launch } from '../../src/whole/core/store';
import type { Facts, Params } from '../../src/whole/core/types';
import { WholeApp } from '../../src/whole/Shell';

jest.mock('../../src/movements/figure/Moving', () => ({ Moving: () => null }));
beforeEach(() => { jest.useFakeTimers(); const phone = { width: 402, height: 874, scale: 3, fontScale: 1 }; Dimensions.set({ window: phone, screen: phone }); });
afterEach(async () => { await cleanup(); jest.useRealTimers(); });
const open = (at: string, state?: string, p?: Params) => render(<WholeApp start={() => launch(at, state, false, p)} />), T0 = Date.UTC(2027, 0, 6, 12);
const hidden = { includeHiddenElements: true }, by = (id: string) => screen.getByTestId(id, hidden), no = (id: string) => screen.queryByTestId(id, hidden);
const tap = (id: string) => fireEvent.press(by(id)), type = (id: string, words: string) => fireEvent.changeText(by(id), words), name = (id: string) => by(id).props.accessibilityLabel as string, text = (words: string | RegExp) => screen.queryAllByText(words, hidden).length;
const flip = (id: string) => (by(id).props.onValueChange ? fireEvent(by(id), 'valueChange', !by(id).props.value) : tap(id));
const TODAY_VIEW: Where = { name: 'today', p: {} }, LIVE: Where = { name: 'workout', p: {} }, live = (): Facts => beginWorkout(sample(), todays(sample())!, T0);
const done = (f: Facts, said: string, at = TODAY_VIEW) => { const a = answer(f, said, at, []); return { a, next: a.change ? a.change[1](f) : f }; };

describe('what Coach understands', () => {
  test.each(['My chest hurts', 'I feel dizzy', 'I can’t breathe', 'I think I passed out', 'make this lighter, my chest is tight'])('"%s" always leads to help, and changes nothing', (said) => {
    for (const [f, at] of [[sample(), TODAY_VIEW], [live(), LIVE]] as const) { const a = answer(f, said, at, []); expect(a.stop).toBe('now'); expect(a.text).toContain('911'); expect(a.change).toBeUndefined(); expect(a.links![0].to[0]).toBe('get-help'); }
  });
  test('numbness is taken seriously, and a wrong number is not numbness', () => { for (const said of ['my hand is numb', 'numbness in my foot', 'my toes are numbing']) expect(answer(live(), said, LIVE, [])).toMatchObject({ stop: 'now', sign: 'numb' }); for (const said of ['a number is wrong', 'the numbers look off']) expect(answer(live(), said, LIVE, []).stop).toBeUndefined(); });
  test('anything that hurts, or feeling sick, always comes with a way to get help', () => { for (const f of [live(), sample()]) for (const said of ['my knee hurts', 'my back is sore', 'It’s a sharp pain in my knee', 'my hand is numb', 'I feel sick', 'my chest hurts']) expect([said, answer(f, said, f.live ? LIVE : TODAY_VIEW, []).links?.some((x) => x.to[0] === 'get-help' && x.stop)]).toEqual([said, true]); expect(answer(live(), 'No, just sore', LIVE, []).links!.map((x) => x.to[0])).toEqual(['sore', 'get-help']); });
  test('something sharp is left alone, and soreness is asked about first', () => { expect(answer(live(), 'It’s a sharp pain in my knee', LIVE, []).stop).toBe('see'); expect(answer(live(), 'my knee hurts', LIVE, []).picks).toHaveLength(2); expect(answer(sample(), 'my knee is sore', TODAY_VIEW, []).links!.map((x) => x.to[0])).toEqual(['sore', 'get-help']); });
  test('reaching is not aching', () => { expect(answer(sample(), 'I like reaching overhead', TODAY_VIEW, []).text).not.toContain('sore'); expect(answer(sample(), 'my back is aching', TODAY_VIEW, []).text).toContain('sore'); });
  test('on hold, it changes no workout whatever the words', () => { const f = sample(); f.profile = { ...f.profile, onHold: true }; for (const said of ['Make today shorter', 'Make it lighter', 'Move today to Friday', 'Add glute bridge']) { const a = answer(f, said, TODAY_VIEW, []); expect(a.change).toBeUndefined(); expect(a.text).toContain('on hold'); } });
  test('plan changes say exactly what happened', () => {
    const f = sample(), short = done(f, 'Make today shorter'); expect(differences(f, short.next)).toMatchObject({ title: 'Full body', rows: [{ label: 'Time', was: '35', now: '20 min' }, { label: 'Movements', was: '5', now: '3' }, { label: 'Left out' }] });
    const moved = done(f, 'Move today to Friday'); expect(workoutOn(moved.next, addDays(TODAY, 2))!.name).toBe('Full body'); expect(workoutOn(moved.next, TODAY)!.name).toBe('Hips and back');
    const other = done(f, 'Move Friday’s workout to Saturday'); expect(workoutOn(other.next, TODAY)!.name).toBe('Full body'); expect(workoutOn(other.next, addDays(TODAY, 3))!.name).toBe('Hips and back');
    expect(differences(f, f)).toBeNull();
  });
  test('in a workout it changes the set in front of someone and keeps what is logged', () => {
    const f = live(), lighter = done(f, 'This is too heavy', LIVE).next; expect(lighter.live!.draft.load).toBe(f.live!.draft.load! - 5); expect(differences(f, lighter)!.rows).toEqual([{ label: 'Weight', was: '25 lb', now: '20 lb' }]);
    const one = logSet(f, T0), swap = answer(one, 'Swap this one', LIVE, []); expect(swap.picks!.every((x) => x.id)).toBe(true); const next = done(one, swap.picks![0].say, LIVE).next; expect(Object.values(next.live!.done)[0]).toHaveLength(1);
    expect(done(f, 'use 15 lb', LIVE).next.live!.draft.load).toBe(15);
  });
  test('floor limits hold for everything it offers', () => { const f = sample(); f.profile = { ...f.profile, limits: ['floor'] }; const ids = ['Something for my hips', 'Something for my back', 'Something without weights'].flatMap((x) => answer(f, x, TODAY_VIEW, []).picks ?? []).map((x) => x.id); expect(ids.length).toBeGreaterThan(0); expect(ids).not.toContain('glute-bridge'); expect(ids).not.toContain('dead-bug'); const no = answer(f, 'Add glute bridge', TODAY_VIEW, []); expect(no.change).toBeUndefined(); expect(no.text).toContain('Starts on the floor'); expect(answer(beginWorkout(f, todays(f)!, T0), 'use glute bridge instead of goblet squat', LIVE, []).change).toBeUndefined(); });
  test('what someone would rather skip is never offered, but is theirs to choose, and help is said', () => {
    const rather = sample(), help = sample(); rather.profile = { ...rather.profile, rather: ['floor'] }; help.profile = { ...help.profile, helped: ['floor'] };
    expect((answer(rather, 'Something for my hips', TODAY_VIEW, []).picks ?? []).map((x) => x.id)).not.toContain('glute-bridge'); expect(done(rather, 'Add glute bridge').next).not.toBe(rather); expect(answer(help, 'Add glute bridge', TODAY_VIEW, []).text).toContain('a chair beside you');
  });
  test('the past is answered with a log, and it says it is an AI', () => { const a = answer(sample(), 'When did I last do goblet squat?', TODAY_VIEW, []); expect(a.logs![0]).toMatchObject({ name: 'Goblet squat' }); expect(a.logs![0].moves[0].sets[0]).toMatchObject({ reps: 10, load: 25 }); expect(answer(sample(), 'Are you a real person?', TODAY_VIEW, []).text).toContain('I’m an AI, not a person'); });
});

test('a loose remark in a workout changes nothing Coach knows, and “remember” still does', () => {
  const loose = answer(live(), 'We only have a yoga mat here', LIVE, []); expect([loose.keep, loose.change, loose.remember]).toEqual([undefined, undefined, undefined]);
  expect(answer(live(), 'remember we only have a yoga mat', LIVE, []).remember).toBe('We only have a yoga mat');
});

describe('Coach on screen', () => {
  test('a change shows behind it at once, with what changed and the way back', async () => {
    await open('today'); await tap('coach-button'); await type('coach-input', 'I only have twenty minutes'); await tap('coach-send');
    expect(name('start')).toBe('Start Full body, 20 minutes'); expect(within(by('notice')).getByLabelText('Time: was 35, now 20 min', hidden)).toBeTruthy();
    await tap('undo'); expect(name('start')).toBe('Start Full body, 35 minutes'); expect(text('Put back as it was')).toBe(1); expect(no('undo')).toBeNull();
    await type('coach-input', 'make it lighter'); await tap('coach-send'); await type('coach-input', 'undo that'); await tap('coach-send'); await tap('coach-earlier'); expect(text('make it lighter')).toBe(1); await tap('coach-earlier');
    await tap('sheet-close'); expect(no('coach-input')).toBeNull(); await tap('coach-button'); expect(no('coach-earlier')).toBeTruthy();
  });
  test('it knows the live set, and help is one tap from a warning', async () => {
    await open('workout', undefined, { coach: '1' }); expect(text('Goblet squat, set 1 of 3') + text('Goblet squat, set 2 of 3')).toBe(1);
    await type('coach-input', 'my chest hurts'); await tap('coach-send'); expect(by('coach-stop')).toBeTruthy(); await tap('coach-link-get-help'); expect(no('coach-stop')).toBeNull();
  });
  test('talking shows the words as they come, waits while they are fixed, and sends only on a tap', async () => {
    await open('today'); await tap('coach-button'); expect(no('coach-talking')).toBeNull(); await tap('coach-mic'); expect(text('Listening')).toBe(1); expect(by('coach-heard').props.accessibilityState?.disabled).toBe(true);
    const wait = (ms: number) => act(async () => { jest.advanceTimersByTime(ms); }); await wait(1400); expect(text('We can hear you')).toBe(1); const some = by('coach-words').props.value as string; expect(some).toBe('I');
    await fireEvent(by('coach-words'), 'focus'); await wait(3000); expect(by('coach-words').props.value).toBe(some); expect(text('Paused while you fix it')).toBe(1); await type('coach-words', 'make today shorter'); await fireEvent(by('coach-words'), 'blur');
    await tap('coach-heard'); expect(name('start')).toBe('Start Full body, 20 minutes');
    await tap('coach-mic'); await tap('coach-type'); expect(by('coach-input')).toBeTruthy();
  });
  test('it says so when it hears nothing', async () => { await open('today', undefined, { coach: 'silent' }); await act(async () => { jest.advanceTimersByTime(2700); }); expect(text('We are not hearing anything')).toBe(1); await tap('coach-again'); expect(text('Listening')).toBe(1); });
  test('all eight limits show their answer and can be changed, and the plan follows', async () => {
    await open('about-you'); for (const id of limitIds) expect(name(`hard-${id}`)).toContain('Fine for you');
    await tap('hard-overhead'); await tap('hard-overhead-rather'); expect(name('hard-overhead')).toContain('You’d rather not'); await tap('hard-overhead-help'); expect(name('hard-overhead')).toContain('You can with help'); await tap('hard-overhead-fine'); await tap('hard-overhead');
    await tap('hard-floor'); await tap('hard-floor-cant'); expect(text('Left out from now on, in your plan too.')).toBe(1); await tap('tab-today'); expect(no('today-dead-bug')).toBeNull(); await tap('undo'); expect(by('today-dead-bug')).toBeTruthy();
  });
  test('About you can be added to, changed and deleted', async () => {
    await open('about-you', 'limits'); await type('about-input', 'I like short sets'); await tap('about-send'); expect(by('note-2').props.value).toBe('I like short sets'); await type('note-2', 'I like long sets'); expect(by('note-2').props.value).toBe('I like long sets');
    await tap('forget-0'); expect(no('note-2')).toBeNull(); await tap('clear-knee'); expect(no('clear-knee')).toBeNull(); await tap('undo'); expect(by('clear-knee')).toBeTruthy(); await tap('clear-doctor'); expect(no('clear-doctor')).toBeNull();
    await flip('coach-notice'); expect(text(/You usually train/)).toBe(0); await tap('forget-talk'); await tap('forget-all'); expect(no('note-0')).toBeNull();
  });
});

describe('what a doctor said to avoid', () => {
  const told = (words: string): Facts => { const f = sample(); return { ...f, sessions: [], workouts: f.workouts.map((w) => ({ ...w, done: undefined })), areas: { body: { avoid: words } } }; };
  const start = (words: string) => render(<WholeApp start={() => ({ ...launch('today'), ...told(words) })} />);
  test('Start brings Coach first, just once, and the plan follows what they say', async () => {
    await start('No twisting'); await tap('start'); expect(no('log')).toBeNull(); expect(text('Before your first workout')).toBe(1); expect(text(/“No twisting”/)).toBe(1);
    await tap('coach-pick-dead-bug'); expect(no('today-dead-bug')).toBeNull(); await tap('undo'); expect(by('today-dead-bug')).toBeTruthy(); await tap('coach-pick-dead-bug'); await fireEvent.press(screen.getByLabelText('Nothing else does', hidden)); await tap('coach-link-workout'); expect(by('skip-warm-up')).toBeTruthy();
  });
  test('words that sound like one of the eight are asked about, never assumed', () => {
    const f = told('Lifting over my head'), a = answer(f, 'Go through what I was told to avoid', TODAY_VIEW, []); expect(a.change).toBeUndefined(); expect(a.text).toContain('reaching overhead'); const yes = done(f, a.picks![0].say);
    expect(limitWord(yes.next, 'overhead')).toBe('cant'); expect(yes.next.workouts.filter((w) => w.date >= TODAY).flatMap((w) => w.moves).some((m) => limits.overhead.out(movementById[m.id]))).toBe(false); expect(differences(f, yes.next)!.rows[0]).toEqual({ label: 'Never offered', now: 'Reaching overhead' });
  });
  test('what is taken out is no longer suggested anywhere, and stays theirs to choose', () => { const f = takeOut(told('No twisting'), 'dead-bug'); expect([fits(f, 'dead-bug'), mayChoose(f, 'dead-bug')]).toEqual([false, true]); for (const w of f.workouts) expect(w.moves.length).toBeGreaterThan(0); });
  test('someone who was told nothing starts straight away', async () => { await start(''); await tap('start'); expect(by('skip-warm-up')).toBeTruthy(); });
});

describe('a group', () => {
  test('it speaks only of people who have started', () => { expect(crewLine(groups[0].friends)).toBe('Robin is working out now. Jo is done for today.'); expect(crewLine(groups[1].friends)).toBe('Quiet so far today.'); expect(crewLine([])).toBe('Only you so far.'); for (const g of [...groups, ...moreGroups]) expect(crewLine(g.friends)).not.toMatch(/not|late|behind|missed/i); });
  test('one tap sends a cheer, says so, and can be taken back', async () => { await open('people'); await tap('cheer-robin'); expect(text('Cheer sent to Robin.')).toBe(1); expect(name('cheer-robin')).toContain('Cheer sent'); await tap('undo'); expect(name('cheer-robin')).toContain('Send a cheer'); });
  test('a bigger group shows three people and the way to the rest', async () => { await open('people', 'big'); await tap('crew-more'); expect(text('12 people')).toBe(1); await tap('everyone'); expect(no('everyone')).toBeNull(); });
  test('invitations can be looked at or turned down', async () => {
    await open('people'); await tap('decline-sunday'); expect(no('asked-sunday')).toBeNull(); await tap('undo'); await tap('look-sunday');
    expect(within(by('as-they-see')).getByText('Keeps their week private', hidden)).toBeTruthy(); await flip('sees-week'); expect(within(by('as-they-see')).getByText('1 of 3 this week', hidden)).toBeTruthy();
    await tap('join-yes'); expect(text('12 people')).toBe(1); expect(name('what-they-see')).toBe('They see your week');
  });
  test('with no group, someone can start one or use a code', async () => {
    await open('people', 'none'); await tap('crew-start'); await type('group-code', 'nope'); await tap('group-look'); expect(text(/No group has that code/)).toBe(1); await type('group-code', 'sunda-2746'); await tap('group-look'); expect(by('join-sheet')).toBeTruthy(); await tap('sheet-close');
    await type('group-name', 'Lunch lifters'); await tap('group-make'); expect(text('Lunch lifters')).toBeGreaterThan(0); expect(by('invite-code')).toBeTruthy(); await tap('invite-copy');
  });
  test('what they see, quiet, unblocking and leaving are all in Manage', async () => {
    await open('group'); await tap('group-manage'); await flip('sees-started'); await flip('sees-week'); expect(within(by('as-they-see')).getByText('Keeps their week private', hidden)).toBeTruthy(); await flip('mute'); expect(text('Quiet. You can still read them here.')).toBe(1);
    await tap('manage-reed'); await tap('block'); expect(by('unblock-reed')).toBeTruthy(); await tap('unblock-reed'); expect(no('unblock-reed')).toBeNull();
    await tap('leave-group'); expect(text('You left Morning crew.')).toBe(1); expect(no('chat-movers')).toBeNull(); await tap('undo'); expect(by('chat-movers')).toBeTruthy();
  });
  test('someone can be reported from their name', async () => { await open('group'); await tap('person-sam'); await tap('report'); await tap('reason-1'); await tap('report-send'); expect(text(/Report sent/)).toBe(1); });
});

describe('the chat', () => {
  test('write, reply, cheer, delete, report and block', async () => {
    await open('group', undefined, { view: 'chat' }); await type('group-input', 'Good morning'); await tap('group-send'); expect(text('Good morning')).toBe(1); await tap('more-you-0'); await tap('delete-message'); expect(text('Good morning')).toBe(0);
    await tap('more-replies'); expect(text('Maybe after work.')).toBe(1); await tap('more-replies'); expect(text('Maybe after work.')).toBe(0);
    await tap('reply-m3'); await tap('reply-stop'); expect(no('reply-input')).toBeNull(); await tap('reply-m3'); await type('reply-input', 'Go Robin'); await tap('reply-send'); expect(text('Go Robin')).toBe(1); await tap('like-m3'); expect(name('like-m3')).toContain('Take back'); await tap('like-m3');
    await tap('more-m3'); await tap('report'); await tap('reason-0'); await tap('report-send'); expect(text('Starting mine now.')).toBe(0);
    await tap('more-m2'); await tap('block'); expect(text('Third one done. Split squats felt steady for once.')).toBe(0);
  });
  test('sets logged there reach both the chat and the history', async () => {
    await open('group', undefined, { view: 'chat' }); await tap('chat-add'); await tap('add-log'); await type('log-search', 'zzz'); expect(text('No movement by that name')).toBe(1); await type('log-search', 'goblet'); await tap('log-goblet-squat'); await tap('log-more'); await tap('log-save');
    expect(text('Saved, and told to Morning crew.')).toBe(1); expect(text('Goblet squat')).toBeGreaterThan(0); await tap('tab-progress'); await tap('coach-button'); await type('coach-input', 'When did I last do goblet squat?'); await tap('coach-send'); expect(text(/Wednesday, Jan 6/)).toBeGreaterThan(0);
  });
  test('a past workout goes to the chosen groups, without weights when asked', async () => {
    await open('share'); await tap('to-family'); expect(name('share-send')).toBe('Send to 2 groups'); await tap('to-movers'); await tap('to-family'); expect(name('share-send')).toBe('Choose a group'); await tap('to-movers');
    expect(text(/\d+ lb/)).toBeGreaterThan(0); await flip('share-weights'); expect(text(/\d+ lb/)).toBe(0); await type('share-note', 'Felt good'); await tap('share-send'); expect(text('Shared with Morning crew.')).toBe(1); await tap('chat-movers'); expect(text('Felt good')).toBe(1); expect(text('Weights left out')).toBe(1);
  });
  test('on hold, writing stays open and logging does not', async () => { await render(<WholeApp start={() => { const s = launch('chat-log'); return { ...s, profile: { ...s.profile, onHold: true } }; }} />); expect(text('Your workouts are on hold')).toBe(1); expect(no('log-search')).toBeNull(); });
});

describe('a trainer or therapist', () => {
  test('nothing changes until someone says yes, and it can be undone', async () => {
    await open('trainer'); await flip('pro-sore'); await tap('pro-link'); await tap('pro-copy'); await tap('pro-cancel'); await tap('pro-link'); await tap('pro-opens'); expect(text('A real person, not Coach')).toBe(1);
    await tap('use-steady'); expect(no('idea-steady')).toBeNull(); await tap('undo'); await tap('leave-steady'); await tap('use-bridge'); await type('pro-input', 'Thank you'); await tap('pro-send'); expect(text('Thank you')).toBe(1);
    await flip('pro-plan'); await flip('pro-workouts'); await tap('pro-end'); expect(text('Dana can’t see anything now')).toBe(1); expect(no('idea-steady')).toBeNull();
  });
  test('a suggestion that breaks a limit is never offered as one tap', async () => { await open('trainer', 'floor'); expect(no('use-bridge')).toBeNull(); await tap('tell-bridge'); expect(text(/Is there another/)).toBe(1); });
});

describe('warning signs in what someone says', () => {
  const NOW_SIGNS = [
    ['swollen', ['my ankle is swollen', 'swelling in my knee', 'my calf is swollen', 'my calf hurts', 'there’s pain in my left calf', 'No, swelling in my knee', 'my knee is hot and red']],
    ['numb', ['my hand is numb', 'tingling in my fingers', 'I can’t feel my toes', 'my arm has gone weak', 'my leg keeps getting weaker', 'no swelling but it’s numb']],
    ['fall', ['I fell', 'I fell this morning and feel sick', 'I had a bad fall', 'I twisted my ankle', 'I hit my head', 'I can’t put weight on it', 'I cannot walk on it', 'I fell last month and my hip hurts']],
    ['severe', ['severe pain', 'severe pain in my back', 'sudden pain in my neck', 'my knee hurts really bad', 'worst headache', 'pain is 9 out of 10', 'I’m in agony']],
  ] as const;
  test.each(NOW_SIGNS.flatMap(([id, all]) => all.map((said) => [said, id] as const)))('"%s" opens the page for "%s", 911 first, in a workout or not', (said, id) => {
    for (const [f, at] of [[sample(), TODAY_VIEW], [live(), LIVE]] as const) {
      const a = answer(f, said, at, []); expect(a).toMatchObject({ stop: 'now', sign: id }); expect(a.text).toMatch(/^Call 911/); expect(a.text).toContain('get medical help now'); expect(a.text).not.toMatch(/today|see a doctor/); expect(a.links![0]).toMatchObject({ to: ['get-help', { sign: id }], stop: true });
      expect([a.change, a.keep, a.picks?.some((x) => /skip/i.test(x.label))]).toEqual([undefined, undefined, false]); expect(a.links!.some((x) => x.pause)).toBe(!!f.live);
    }
    // The same page from every version’s own Coach, and from talking during a workout.
    for (const a of [crewAnswer(sample(), said, []), reasonsAnswer(sample(), said, null), tallyReply(sample(), said)]) expect(a).toMatchObject({ stop: 'now', sign: id });
    expect(ask(sample(), said, { page: 'today' })).toMatchObject({ go: ['get-help', { sign: id }], hold: true }); for (const reply of [replyTo, tallyTo]) expect(reply(live(), said)).toMatchObject({ help: 'get-help', sign: id });
  });
  test('two signs at once say when to call 911 for both', () => { const a = answer(sample(), 'I fell and my wrist is numb', TODAY_VIEW, []); expect(a.sign).toBe('numb'); expect(a.text).toContain('numb and weak'); expect(a.text).toContain('hit your head'); });
  test.each(['my knee is a bit sore', 'my calves are sore', 'my knee hurts, no swelling', 'my calf raises hurt my knee', 'no swelling or numbness', 'I fell asleep early', 'I fell behind on my plan', 'I fell last year', 'I want better balance so I don’t fall', 'I can’t feel my glutes', 'my left arm is weaker than my right', 'I can’t put weight on the bar', 'not too bad'])('"%s" stays calm', (said) => { for (const [f, at] of [[sample(), TODAY_VIEW], [live(), LIVE]] as const) { const a = answer(f, said, at, []); expect(a.stop).toBeUndefined(); expect(a.text).not.toContain('911'); } });
  test('what stays or slowly gets worse is for a doctor or physical therapist, and says what would change that', () => { for (const said of ['it’s getting worse', 'my knee popped', 'it wakes me']) { const a = answer(sample(), said, TODAY_VIEW, []); expect(a.stop).toBe('see'); expect(a.text).toMatch(/stays or slowly gets worse, see a doctor or physical therapist.*swells, goes numb.*get medical help now/); expect(a.links![0].stop).toBe(true); } });
});

describe('one sore calf or thigh', () => {
  const hear = (said: string) => answer(sample(), said, TODAY_VIEW, []), EVERY = [[sample(), TODAY_VIEW], [live(), LIVE]] as const;
  test.each([['my calf is sore', 'calf'], ['My left calf is a bit sore', 'calf'], ['one of my calves is sore', 'calf'], ['my calves are sore, more on the left', 'calf'], ['my calf is sore after the warm-up', 'calf'], ['my calf is sore, no swelling', 'calf'], ['my calf is sore and getting worse', 'calf'], ['my right thigh is sore', 'thigh'], ['sore hamstring', 'thigh'], ['my leg is sore', 'leg']] as [string, Leg][])('"%s" is asked about before it stays calm', (said, leg) => {
    for (const [f, at] of EVERY) { const a = answer(f, said, at, []); expect(a.asks).toBe(leg); expect(a.stop).toBeUndefined(); expect(a.change).toBeUndefined(); expect(a.text).toMatch(new RegExp(`your ${leg} swollen, throbbing, warm or a different color.*no clear reason\\?$`)); expect(a.picks!.map((x) => x.label)).toEqual(['Yes', 'Not sure', 'No']); }
    for (const a of [crewAnswer(sample(), said, []), tallyReply(sample(), said)]) expect(a.asks).toBe(leg); expect(reasonsAnswer(sample(), said, null)).toMatchObject({ asks: leg, options: expect.arrayContaining([legSays(leg).unsure]) }); expect(ask(sample(), said, { page: 'today' })).toMatchObject({ asks: leg, choices: [{ text: 'Yes' }, { text: 'Not sure' }, { text: 'No' }] });
    for (const reply of [replyTo, tallyTo]) { const r = reply(live(), said); expect(r).toMatchObject({ asks: leg }); expect(r.help).toBeUndefined(); expect(r.picks).toHaveLength(3); }
  });
  test.each(['calf', 'thigh', 'leg'] as const)('%s: yes and not sure open the page, and only a clear no stays calm', (leg) => {
    for (const [f, at] of EVERY) { for (const said of [legSays(leg).yes, legSays(leg).unsure]) { const a = answer(f, said, at, []); expect(a).toMatchObject({ stop: 'now', sign: 'swollen' }); expect(a.text).toMatch(/^Call 911/); } const a = answer(f, legSays(leg).no, at, []); expect([a.stop, a.asks]).toEqual([undefined, undefined]); expect(a.text).toMatch(/swells, throbs, feels warm or changes color, get medical help now/); expect(a.links!.some((x) => x.stop)).toBe(true); }
    for (const reply of [replyTo, tallyTo]) { expect(reply(live(), legSays(leg).unsure)).toMatchObject({ help: 'get-help', sign: 'swollen' }); expect(reply(live(), legSays(leg).no).help).toBeUndefined(); }
  });
  test('the same answers in someone’s own words', () => {
    const says = legSays('calf'), to = (list: string[], is: string) => list.forEach((x) => expect([x, replyAbout(x, 'calf')]).toEqual([x, is]));
    to(['yes', 'Yes it is', 'not sure', 'I don’t know', 'maybe', 'a little', 'it’s warm', 'no but I don’t know why', 'not really', 'I think so'], says.yes); to(['no', 'Nope.', 'none of those', 'no, just sore', 'no, I ran yesterday'], says.no); to(['no swelling', 'no, it’s not swollen', 'just sore'], 'My calf is sore');
    expect(replyAbout('What did I do last time?', 'calf')).toBe('What did I do last time?'); expect(replyAbout('yes')).toBe('yes'); expect(hear(replyAbout('no, and I can’t catch my breath', 'calf')).sign).toBeUndefined(); expect(hear(replyAbout('no, and I get winded', 'calf')).text).toMatch(/Call 911/);
  });
  // A no to the question is never a no to another sign in the same answer.
  test.each([['No, but my foot is numb', 'numb'], ['No, my toes are tingling', 'numb'], ['No, but I fell on it', 'fall'], ['No, I can’t put weight on it', 'fall'], ['No but I hit my head', 'fall'], ['No, but the pain is severe', 'severe'], ['Nope, it just hurts really badly', 'severe'], ['No, but my other leg is swollen', 'swollen'], ['No, but I have a fever', 'swollen'], ['No, but I have chills', 'swollen'], ['No, but I don’t feel well', 'swollen'], ['No, it’s swollen', 'swollen'], ['No, but I feel dizzy', undefined], ['No, but my chest is tight', undefined], ['Yes, and my foot is numb', 'numb']] as [string, string | undefined][])('asked about a sore calf, "%s" still leads to help now', (said, sign) => {
    for (const leg of ['calf', 'thigh', 'leg'] as const) for (const [f, at] of EVERY) { const a = answer(f, replyAbout(said, leg), at, []); expect([a.stop, a.sign]).toEqual(['now', sign]); expect(a.text).toMatch(/Call 911/); if (/^Yes/.test(said)) expect(a.text).toMatch(/chills/); }
    for (const reply of [replyTo, tallyTo]) expect(reply(live(), replyAbout(said, 'calf'))).toMatchObject({ help: 'get-help', sign });
  });
  test('asked about a sore calf, a no with anything else in it is not a clear no', () => {
    for (const said of ['No, my foot has gone white', 'No, but it looks strange', 'No, it’s hard as a rock', 'No, it’s not fine', 'no numbness']) expect([said, hear(replyAbout(said, 'calf')).asks]).toEqual([said, 'calf']);
    expect(hear(replyAbout('No, but it’s getting worse', 'calf')).stop).toBe('see'); expect(hear(replyAbout('No, but my knee hurts', 'calf')).links!.some((x) => x.stop)).toBe(true); for (const said of ['No, I know why, I did squats', 'None of those, thanks', 'no, it’s sore from running']) expect(replyAbout(said, 'calf')).toBe(legSays('calf').no);
  });
  // It was there before, or it is there a little, or the answer is only half of one: asked again.
  test.each(['No, it did last night', 'No, it did yesterday', 'No, it was this morning', 'No, only last night', 'No, only in the morning', 'No, only a little', 'No, just a bit', 'No, a bit', 'No, all of those', 'No, all of them', 'No, it is', 'No, it did', 'No, I think it is', 'No, it did last night after my run', 'No, only after running', 'No, just after running', 'No, last night', 'No, just a bit after I ran', 'No, only when I run', 'No, sometimes', 'No, it was', 'No, it has', 'No, at night', 'No, I do', 'No, some of those', 'No, one of those', 'Nope, it was earlier', 'Nah, a little bit', 'None of those now', 'No longer', 'Not anymore', 'No, not now', 'No, not any more', 'Nothing much', 'Nothing now', 'No, yesterday', 'No, it was yesterday, I ran', 'No, my foot has gone white', 'No, there’s a lump', 'No, I had a clot before', 'No, I had surgery last month', 'No, I was on a long flight', 'No, but it looks strange', 'No, it feels tight', 'No, it’s hard', 'No, I don’t think so', 'I don’t think so', 'it did last night', 'only last night', 'sometimes', 'only in the morning', 'none yet', 'no swelling', 'no, it’s not swollen', 'No, it was sore and it did last night', 'No, just', 'Nothing but the usual'])('asked about a sore calf, "%s" is not a clear no', (said) => { for (const leg of ['calf', 'thigh', 'leg'] as const) expect(hear(replyAbout(said, leg)).asks).toBe(leg); for (const reply of [replyTo, tallyTo]) expect(reply(live(), replyAbout(said, 'calf')).asks).toBe('calf'); });
  test.each(['no', 'No.', 'nope', 'nah', 'No no', 'No thanks', 'No, I’m fine', 'No, all good', 'none', 'None of those', 'none of them', 'neither', 'Nothing', 'nothing like that', 'Not at all', 'No, none of those', 'no, none', 'None of those, thanks', 'no, just sore', 'No, just a bit sore', 'No, it’s just sore', 'No, only a little sore', 'no, I ran yesterday', 'Nah just sore from squats', 'No, it was leg day', 'No, I know why', 'No, I know why, I did squats', 'No, it’s from running', 'No, it’s sore from running', 'no, I think it’s from running', 'No, just tired', 'No, it’s sore because I ran yesterday', 'No, I did leg day yesterday', 'No, I worked out yesterday', 'No, none of those in my calf', 'no, it isn’t swollen, warm or anything', 'No, my calf is just sore', 'No, but it’s sore from my run'])('asked about a sore calf, "%s" is a clear no', (said) => { for (const leg of ['calf', 'thigh', 'leg'] as const) expect(replyAbout(said.replace('calf', leg), leg)).toBe(legSays(leg).no); });
  test.each(['my calf is sore and I have a fever', 'my calf is sore and warm', 'my calf is throbbing', 'my calf is sore for no reason', 'I don’t know why my calf is sore', 'there’s a red patch on my calf', 'my thigh is swollen', 'my calves are throbbing', 'my calves are sore and the left one is warm'])('"%s" opens the page without asking', (said) => { for (const [f, at] of EVERY) expect(answer(f, said, at, [])).toMatchObject({ stop: 'now', sign: 'swollen' }); });
  test.each(['my calf is sore and I’m out of breath', 'my calf is sore and I’m a bit breathless', 'my calves are sore and I get winded', 'my thigh is sore and my chest feels odd', 'my calf is sore and I have chest pain'])('"%s" is 911 straight away', (said) => { for (const [f, at] of EVERY) { const a = answer(f, said, at, []); expect(a.stop).toBe('now'); expect(a.asks).toBeUndefined(); expect(a.text).toMatch(/^Stop now.*Call 911/); } });
  test.each(['my calves are sore', 'both my calves are sore', 'my left and right calves are sore', 'my thighs are sore', 'my legs are sore', 'calf raises hurt my knee', 'leg press hurts my knee', 'my knee hurts when I lift my leg', 'how many sets left, my calves are sore', 'I did leg day and don’t know why my back is sore'])('"%s" stays calm, with no question', (said) => { for (const [f, at] of EVERY) { const a = answer(f, said, at, []); expect([a.stop, a.asks]).toEqual([undefined, undefined]); } });
  test('a typed yes opens the page, and a typed no stays calm', async () => {
    const send = async (words: string) => { await type('coach-input', words); await tap('coach-send'); };
    await open('today'); await tap('coach-button'); await send('my calf is sore'); expect(text('Not sure')).toBe(1); await send('no'); expect(no('coach-stop')).toBeNull(); expect(text(/If it swells, throbs/)).toBe(1);
    await send('my calf is sore'); await send('yes'); expect(by('coach-stop')).toBeTruthy(); await tap('coach-link-get-help'); expect(text(/Call 911 if you also have chills/)).toBeGreaterThan(0);
  });
});
