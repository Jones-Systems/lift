import 'react-native-gesture-handler/jestSetup';
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AREAS, after, DEMO_ANSWERS, GOALS, LIMITS, needs, numbered, questionNumber, questions, START_ANSWERS, STEPS, type Answers, type Area, type DayKey, type Kit, type Minutes, type Place, type Start } from '../../src/whole/first/on4/model';
import { OnboardingOn4, openingFor, OPENINGS } from '../../src/whole/first/on4/OnboardingOn4';
import { leftOut, restFor, restIdea, sessionFor, suggestHarder, weekFor, weekWhy } from '../../src/whole/first/on4/plan';
import { ASKS, digits, timeIn, understand } from '../../src/whole/first/on4/understand';
import { resultFor } from '../../src/whole/first/on4/result';
import { movementById } from '../../src/movements/data/movements';
import { goTo, placesOf } from '../../src/whole/areas/today/changes';
import { keepOf } from '../../src/whole/areas/snacks/keep';
import { comingUp, dayOf } from '../../src/whole/areas/snacks/pings';
import { fits } from '../../src/whole/core/care';
import { countSets, fromFirst, todays } from '../../src/whole/core/facts';
import { launch } from '../../src/whole/core/store';
import { sample } from '../../src/whole/core/sample';
import { LookProvider } from '../../src/whole/look';
import { WholeApp } from '../../src/whole/Shell';

