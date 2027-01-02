// Body and health: what is sore is left alone and given back, warning signs are never softened, and only being seen opens a hold.
import 'react-native-gesture-handler/jestSetup';
import { afterEach, describe, expect, jest, test, beforeEach } from '@jest/globals';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { Host } from '../../src/daylight/shared/Host';
import { Dimensions } from 'react-native';
import { versions } from '../../src/daylight/versions';
import { screens } from '../../src/whole/areas';
import { localStop, type Warning } from '../../src/features/adaptive/safety';
import { usual } from '../../src/whole/areas/body/numbers';
import { putWeights, weightsOf } from '../../src/whole/core/weights';
import { addSpot, answerSpot, comeBack, dropSpot, due, easeLive, goAway, keep, keptOf, lighten, newSpot, putAway, quietFor, seen, settle, settleLive } from '../../src/whole/areas/body/plan';
import { signById, signs, signsFor, strongest, topics, urgencyTitle, waitsFor, type Urgency } from '../../src/whole/areas/body/signs';
import { fits, leans, limitIds, places, soreSpots, spotsFrom } from '../../src/whole/core/care';
import { addDays, daysBetween, TODAY } from '../../src/whole/core/dates';
import { beginWorkout, endRest, logSet, swapMove, todays } from '../../src/whole/core/facts';
import { sample } from '../../src/whole/core/sample';
import { launch } from '../../src/whole/core/store';
import type { Facts } from '../../src/whole/core/types';
import { movementById } from '../../src/movements/data/movements';
import { WholeApp } from '../../src/whole/Shell';

jest.mock('../../src/movements/figure/Moving', () => ({ Moving: () => null }));
afterEach(async () => { await cleanup(); });
const T0 = Date.UTC(2027, 0, 6, 12), hidden = { includeHiddenElements: true };
const open = (at: string, state?: string, p?: Record<string, string>) => render(<WholeApp start={() => launch(at, state, false, p)} />), press = async (...ids: string[]) => { for (const id of ids) await fireEvent.press(screen.getByTestId(id)); };
const ahead = (f: Facts) => f.workouts.filter((w) => !w.done && w.date >= TODAY), plan = (f: Facts) => JSON.stringify(f.workouts), knee = (more = {}) => newSpot({ place: 'knee', side: 'left', feel: 'hurts', ...more }), spotOf = (f: Facts) => soreSpots(f)[0];

describe('warning signs', () => {
  const rank: Record<Urgency, number> = { now: 4, help: 3, today: 2, soon: 1 }, route = { emergency: 4, urgent: 3, same_day: 2, clinical_review: 1 };
  test('are never less urgent than the app’s own safety rules, alone or in pairs', () => {
    const ruled = signs.filter((x) => x.rule);
    for (const a of ruled) for (const b of ruled) expect([a.id, b.id, rank[strongest([a.id, b.id])!.urgency] >= route[localStop(new Set([a.rule, b.rule] as Warning[])).route]]).toEqual([a.id, b.id, true]);
  });
  test('the ones that need help now make everything wait, and say to call', () => {
    for (const x of signs.filter((y) => y.urgency === 'now')) { expect(x.waits).toBe('all'); expect(x.steps.join(' ')).toContain('Call 911'); }
    for (const x of places) expect(signsFor(x).length).toBeGreaterThan(4);
  });
  const first = (id: string) => signById(id)!.steps[0], rest = (id: string) => signById(id)!.steps.slice(1).join(' ');
  test('swollen, hot or red: 911 with chills or shivering, and otherwise now', () => {
    expect(signById('swollen')).toMatchObject({ urgency: 'help', waits: 'all' }); for (const x of [/^Call 911/, /chills/, /shivering/, /chest pain/, /trouble breathing/]) expect(first('swollen')).toMatch(x);
    for (const x of [/looked at now/, /fever/, /calf/, /emergency room/]) expect(rest('swollen')).toMatch(x);
  });
  test('numb, tingling or weak: 911 with weakness, suddenly or on one side, and now when it built up over days', () => {
    expect(signById('numb')).toMatchObject({ urgency: 'help', waits: 'all' }); for (const x of [/^Call 911/, /numb and weak/, /suddenly/, /one side/, /face or speech/]) expect(first('numb')).toMatch(x);
    for (const x of [/get medical help now/, /over days/, /an arm, a hand or a leg/]) expect(rest('numb')).toMatch(x);
  });
  test('after a fall: 911 for the head, neck, back or hip, and now for any other pain', () => {
    expect(signById('fall')).toMatchObject({ urgency: 'help', waits: 'all' }); for (const x of [/^Call 911/, /hit your head/, /neck, back or hip/]) expect(first('fall')).toMatch(x);
    for (const x of [/Call 911 too/, /can’t put weight on it/, /out of shape/, /anything else hurts/, /don’t feel well/, /get medical help now/]) expect(rest('fall')).toMatch(x);
  });
  test('sudden or severe: 911 first, and an emergency room for anything else', () => {
    expect(signById('severe')).toMatchObject({ urgency: 'help', waits: 'all' }); for (const x of [/^Call 911/, /head, neck, back or belly/, /chest pain/, /trouble breathing/]) expect(first('severe')).toMatch(x);
    for (const x of [/^Call 911 too/, /weakness/, /less urine/, /fainting/, /confusion/, /emergency room now/, /Don’t drive yourself/, /no safe way there, call 911/]) expect(rest('severe')).toMatch(x);
  });
  test('none of the four says today, and every sign that needs help now makes everything wait', () => { for (const id of ['severe', 'swollen', 'numb', 'fall']) expect(signById(id)!.steps.join(' ')).not.toMatch(/today|soon/i); for (const x of signs.filter((y) => y.urgency === 'now' || y.urgency === 'help')) expect([x.id, x.waits]).toEqual([x.id, 'all']); });
  test('say nothing about causes', () => { for (const x of [...signs.flatMap((y) => [y.name, ...y.steps]), ...topics.flatMap((y) => [y.name, y.sub])]) expect(x).not.toMatch(/strain|sprain|tear|arthritis|diagnos|—/i); });
});