// The small moving pictures need a frame clock the test runtime does not have.
jest.mock('../../src/movements/figure/Moving', () => ({ Moving: () => null }));
const press = (id: string) => fireEvent.press(screen.getByTestId(id));
const type = (id: string, text: string) => fireEvent.changeText(screen.getByTestId(id), text);
const open = (step?: string, onFinish?: (a: Answers) => void) => render(<LookProvider palette="day" scale={1} calm><OnboardingOn4 initialStep={step} onFinish={onFinish} /></LookProvider>);
const on = (step: string) => expect(screen.getByTestId(`on4-step-${step}`, { includeHiddenElements: true })).toBeTruthy();
const wait = (ms: number) => act(async () => { jest.advanceTimersByTime(ms); });
const DAYS: DayKey[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

describe('the order', () => {
  test('asks about the person first and about days last, just before the plan', () => {
    const list = questions(DEMO_ANSWERS);
    expect(list.slice(0, 4)).toEqual(['name', 'goals', 'before', 'body']);
    expect(list[list.length - 1]).toBe('days');
    expect(after('days', DEMO_ANSWERS)).toBe('plan');
    expect(list.filter((s) => s.startsWith('kit'))).toEqual(['kit-home', 'kit-gym']);
  });
  test('the count on screen has the same total for everyone, and never jumps', () => {
    for (const places of [[], ['home'], ['gym', 'outdoors'], ['home', 'gym', 'outdoors']] as Place[][]) {
      const a = { ...DEMO_ANSWERS, places }, at = questions(a).map((q) => questionNumber(q, a));
      expect(numbered(a)).toHaveLength(10); expect(at[0]).toBe(1); expect(at[at.length - 1]).toBe(10);
      for (let i = 1; i < at.length; i += 1) expect(at[i] - at[i - 1]).toBeLessThanOrEqual(1);
    }
  });
  test('nobody is asked to exercise, or what they can lift', () => {
    expect(STEPS as readonly string[]).not.toContain('minute');
    for (const ask of Object.values(ASKS)) expect(`${ask.title} ${ask.hint}`).not.toMatch(/how much can you|lift now|try (it|one)/i);
  });
  test('a named area always leads to the safety check, and only a plain no goes on', () => {
    expect(after('care', { ...DEMO_ANSWERS, care: [] })).toBe('doctor');
    expect(after('care', DEMO_ANSWERS)).toBe('care-check');
    expect(after('care-check', { ...DEMO_ANSWERS, worsening: 'no' })).toBe('doctor');
    for (const worsening of ['yes', 'unsure'] as const) expect(after('care-check', { ...DEMO_ANSWERS, worsening })).toBe('care-pause');
  });
});

describe('the plan', () => {
  const kits: Kit[][] = [[], ['chair'], ['bands'], ['dumbbells'], ['dumbbells', 'bench', 'step'], ['trainer'], ['cable', 'legpress', 'chestpress', 'pulldown', 'dumbbells', 'bench']];
  const gear: Record<string, Kit[]> = { dumbbells: ['dumbbells', 'kettlebell'], bench: ['bench', 'parkbench'], step: ['step', 'stairs'] };
  test('is made of the app’s own movements, never repeats one, and never uses equipment that was not ticked', () => {
    for (const kit of kits) for (const start of ['new', 'returning', 'regular'] as Start[]) for (const minutes of [10, 20, 30, 45] as Minutes[]) {
      const s = sessionFor({ ...DEMO_ANSWERS, start, minutes, places: ['home'], kit: { home: kit, gym: [], outdoors: [] }, care: [], limits: {} }, 'harder', 'home');
      expect(s.moves.length).toBeGreaterThanOrEqual(3);
      expect(new Set(s.moves.map((m) => m.id)).size).toBe(s.moves.length);
      for (const m of s.moves) { expect(m.sets).toBeGreaterThan(0); for (const g of movementById[m.id].gear) if (gear[g]) expect(gear[g].some((k) => kit.includes(k))).toBe(true); }
    }
  });
  test('someone who can’t get to the floor gets nothing on the floor, and is told what they do instead', () => {
    for (const start of ['new', 'returning', 'regular'] as Start[]) for (const level of ['cant', 'help', 'rather'] as const) {
      const a: Answers = { ...DEMO_ANSWERS, start, care: [], weightLb: 130, goals: ['stronger'], limits: { floor: level }, kit: { home: [], gym: [], outdoors: [] } };
      const s = sessionFor(a, 'harder', 'home');
      for (const m of s.moves) expect(fits({ areas: {}, profile: { name: '', units: 'lb', onHold: false, limits: ['floor'] } }, m.id)).toBe(true);
      expect(s.cool).toMatch(/nothing on the floor/);
      if (start !== 'new') expect(s.moves.find((m) => m.id === 'wall-push-up')?.instead?.name).toMatch(/push-up/i);
    }
  });
  test('every limit keeps its movements out, from the person or from a doctor, by the app’s own rule', () => {
    for (const { id: limit } of LIMITS) for (const kit of kits) for (const start of ['new', 'returning', 'regular'] as Start[]) for (const from of ['limits', 'doctor'] as const) {
      const a: Answers = { ...DEMO_ANSWERS, start, goals: ['stronger', 'bones'], care: [], limits: from === 'limits' ? { [limit]: 'cant' } : {}, doctor: 'yes', doctorLimits: from === 'doctor' ? [limit] : [], kit: { home: kit, gym: [], outdoors: [] }, minutes: 45 };
      for (const m of sessionFor(a, 'harder', 'home').moves) { expect(fits({ areas: {}, profile: { name: '', units: 'lb', onHold: false, limits: [limit] } }, m.id)).toBe(true); if (limit === 'grip') expect(m.or ?? '').not.toMatch(/row|press on|chest/); if (limit === 'balance' && /march|calf/.test(m.id)) expect(m.how).toMatch(/hand on the counter/); }
    }
  });
  test('an area that is new, worse or unchecked keeps its exercises out, whatever else was said', () => {
    for (const { id } of AREAS) for (const worsening of ['yes', 'unsure', null] as const) for (const start of ['new', 'returning', 'regular'] as Start[]) for (const kit of kits) {
      const a: Answers = { ...DEMO_ANSWERS, start, care: [id], worsening, limits: {}, kit: { home: kit, gym: [], outdoors: [] }, minutes: 45, goals: ['stronger'] }, result = resultFor(a), facts = fromFirst(sample(), result);
      expect(facts.areas.body.sore).toHaveLength(1);
      for (const w of facts.workouts) for (const m of w.moves) expect([id, m.id, fits(facts, m.id)]).toEqual([id, m.id, true]);
      expect(leftOut(a).some((x) => /checked/.test(x))).toBe(true);
    }
  });
  test('everything the app is given passes its own rule: sore places, a doctor’s words, and help or rather not', () => {
    const passes = (a: Answers, label: string) => { const facts = fromFirst(sample(), resultFor(a)); for (const w of facts.workouts) for (const m of w.moves) expect([label, m.id, fits(facts, m.id)]).toEqual([label, m.id, true]); return facts; };
    for (const kit of kits) for (const start of ['new', 'returning', 'regular'] as Start[]) {
      const base: Answers = { ...DEMO_ANSWERS, start, care: [], limits: {}, kit: { home: kit, gym: [], outdoors: [] }, minutes: 45, goals: ['stronger', 'balance'] };
      for (const { id } of AREAS) {
        passes({ ...base, care: [id], worsening: 'no' }, `careful ${id}`);
        const told = { ...base, doctor: 'yes' as const, doctorNote: `protect my ${id}`, doctorAreas: [id] };
        expect(passes(told, `doctor ${id}`).areas.body).toMatchObject({ sore: [{ feel: 'wait' }], avoid: `protect my ${id}` });
        expect(leftOut(told).some((x) => /a doctor told you/.test(x))).toBe(true);
      }
      for (const { id } of LIMITS) for (const level of ['cant', 'help', 'rather'] as const) expect(passes({ ...base, limits: { [id]: level } }, `${level} ${id}`).profile[({ cant: 'limits', help: 'helped', rather: 'rather' } as const)[level]]).toEqual([id]);
    }
    // A doctor’s “no” is never softened by what someone says about it.
    expect(resultFor({ ...DEMO_ANSWERS, limits: { overhead: 'help' }, doctor: 'yes', doctorLimits: ['overhead'] })).toMatchObject({ limits: ['overhead'], helped: [] });
  });
  test('age changes rest, and every goal changes the plan', () => {
    expect(restFor({ ...DEMO_ANSWERS, age: 70 })).toBeGreaterThan(restFor({ ...DEMO_ANSWERS, age: 40 }));
    expect(restFor({ ...DEMO_ANSWERS, age: null })).toBe(90);
    const orders = GOALS.map((g) => JSON.stringify(sessionFor({ ...DEMO_ANSWERS, goals: [g.id], care: [], limits: {}, minutes: 20 }, 'harder', 'gym').moves.map((m) => m.name)));
    expect(new Set(orders).size).toBeGreaterThan(4);
  });
  test('a lighter day is still the lighter one at the gym, and a switch there never brings in what was ruled out', () => {
    const facts = fromFirst(sample(), resultFor({ ...DEMO_ANSWERS, limits: { floor: 'cant' } })), size = (f: typeof facts, id: string) => countSets(f.workouts.find((w) => w.id === id)!.moves), easy = facts.workouts.find((w) => w.name === 'Lighter full body')!, full = facts.workouts.find((w) => w.name === 'Full body')!;
    for (const w of [easy, full]) expect(placesOf(facts, w.id)).toEqual(['usual', 'At a gym']);
    const at = (id: string) => goTo(facts, id, 'At a gym');
    expect(size(at(easy.id), easy.id)).toBeLessThan(size(at(full.id), full.id));
    for (const w of [easy, full]) { const there = at(w.id).workouts.find((x) => x.id === w.id)!; expect(there.moves.every((m) => fits(facts, m.id))).toBe(true); expect(goTo(at(w.id), w.id, 'usual').workouts.find((x) => x.id === w.id)).toEqual(w); }
  });
  test('nothing starts in the app when everything has to be checked first', () => {
    const a: Answers = { ...DEMO_ANSWERS, care: AREAS.map((x) => x.id as Area), worsening: 'yes' };
    expect(resultFor(a).onHold).toBe(true);
  });
});

describe('the week', () => {
  test('never suggests two harder days in a row, for any set of days', () => {
    for (let bits = 1; bits < 128; bits += 1) for (const start of ['new', 'returning', 'regular', null] as const) {
      const days = DAYS.filter((_, i) => bits & (1 << i)), hard = suggestHarder(days, start);
      expect(hard.length).toBeGreaterThan(0);
      expect(hard.length).toBeLessThanOrEqual(start === 'regular' ? 3 : 2);
      for (const d of hard) expect(hard).not.toContain(DAYS[(DAYS.indexOf(d) + 1) % 7]);
      expect(weekWhy({ ...DEMO_ANSWERS, days, start })).toMatch(/\.$/);
    }
  });
  test('suggests two rest days when more than five are chosen, and leaves the choice to the person', () => {
    const all: Answers = { ...DEMO_ANSWERS, days: DAYS };
    expect(restIdea(all)).toHaveLength(2);
    expect(restIdea({ ...all, days: DAYS.slice(0, 6) })).toHaveLength(1);
    expect(restIdea(DEMO_ANSWERS)).toBeNull();
    const own = weekFor({ ...DEMO_ANSWERS, tweaks: { wed: { effort: 'harder', time: 600 } } }).find((d) => d.day === 'wed')!;
    expect(own).toMatchObject({ effort: 'harder', own: true, time: 600 });
  });
});

describe('typed and spoken words', () => {
  test('reads numbers and times of day the way people say them', () => {
    expect(digits('one hundred and sixty-five')).toBe('165');
    for (const [said, minutes] of [['quarter to seven', 405], ['6:45 pm', 1125], ['half past five in the evening', 1050], ['noon', 720], ['ten to eight am', 470]] as const) expect(timeIn(said)).toBe(minutes);
  });
  test('the example shown for each question is understood, and the unclear one never is', () => {
    for (const [step, ask] of Object.entries(ASKS)) {
      const s = step as keyof typeof ASKS;
      for (const line of [ask.example, ...ask.samples]) expect(understand(s, line, DEMO_ANSWERS).found.length).toBeGreaterThan(0);
      expect(understand(s, ask.unclear, START_ANSWERS).found).toEqual([]);
      expect(understand(s, 'I’d rather not say', START_ANSWERS).declined).toBe(true);
    }
  });
  test('half a sentence is not a name, and "no kettlebell" is not a kettlebell', () => {
    for (const x of ['call', 'call me', 'my name is']) expect(understand('name', x, START_ANSWERS).found).toEqual([]);
    expect(understand('kit-home', 'a bench and dumbbells, no kettlebell', START_ANSWERS).patch.kit?.home).toEqual(['dumbbells', 'bench']);
  });
  test('words that point both ways leave the safety check open', () => {
    expect(understand('care-check', 'no, it is the same but it started getting worse', DEMO_ANSWERS).patch.worsening).toBeUndefined();
    expect(understand('care-check', 'it’s getting worse', DEMO_ANSWERS).patch.worsening).toBe('yes');
  });
});

describe('the screens', () => {
  beforeEach(() => { jest.useFakeTimers(); });
  afterEach(() => { jest.useRealTimers(); });

  test('every step and every state opens directly, at the largest words too', async () => {
    for (const state of [...STEPS, ...OPENINGS, 'skip-name', 'skip-body', 'skip-care-check']) for (const scale of [1, 2]) {
      const view = await render(<LookProvider palette={scale === 1 ? 'day' : 'clear'} scale={scale} calm><OnboardingOn4 initialStep={state} /></LookProvider>);
      on(openingFor(state).step);
      await view.unmount();
    }
  });
  test('choosing never moves on, any number of goals fits, and Next says what is missing', async () => {
    await open('goals');
    for (const g of GOALS) if (!DEMO_ANSWERS.goals.includes(g.id)) await press(`on4-goal-${g.id}`);
    await wait(60_000); on('goals');
    for (const g of GOALS) expect(screen.getByTestId(`on4-goal-${g.id}`).props.accessibilityState).toMatchObject({ checked: true });
    for (const g of GOALS) await press(`on4-goal-${g.id}`);
    await press('on4-next'); on('goals');
    expect(screen.getByTestId('on4-short')).toBeTruthy();
  });
  test('every question has the same place to type, talk and go on', async () => {
    for (const step of Object.keys(ASKS)) { const view = await open(step); for (const id of ['on4-type', 'on4-mic-open', 'on4-next']) expect(screen.getByTestId(id)).toBeTruthy(); if (step !== 'remind') expect(screen.getByTestId('on4-rather-not')).toBeTruthy(); await view.unmount(); }
  });
  test('“I’d rather not say” explains first, always lets you go on, and never skips the safety check', async () => {
    await open('care-check');
    await press('on4-rather-not');
    expect(screen.getByTestId('on4-skip')).toBeTruthy(); on('care-check');
    await press('on4-skip-go'); on('care-pause');
    await press('on4-back'); on('care-check');
    await type('on4-type', 'I’d rather not say');
    expect(screen.getByTestId('on4-skip')).toBeTruthy();
    await press('on4-skip-back'); on('care-check');
  });
  test('a skipped question can be passed every time, on every question that has the choice', async () => {
    for (const step of Object.keys(ASKS).filter((x) => x !== 'remind')) { const view = await open(step); await press('on4-rather-not'); await press('on4-skip-go'); expect(screen.queryByTestId(`on4-step-${step}`)).toBeNull(); await view.unmount(); }
  });
  test('typing shows what was understood, keeps it until Next, and reads again when the words change', async () => {
    await open('where');
    await type('on4-type', 'outdoors and at a gym');
    expect(screen.getByTestId('on4-understood')).toBeTruthy();
    expect(screen.getByTestId('on4-place-outdoors').props.accessibilityState).toMatchObject({ checked: true });
    await type('on4-type', 'mumble');
    expect(screen.getByTestId('on4-not-understood')).toBeTruthy();
    expect(screen.getByTestId('on4-place-outdoors').props.accessibilityState).toMatchObject({ checked: false });
    on('where');
  });
  test('talking asks the phone first, hears, pauses for an edit, and stays on until it is left', async () => {
    await open('name');
    await press('on4-mic-open');
    await wait(20_000);
    expect(screen.getByTestId('on4-mic-alert')).toBeTruthy();
    expect(screen.getByTestId('on4-words').props.value).toBe('');
    await press('on4-mic-alert-yes');
    await wait(1900); expect(screen.getByTestId('on4-mic-hearing')).toBeTruthy();
    await wait(4000); expect(screen.getByTestId('on4-words').props.value).toBe('Call me Sam');
    await wait(12_000); expect(screen.getByTestId('on4-mic-quiet')).toBeTruthy(); on('name');
    await fireEvent(screen.getByTestId('on4-words'), 'focus');
    expect(screen.getByTestId('on4-mic-editing')).toBeTruthy();
    await type('on4-words', 'Call me Maria'); on('name');
    await press('on4-next'); on('goals');
    expect(screen.getByTestId('on4-talk')).toBeTruthy();
    expect(screen.queryByTestId('on4-mic-alert')).toBeNull();
    await press('on4-leave-talking');
    expect(screen.queryByTestId('on4-talk')).toBeNull();
    await press('on4-back');
    expect(screen.getByTestId('on4-name').props.value).toBe('Maria');
  });
  test('a mute, a refusal and a lost connection all leave typing and tapping open', async () => {
    for (const [state, id] of [['talk-muted', 'muted'], ['talk-refused', 'refused'], ['talk-offline', 'offline'], ['talk-stopped', 'stopped'], ['talk-quiet', 'quiet']] as const) { const view = await open(state); expect(screen.getByTestId(`on4-mic-${id}`)).toBeTruthy(); await press('on4-leave-talking'); expect(screen.getByTestId('on4-type')).toBeTruthy(); await view.unmount(); }
  });
  test('Apple Health fills in what was shared, asks for the rest, and never says someone refused', async () => {
    await open('health');
    await press('on4-health-open'); await press('on4-health-age'); await press('on4-health-yes'); on('body');
    const said = JSON.stringify(screen.getByTestId('on4-from-health'));
    expect(said).toMatch(/We got your age/); expect(said).toMatch(/We didn’t get your height or weight from Apple Health/); expect(said).not.toMatch(/refus|denied|declined/i);
    await press('on4-next'); on('body');
    expect(needs('body', { ...DEMO_ANSWERS, weightLb: null })).toBe('Add your weight.');
  });
  test('reminders stay off until they are turned on and the phone allows them', async () => {
    await open('remind');
    expect(screen.getByTestId('on4-remind-switch').props.accessibilityState).toMatchObject({ checked: false });
    await press('on4-remind-switch'); await press('on4-notify-no');
    expect(screen.getByTestId('on4-remind-refused')).toBeTruthy();
    await press('on4-remind-switch'); await press('on4-notify-yes');
    expect(screen.getByTestId('on4-remind-value').props.children).toBe('7:00 AM');
    await press('on4-remind-more');
    expect(screen.getByTestId('on4-remind-value').props.children).toBe('7:05 AM');
    await press('on4-remind-switch');
    expect(screen.queryByTestId('on4-remind-value')).toBeNull();
  });
  test('changing an answer from the plan leads straight back to it, and back keeps every answer', async () => {
    await open('plan');
    await press('on4-reason-goals-0'); on('goals');
    await press('on4-goal-bones'); await press('on4-next'); on('plan');
    await press('on4-back'); on('goals');
    expect(screen.getByTestId('on4-goal-bones').props.accessibilityState).toMatchObject({ checked: true });
  });
  test('every day keeps its own effort, length and time in the app, this week and next', () => {
    const a: Answers = { ...DEMO_ANSWERS, care: [], days: ['mon', 'wed', 'thu', 'sat'], tweaks: { thu: { effort: 'harder', time: 18 * 60 }, mon: { effort: 'lighter' } } }, f = fromFirst(sample(), resultFor(a));
    expect(f.workouts.length).toBeGreaterThan(5);
    for (const w of f.workouts) { const d = weekFor(a).find((x) => x.day === dayOf(w.date))!; expect([w.date, w.name, w.minutes, w.time]).toEqual([w.date, d.effort === 'harder' ? 'Full body' : 'Lighter full body', d.minutes, d.time === 1080 ? '6:00 PM' : '7:30 AM']); }
  });
  test('the app’s own reminder list shows the time and the days that were chosen, and nothing when they are off', () => {
    const week = (a: Partial<Answers>) => { const f = fromFirst(sample(), resultFor({ ...DEMO_ANSWERS, care: [], days: ['mon', 'wed', 'thu', 'fri'], ...a })); return comingUp(f, keepOf(f)).map((x) => [x.kind, dayOf(x.date), x.at]); };
    expect(week({ remind: 'on', remindAt: 17 * 60, remindDays: ['thu', 'fri'] })).toEqual([['workout', 'thu', 1020], ['workout', 'fri', 1020]]);
    expect(week({ remind: 'on', remindAt: 17 * 60, remindDays: null })).toHaveLength(4);
    expect(week({ remind: 'off' })).toEqual([]);
    expect(week({ remind: 'refused' })).toEqual([]);
  });
  test('finishing hands the app the answers, and only when it is tapped', async () => {
    const done = jest.fn<(a: Answers) => void>();
    await open('ready', done);
    await wait(60_000); expect(done).not.toHaveBeenCalled();
    await press('on4-finish');
    expect(done).toHaveBeenCalledWith(expect.objectContaining({ name: 'Sam', days: ['mon', 'wed', 'fri'] }));
  });
  test('the urgent care list is one tap from the safety check and from the pause', async () => {
    for (const step of ['care-check', 'care-pause']) { const view = await open(step); await press('on4-urgent-open'); await wait(50); expect(screen.getByTestId('on4-urgent')).toBeTruthy(); await view.unmount(); }
  });
  test('finishing opens the app’s own Today, with the plan, the time and the tabs', async () => {
    await render(<WholeApp first="on4" start={() => launch(null, null, true)} />);
    expect(screen.queryByTestId('tab-today')).toBeNull();
    const facts = fromFirst(sample(), resultFor(DEMO_ANSWERS)), w = todays(facts)!;
    expect(w).toMatchObject({ name: 'Lighter full body', time: '7:30 AM', minutes: 20 });
    expect(facts.workouts.find((x) => x.date === '2027-01-08')).toMatchObject({ name: 'Full body', minutes: 30 });
    await press('on4-start'); await type('on4-name', 'Sam'); await press('on4-next');
    await press('on4-goal-everyday'); await press('on4-next'); await press('on4-start-new'); await press('on4-next');
    for (let i = 0; i < 24 && !screen.queryByTestId('on4-finish'); i += 1) {
      const skip = screen.queryByTestId('on4-health-skip') ?? screen.queryByTestId('on4-save-later');
      if (skip) await fireEvent.press(skip); else if (screen.queryByTestId('on4-rather-not')) { await press('on4-rather-not'); await press('on4-skip-go'); } else await press('on4-next');
    }
    await press('on4-finish');
    expect(screen.getByTestId('tab-today')).toBeTruthy(); expect(screen.getByTestId('tab-plan')).toBeTruthy(); expect(screen.getByTestId('today')).toBeTruthy();
    // Someone new has no groups yet, so nobody made up is on their Today.
    expect(screen.queryByText('Morning crew')).toBeNull(); expect(screen.getByTestId('crew-start')).toBeTruthy();
    // Nobody signed in on the way here, so no account is named.
    await fireEvent.press(screen.getByTestId('tab-more')); expect(screen.queryByText(/Signed in with/)).toBeNull();
    await press('tab-plan');
    expect(screen.getByTestId('plan')).toBeTruthy();
    expect(screen.getAllByText(/Full body|full body/).length).toBeGreaterThan(0);
    
  });
});