describe('the plan around a sore spot', () => {
  test.each(places.map((x) => [x]))('hurting %s leaves nothing that leans on it, and taking it back restores the plan', (place) => {
    const before = settle(sample()), f = addSpot(before, newSpot({ place, feel: 'hurts' }));
    for (const w of ahead(f)) for (const m of w.moves) expect([m.id, leans(m.id, place) < 2]).toEqual([m.id, true]);
    expect(plan(dropSpot(f, spotOf(f).id))).toBe(plan(before));
  });
  test('nothing changes in a plan that already fits', () => expect(plan(settle(sample()))).toBe(plan(sample())));
  test.each(limitIds.map((x) => [x]))('%s set as hard is kept out of every workout', (id) => {
    const f = settle({ ...sample(), profile: { ...sample().profile, limits: [id] } }); for (const w of ahead(f)) for (const m of w.moves) expect([m.id, fits(f, m.id)]).toEqual([m.id, true]);
    expect(plan(settle({ ...f, profile: { ...f.profile, limits: [] } }))).toBe(plan(sample()));
  });
  test('two spots and a limit together still give the whole plan back', () => {
    let f: Facts = { ...sample(), profile: { ...sample().profile, limits: ['floor'] } }; f = addSpot(addSpot(f, knee()), newSpot({ place: 'shoulders', feel: 'hurts' }));
    for (const x of soreSpots(f)) f = dropSpot(f, x.id); expect(plan(settle({ ...f, profile: { ...f.profile, limits: [] } }))).toBe(plan(sample()));
  });
  test('better gives movements back in steps, lighter, and then all of it', () => {
    let f = addSpot(sample(), knee()); expect(todays(f)!.moves.some((m) => m.id === 'goblet-squat')).toBe(false);
    f = answerSpot(f, spotOf(f), 'better'); expect(spotOf(f).stage).toBe(1); f = answerSpot(f, spotOf(f), 'better'); expect(spotOf(f).stage).toBe(2);
    const back = todays(f)!.moves.find((m) => m.id === 'goblet-squat')!; expect(back.sets[0].load).toBeLessThan(todays(sample())!.moves[0].sets[0].load!);
    f = answerSpot(f, spotOf(f), 'gone'); expect(soreSpots(f)).toEqual([]); expect(plan(f)).toBe(plan(sample()));
  });
  test('worse waits for someone to look, and is not asked away', () => { let f = addSpot(sample(), knee()); f = answerSpot(f, spotOf(f), 'worse'); expect(spotOf(f)).toMatchObject({ feel: 'wait', stage: 0 }); expect(due({ ...spotOf(f), ask: addDays(TODAY, -5) })).toBe(false); });
  test('a spot waiting to be looked at stays waiting, whatever is said about it later', () => {
    const f = addSpot(addSpot(sample(), knee({ feel: 'wait', signs: ['swollen'] })), newSpot({ place: 'knee', side: 'left', feel: 'sore' })); expect(soreSpots(f)).toHaveLength(1); expect(spotOf(f)).toMatchObject({ feel: 'wait', signs: ['swollen'] });
  });
  test('one yes opens the hold and the spot that started it, lighter first', () => {
    const f = seen(putAway(addSpot(sample(), knee({ feel: 'wait', signs: ['severe'] })), { from: 'sign', items: ['severe'] }, T0), 'go'); expect(f.profile.onHold).toBe(false); expect(spotOf(f)).toMatchObject({ feel: 'hurts', stage: 1, signs: [] });
  });
  test('ordinary soreness goes by itself', () => expect(soreSpots(addSpot(sample(), newSpot({ place: 'knee', feel: 'sore', since: addDays(TODAY, -9), ask: addDays(TODAY, -7) })))).toEqual([]));
  test('sets done in an open workout stay as they are', () => {
    const live = endRest(logSet(beginWorkout(sample(), todays(sample())!, T0), T0)), f = settleLive(addSpot(live, newSpot({ place: 'chest', feel: 'hurts' })));
    expect(f.live!.done).toEqual(live.live!.done); expect(f.live!.moves[0]).toEqual(live.live!.moves[0]); for (const m of f.live!.moves.slice(1)) expect(leans(m.id, 'chest')).toBeLessThan(2);
  });
  test('only movements the library has stand in', () => { for (const place of places) for (const w of ahead(addSpot(sample(), newSpot({ place, feel: 'hurts' })))) for (const m of w.moves) expect(movementById[m.id]).toBeTruthy(); });
});

describe('what set-up says', () => {
  const said = (patch: Partial<Facts['profile']>): Facts => ({ ...sample(), profile: { ...sample().profile, ...patch } });
  test('with help stays in the plan; rather not is swapped once and then theirs to choose', () => {
    expect(plan(settle(said({ helped: ['bend', 'overhead'] })))).toBe(plan(sample())); expect(plan(settle(said({ rather: ['bend'] })))).toBe(plan(sample()));
    const f = settle(said({ rather: ['bend'] }), ['bend']), has = (x: Facts) => ahead(x).some((w) => w.moves.some((m) => m.id === 'dumbbell-hinge')); expect(has(sample())).toBe(true); expect(has(f)).toBe(false);
    const both = addSpot(f, knee()); expect(has(both)).toBe(false); expect(has(dropSpot(both, spotOf(both).id))).toBe(false); expect(plan(settle({ ...f, profile: { ...f.profile, rather: [] } }))).toBe(plan(sample()));
  });
  test('one they chose themselves stays, and comes back after a sore spot; one they did not choose is never put back', () => {
    const bend = (w: Facts['workouts'][number]) => w.moves.find((m) => m.id === 'dumbbell-hinge'), today = (x: Facts) => ahead(x)[0];
    const out = settle(said({ rather: ['bend'] }), ['bend']), key = bend(ahead(sample())[0])!.key, mine = swapMove(out, today(out).id, key, 'dumbbell-hinge'); expect(bend(today(settle(mine)))).toBeTruthy();
    const back = newSpot({ place: 'lower-back', feel: 'hurts' }), sore = addSpot(mine, back); expect(bend(today(sore))).toBeUndefined(); expect(bend(today(dropSpot(sore, spotOf(sore).id)))).toBeTruthy();
    const later = addSpot(sample(), back), told: Facts = { ...later, profile: { ...later.profile, rather: ['bend'] } }; expect(bend(today(dropSpot(told, spotOf(told).id)))).toBeUndefined();
  });
  test('an old spot is asked about later, and can hurt again or be let go', () => {
    const f: Facts = { ...sample(), areas: { body: { sore: spotsFrom(['knee'], false) } } }, spot = spotOf(f); expect(spot.feel).toBe('careful'); expect(due(spot)).toBe(false);
    expect(soreSpots(answerSpot(f, spot, 'gone'))).toEqual([]); expect(spotOf(answerSpot(f, spot, 'again'))).toMatchObject({ feel: 'hurts', stage: 0 }); expect(spotOf(answerSpot(f, spot, 'same')).ask).toBe(addDays(TODAY, 14));
  });
  test('a hold from set-up opens with one yes', () => { const f = seen({ ...said({ onHold: true }), areas: { body: { sore: spotsFrom(['knee'], true) } } }, 'go'); expect(f.profile.onHold).toBe(false); expect(spotOf(f)).toMatchObject({ feel: 'hurts', stage: 1 }); });
  test('the three answers can be changed here, and the doctor’s words stay', async () => {
    await open('limits'); await press('limit-floor', 'limit-floor-help'); expect(screen.getByText(/Kept, with a chair/)).toBeTruthy(); await press('limit-floor-cant'); await fireEvent.changeText(screen.getByTestId('avoid'), 'No twisting'); await press('save-limits'); expect(screen.getByText('Your plan fits that now.')).toBeTruthy();
    expect(screen.getByText(/Told to avoid: No twisting/)).toBeTruthy(); await press('go-limits'); expect(screen.getByDisplayValue('No twisting')).toBeTruthy(); expect(screen.getByText('I can’t')).toBeTruthy();
  });
});

describe('a hold', () => {
  test('saves what was logged, and opens only with a yes', () => {
    const live = logSet(beginWorkout(sample(), todays(sample())!, T0), T0), f = putAway(live, { from: 'sign', items: ['heart'] }, T0 + 60_000);
    expect(f.live).toBeNull(); expect(f.sessions).toHaveLength(sample().sessions.length + 1); expect(f.profile.onHold).toBe(true);
    for (const said of ['not-yet', 'unclear'] as const) { const g = seen(f, said); expect(g.profile.onHold).toBe(true); expect(keptOf(g).hold!.said).toBe(said); }
    const g = seen(f, 'limits', ['floor']); expect(g.profile).toMatchObject({ onHold: false, limits: ['floor'] }); expect(ahead(g)[0].moves.every((m) => fits(g, m.id))).toBe(true);
  });
  test('being unsure waits just like a yes', () => { expect(waitsFor(['unsure'], ['unsure'])).toEqual(['unsure']); expect(waitsFor(['chest'], ['chest'])).toEqual(['chest']); expect(waitsFor(['heart'], [])).toEqual(['heart']); expect(waitsFor(['heart'], ['heart'])).toEqual([]); });
  test('from the questions: save, wait, be seen, open', async () => {
    await open('safety'); await press('topic-heart', 'save-safety'); expect(screen.getByTestId('hold')).toBeTruthy(); expect(screen.queryByTestId('undo')).toBeNull();
    await press('been-seen', 'said-not-yet', 'save-seen'); expect(screen.getByTestId('hold')).toBeTruthy(); await press('been-seen', 'said-go', 'save-seen'); expect(screen.getByTestId('start')).toBeTruthy();
  });
  test('reading the signs changes nothing; saying it is happening puts workouts away', async () => {
    await open('get-help'); await press('happening'); expect(screen.getByTestId('put-away')).toBeTruthy(); await press('put-away'); expect(screen.queryByTestId('put-away')).toBeNull(); await press('to-hold'); expect(screen.getByTestId('hold')).toBeTruthy();
  });
});

describe('unwell days and time off', () => {
  test('lighter is lighter, and a break waits without adding anything', () => {
    const f = sample(), w = todays(f)!, easy = todays(lighten(f, w.id))!; expect(easy.minutes).toBeLessThan(w.minutes); expect(easy.moves.length).toBeLessThan(w.moves.length);
    const away = goAway(f, 'ill', true); expect(todays(away)).toBeUndefined(); expect(ahead(away)).toHaveLength(ahead(f).length);
    const back = comeBack(away, addDays(TODAY, 1), 'easy', 5), [one, , three] = ahead(back); expect(one.date).toBe(addDays(TODAY, 1)); expect(one.moves[0].sets.length).toBeLessThanOrEqual(2); expect(three.moves).toEqual(ahead(f)[2].moves); expect(keptOf(back).away).toBeNull();
    expect(daysBetween(one.date, three.date)).toBe(daysBetween(ahead(f)[0].date, ahead(f)[2].date));
  });
  test('a break in the middle of a workout keeps the sets that are done', async () => {
    await open('unwell', 'workout'); await press('why-fever'); expect(screen.queryByTestId('way-ease')).toBeNull(); await press('way-break', 'unwell-do'); expect(screen.getByText('1 set saved. Rest up.')).toBeTruthy(); expect(screen.queryByTestId('live-strip')).toBeNull();
  });
  test('the rest of a workout can be lighter without touching what is done', () => {
    const live = endRest(logSet(beginWorkout(sample(), todays(sample())!, T0), T0)), f = easeLive(live); expect(f.live!.done).toEqual(live.live!.done); for (const m of f.live!.moves.slice(1)) expect(m.sets.length).toBeLessThanOrEqual(2); expect(f.live!.draft.load).toBeLessThan(live.live!.draft.load!);
  });
  test('a long quiet stretch is welcomed back once', () => { const f = { ...sample(), sessions: sample().sessions.filter((x) => x.date <= addDays(TODAY, -16)) }; expect(quietFor(f)).toBeGreaterThan(15); expect(quietFor(comeBack(f, TODAY, 'easy', 16))).toBe(0); expect(quietFor(sample())).toBe(0); });
  test('a fever offers rest, never a lighter workout, and Undo puts the day back', async () => {
    await open('unwell'); await press('why-fever'); expect(screen.queryByTestId('way-light')).toBeNull(); await press('unwell-do'); expect(screen.queryByTestId('start')).toBeNull(); await press('undo'); expect(screen.getByTestId('start').props.accessibilityLabel).toMatch(/^Start/);
  });
  test('after being ill, starting as before is not offered', async () => { await open('unwell', 'away'); expect(screen.getByTestId('come-back')).toBeTruthy(); expect(screen.queryByText('As before')).toBeNull(); });
});

describe('pointing at a place', () => {
  test('by name, then what today becomes, with Undo', async () => {
    await open('sore'); await press('by-name', 'place-knee', 'sore-next', 'feel-hurts', 'sore-next'); expect(screen.getByLabelText(/instead of Goblet squat/)).toBeTruthy();
    await press('sore-next'); expect(screen.queryByTestId('today-goblet-squat')).toBeNull(); await press('undo'); expect(screen.getByTestId('today-goblet-squat')).toBeTruthy();
  });
  test('a sign that can’t wait goes to help and puts workouts away', async () => { await open('sore', undefined, { place: 'lower-back' }); await press('sign-saddle', 'sore-next'); expect(screen.getByTestId('help-now')).toBeTruthy(); expect(screen.queryByTestId('undo')).toBeNull(); await press('tab-today'); expect(screen.queryByTestId('start')).toBeNull(); });
  test('in a workout: stop, decide, and go back to it', async () => {
    await open('today'); await press('start', 'change', 'hurts'); expect(screen.getByTestId('quick-knee')).toBeTruthy(); await press('quick-knee', 'sore-next', 'feel-hurts', 'sore-next', 'now-skip', 'sore-next');
    expect(screen.getByTestId('log')).toBeTruthy(); expect(screen.queryByText('Goblet squat')).toBeNull(); await press('undo'); expect(screen.getAllByText('Goblet squat').length).toBeGreaterThan(0);
  });
});

describe('health numbers', () => {
  test('someone new starts with none, and nothing is read until it is chosen', async () => {
    expect(weightsOf({ ...sample(), sessions: [] })).toEqual([]); expect(keptOf(sample()).reads).toEqual([]); expect(usual('sleep')).toBe('Usually about 7 hours');
    await open('health'); expect(screen.queryByTestId('read-sleep')).toBeNull(); await press('choose-reads'); expect(screen.getByTestId('save-reads').props.accessibilityState?.disabled ?? screen.getByTestId('save-reads').props['aria-disabled']).toBe(true);
    await fireEvent.press(screen.getByTestId('allow-sleep')); await press('save-reads'); expect(screen.getByTestId('read-sleep')).toBeTruthy(); expect(screen.queryByTestId('read-pulse')).toBeNull();
  });
  test('a weight can be added, and Undo takes it out', async () => {
    await open('health'); await press('go-weight', 'add-weight', 'weigh-up', 'save-weight'); expect(screen.getByTestId(`weight-${TODAY}`)).toBeTruthy(); await press('undo'); expect(screen.queryByTestId(`weight-${TODAY}`)).toBeNull();
  });
  test('keeping weight can be turned off without losing any', () => { const f = putWeights(sample(), { weightOff: true }); expect(weightsOf(f)).toHaveLength(weightsOf(sample()).length); });
});

describe('every moment has an address', () => {
  const mine = ['body', 'sore', 'spot', 'unwell', 'health', 'weigh', 'reads', 'safety', 'seen', 'limits', 'get-help'], all = mine.flatMap((name) => Object.keys(screens[name].states ?? { start: 1 }).map((state) => [name, state] as const));
  test.each(all)('%s, %s', async (name, state) => { await open(name, state); expect(screen.getByTestId('tab-today', hidden)).toBeTruthy(); });
});

describe('the headings, in the shared app and in every version', () => {
  const own = { ...screens }, apps = ['shared', ...Object.keys(versions)];
  const sizes = { window: Dimensions.get('window'), screen: Dimensions.get('screen') }; afterEach(() => { Object.assign(screens, own); Dimensions.set(sizes); });
  const show = async (app: string, at: string, p: Record<string, string> = {}, change = (f: Facts) => f) => {
    const version = versions[app], start = () => { const s = launch(at, undefined, false, p); return { ...s, ...change(s) }; };
    if (version) Object.assign(screens, version.screens); await render(version ? <Host version={version} start={start} /> : <WholeApp start={start} />);
  };
  const words = () => JSON.stringify(screen.toJSON());
  test.each(apps)('%s: every sign is on the list, and no heading is empty', async (app) => {
    await show(app, 'get-help'); for (const id of ['severe', 'numb', 'swollen', 'fall', 'sharp', 'worse', 'night']) expect(screen.getAllByTestId(`help-${id}`, hidden).length).toBeGreaterThan(0);
    expect(words()).toMatch(/See someone soon/); expect(words()).not.toMatch(/See someone today/);
  });
  test.each(apps.flatMap((app) => ['severe', 'swollen', 'fall', 'numb', 'sharp'].map((id) => [app, id] as const)))('%s: a spot with "%s" says how soon', async (app, id) => {
    const spot = knee({ feel: 'wait', signs: [id] }); await show(app, 'spot', { spot: 'sample-knee' }, (f) => addSpot(f, spot)); expect(words().toLowerCase()).toContain(urgencyTitle[signById(id)!.urgency].toLowerCase()); expect(words()).not.toMatch(/see someone about/i);
  });
  test.each(apps.flatMap((app) => ['severe', 'swollen', 'fall', 'numb'].map((id) => [app, id] as const)))('%s: picking "%s" leads to the Call button, with workouts put away', async (app, id) => {
    await show(app, 'sore', { place: 'knee' }); await fireEvent.press(screen.getByTestId(`sign-${id}`)); await fireEvent.press(screen.getByTestId('sore-next')); expect(screen.getAllByTestId('help-now').length).toBeGreaterThan(0); expect(screen.getAllByTestId('call').length).toBeGreaterThan(0); expect(words()).toMatch(/Call 911 (if|for)/);
  });
  test.each(apps)('%s: a sign Coach opened by itself still leads to all the signs', async (app) => {
    await show(app, 'get-help', { sign: 'swollen' }); expect(screen.getAllByTestId('call', hidden).length).toBeGreaterThan(0); const list = screen.queryByTestId('all-signs'); if (!list) return;
    await fireEvent.press(list); expect(screen.getAllByTestId('help-severe').length).toBeGreaterThan(0);
  });

  // On the smallest phone with large text, and with large text on any phone, the button comes before the words. Two versions keep it at the foot, always in view.
  describe.each<[string, number, number, number]>([['the smallest phone', 320, 568, 1], ['the smallest phone with large text', 320, 568, 2], ['large text', 402, 874, 2]])('on %s', (_size, width, height, fontScale) => {
    beforeEach(() => { const phone = { width, height, scale: 2, fontScale }; Dimensions.set({ window: phone, screen: phone }); });
    test.each(apps.flatMap((app) => ['the list', 'severe', 'swollen', 'numb', 'fall'].map((page) => [app, page] as const)))('%s: Call 911 is in view before the words of %s', async (app, page) => {
      const list = page === 'the list', first = list ? /Chest pain, pressure or tightness/ : /Call 911 (if|for) [a-z]/; await show(app, 'get-help', list ? {} : { sign: page }); const all = words().replace(/"accessibilityLabel":"[^"]*"/g, ''), call = all.indexOf('"testID":"call"'), said = all.search(first); expect([call > 0, said > 0]).toEqual([true, true]); if (!['words', 'stage'].includes(app)) expect(call).toBeLessThan(said);
    });
  });
  test('nothing lies over when to get help: the round Coach button stays away there, and is back on the next page', async () => {
    await show('shared', 'get-help'); expect(screen.queryByTestId('coach-button', hidden)).toBeNull(); await cleanup(); await show('shared', 'body'); expect(screen.getByTestId('coach-button')).toBeTruthy();
  });
  test('on the smallest phone with large text, the body is there to point at before any button', async () => {
    const phone = { width: 320, height: 568, scale: 2, fontScale: 2 }; Dimensions.set({ window: phone, screen: phone });
    await show('shared', 'sore'); expect(screen.queryByTestId('sore-next', hidden)).toBeNull(); const all = words(); expect(all.indexOf('"testID":"figure"')).toBeLessThan(all.indexOf('Tap the spot on the body'));
    await fireEvent.press(screen.getByTestId('by-name')); await fireEvent.press(screen.getByTestId('place-knee')); expect(screen.getByTestId('sore-next')).toBeTruthy();
  });
});
