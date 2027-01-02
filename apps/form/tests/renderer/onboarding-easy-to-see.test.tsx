import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { EasyToSee, parseLook, parseState } from '../../src/features/onboarding-easy-to-see/Flow';
import { LIMITS, limitsIn } from '../../src/features/onboarding-easy-to-see/limits';
import { resolveLook } from '../../src/features/onboarding-easy-to-see/look';
import {
  addDay, answered, buildPlan, dropDay, heightLabel, INITIAL, insteadOf, needsCheck, route, SAMPLE, setsLabel, SLOTS, soreWords, STEP_IDS, timeLabel, toggleGoal, weightIn, type Answers, type Gear, type SlotId,
} from '../../src/features/onboarding-easy-to-see/model';
import { questionOf } from '../../src/features/onboarding-easy-to-see/questions';
import { hear, heightFrom, nameFrom, numbersIn, SAMPLE_WORDS, timeFrom } from '../../src/features/onboarding-easy-to-see/talk/hear';
import { firstResult } from '../../src/features/onboarding-easy-to-see/result';
import { APP_PALETTE, APP_TEXT, LIGHT_IDS, lights, SIZE_STEPS, typeSize } from '../../src/features/onboarding-easy-to-see/tokens';
import { contrastRatio } from '../../src/features/shared/contrast';
import { movementById } from '../../src/movements';
import { fits, limits } from '../../src/whole/core/care';
import { fromFirst, todays } from '../../src/whole/core/facts';
import { sample } from '../../src/whole/core/sample';
import { launch } from '../../src/whole/core/store';
import { palettes, textScale } from '../../src/whole/look';
import { WholeApp } from '../../src/whole/Shell';

// The small moving pictures need a frame clock the test runtime does not have.
jest.mock('../../src/movements/figure/Moving', () => ({ Moving: () => null }));

// The sheet's gesture root needs the native module; a plain view stands in for it here.
jest.mock('react-native-gesture-handler', () => ({ ...(jest.requireActual('react-native-gesture-handler') as object), GestureHandlerRootView: (jest.requireActual('react-native') as { View: unknown }).View }));

const answers = ({ home, ...patch }: Partial<Answers> & { home?: readonly Gear[] }): Answers => ({ ...INITIAL, goals: ['steady'], start: 'returning', places: ['home'], gear: { ...INITIAL.gear, home: home ?? [] }, ...patch });
const names = (a: Answers) => buildPlan(a).moves.map((move) => move.name);
/** Every move this person could ever be shown, Swap included. */
const reachable = (a: Answers) => buildPlan(a).moves.flatMap((move) => Array.from({ length: move.swapCount }, (_, i) => buildPlan({ ...a, swaps: { [move.slot]: i } }).moves.find((item) => item.slot === move.slot)?.name ?? ''));
const ALL: readonly Gear[] = ['chair', 'step', 'bench', 'dumbbells', 'kettlebell', 'bands', 'tower'];

describe('easy to see: the look', () => {
  test('words are easy to read on every page and tile, and every light is light', () => {
    for (const id of LIGHT_IDS) {
      const c = lights[id];
      for (const back of [c.page, c.tile, c.chosen, c.quiet]) for (const ink of [c.ink, c.soft]) expect(contrastRatio(ink, back)).toBeGreaterThanOrEqual(7);
      expect(contrastRatio(c.onCare, c.care)).toBeGreaterThanOrEqual(7);
      expect(contrastRatio(c.onAction, c.action)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(c.action, c.page)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio('#000000', c.page)).toBeGreaterThan(15);
    }
  });

  test('words grow with each step, follow a larger phone setting, and carry their size into the app', () => {
    const at = (size: 0 | 1 | 2 | 3, systemScale = 1) => resolveLook({ size, light: 'daylight', moving: true }, { width: 390, height: 844, systemScale, reduceMotion: false });
    for (const role of ['title', 'lead', 'body', 'small'] as const) {
      expect(at(0).px(role)).toBeGreaterThanOrEqual(15);
      for (const step of SIZE_STEPS.slice(1)) expect(at(step).px(role)).toBeGreaterThan(at((step - 1) as 0).px(role));
    }
    expect(at(0, 2).px('body')).toBeGreaterThanOrEqual(34);
    for (const step of SIZE_STEPS) expect(typeSize.body[step]).toBe(Math.round(17 * textScale[APP_TEXT[step]]));
    for (const id of LIGHT_IDS) expect(lights[id]).toMatchObject({ page: palettes[APP_PALETTE[id]].page, action: palettes[APP_PALETTE[id]].action });
    expect(resolveLook({ size: 1, light: 'clear', moving: false }, { width: 390, height: 844, systemScale: 1, reduceMotion: false }).still).toBe(true);
  });
});

describe('easy to see: movement limits', () => {
  test('a plan never asks for what someone can’t do, would rather not do, or was told to avoid', () => {
    for (const { id } of LIMITS) {
      for (const said of [{ limits: { [id]: 'cannot' as const } }, { limits: { [id]: 'rather' as const } }]) {
        const a = answers({ home: ALL, minutes: 45, start: 'regular', ...said });
        const barred = Object.values(SLOTS).flatMap((slot) => slot.options).filter((option) => option.needs?.includes(id)).map((option) => option.name);
        for (const name of reachable(a)) expect(barred).not.toContain(name);
        expect(names(a).length).toBeGreaterThan(2);
      }
    }
    const told = answers({ home: ALL, minutes: 45, doctor: 'yes', doctorNote: 'Nothing overhead since my shoulder surgery' });
    expect(reachable(told)).not.toContain('Overhead press');
    expect(reachable(answers({ home: ALL, minutes: 45 }))).toContain('Overhead press');
  });

  test('someone who can’t get to the floor sees what they get instead, and why', () => {
    const plan = buildPlan(answers({ home: ['chair', 'dumbbells'], limits: { floor: 'cannot' } }));
    expect(plan.changes).toEqual([expect.objectContaining({ from: 'Dumbbell floor press', to: 'Wall push-up', why: 'You can’t get down to the floor, so this takes its place.' })]);
    expect(plan.moves.map((move) => move.name)).toContain('Wall push-up');
    expect(insteadOf(answers({ home: ['dumbbells'] }), 'floor')).toMatchObject({ to: 'Wall push-up' });
  });

  test('a change is claimed only when something changed', () => {
    expect(buildPlan(answers({})).changes).toEqual([]);
    for (const { id } of LIMITS) for (const level of ['cannot', 'help', 'rather'] as const) {
      const a = answers({ home: ALL, minutes: 30, limits: { [id]: level } }), plan = buildPlan(a), before = names({ ...a, limits: {} });
      for (const change of plan.changes) { expect(before).toContain(change.from); expect(plan.moves.map((move) => move.name)).not.toContain(change.from); if (change.to) expect(plan.moves.map((move) => move.name)).toContain(change.to); }
    }
  });

  test('“with help” keeps a movement within reach, after easier ones, and says what helps', () => {
    const a = answers({ home: ['dumbbells'], minutes: 45, limits: { floor: 'help' } });
    expect(names(a)).toContain('Wall push-up');
    expect(reachable(a)).toContain('Dumbbell floor press');
    expect(buildPlan({ ...a, swaps: { push: reachable(a).includes('Overhead press') ? 2 : 1 } }).moves.find((move) => move.name === 'Dumbbell floor press')?.help).toMatch(/sturdy chair beside you/);
    expect(buildPlan(answers({ limits: { stand: 'cannot' } })).moves.every((move) => move.help?.includes('Sit down between sets.'))).toBe(true);
  });
});

describe('easy to see: the first plan', () => {
  test('each reason puts its own move first, and answers decide sets and length', () => {
    expect(names(answers({ goals: ['steady'] }))[0]).toBe('Calf raise');
    expect(names(answers({ goals: ['carry'], home: ['dumbbells'] }))[0]).toBe('Suitcase carry');
    expect(buildPlan(answers({ minutes: 20 })).moves).toHaveLength(4);
    expect(buildPlan(answers({ minutes: 45 })).moves).toHaveLength(6);
    expect(buildPlan(answers({ start: 'new' })).moves.every((move) => move.sets.length === 2)).toBe(true);
    expect(buildPlan(answers({ minutes: 45 })).moves.every((move) => move.tool === 'none')).toBe(true);
    expect(setsLabel({ sets: [10, 10, 8], unit: 'times', sides: false })).toBe('3 sets: 10, 10 and 8');
    expect(setsLabel({ sets: [30, 30], unit: 'seconds', sides: true })).toBe('2 sets of 30 seconds each side');
    expect(names(answers({ age: 70, goals: ['unsure'], minutes: 20 }))).toContain('Calf raise');
  });

  test('a sore area gets the gentlest version and a care note', () => {
    const legs = buildPlan(answers({ areas: ['knee'], worsening: 'no', home: ['chair', 'dumbbells'] })).moves.find((move) => move.slot === 'legs');
    expect(legs).toMatchObject({ name: 'Sit to stand' });
    expect(legs?.care).toContain('knee');
  });

  test('new, severe or worsening trouble, or not being sure, rests every move that loads the area', () => {
    for (const worsening of ['yes', 'unsure'] as const) {
      for (const area of ['knee', 'shoulder', 'lower-back', 'other'] as const) {
        const a = answers({ areas: [area], worsening, minutes: 45, home: ['dumbbells', 'bands'] });
        expect(needsCheck(a)).toBe(true);
        const plan = buildPlan(a);
        const loads = (Object.keys(SLOTS) as SlotId[]).filter((slot) => SLOTS[slot].loads.includes(area));
        for (const slot of loads) {
          expect(plan.resting).toContain(slot);
          expect(plan.moves.some((move) => move.slot === slot)).toBe(false);
        }
        // Nothing that is offered, nor any version Swap could bring in, loads the area.
        const adds = Object.values(SLOTS).flatMap((slot) => slot.options).filter((option) => option.adds?.includes(area)).map((option) => option.name);
        for (const name of reachable(a)) expect(adds).not.toContain(name);
        // "Something else" can't be worked around, so there is nothing to start until it has been checked.
        if (area === 'other') expect(plan).toMatchObject({ moves: [], minutes: 0 });
        else expect(plan.moves.length).toBeGreaterThan(0);
      }
    }
    expect(needsCheck(answers({ areas: ['knee'], worsening: 'no' }))).toBe(false);
  });

  test('each place uses only what is there', () => {
    const tools = (home: readonly Gear[]) => buildPlan(answers({ home, minutes: 45 })).moves;
    expect(tools(['kettlebell']).filter((move) => move.tool !== 'none').every((move) => move.tool === 'kettlebell')).toBe(true);
    expect(tools(['dumbbells', 'bands']).map((move) => move.name)).toContain('Bent-over row');
    expect(buildPlan(answers({ home: ['dumbbells', 'bench'], swaps: { pull: 1 } })).moves.map((move) => move.name)).toContain('One-arm row');
    expect(buildPlan(answers({ home: ['tower'] })).because.find((item) => item.id === 'kit')?.so).toMatch(/home gym can come in after your first workouts/);
    const both = answers({ places: ['home', 'gym'], gear: { home: [], gym: ['cable', 'dumbbells', 'bench'], outdoors: [] } });
    expect(buildPlan(both, 'home').moves.every((move) => move.tool === 'none')).toBe(true);
    expect(buildPlan(both, 'gym').moves.some((move) => move.tool === 'dumbbells')).toBe(true);
  });

  test('a trimmed plan gives the time it really takes, and an unnamed sore spot is a sore area', () => {
    const plan = buildPlan(answers({ areas: ['knee', 'hip', 'ankle-foot'], worsening: 'yes', minutes: 45, home: ['dumbbells'] }));
    expect(plan.moves.length).toBeLessThan(6);
    expect(plan.minutes).toBeLessThan(45);
    expect(plan.because.find((item) => item.id === 'goal')?.so).toMatch(/resting/);
    expect(soreWords(['other'])).toBe('sore area');
    expect(soreWords(['knee', 'other'])).toBe('sore areas');
  });

  test('any number of reasons, "Not sure yet" alone, and days that keep rest between them', () => {
    expect(toggleGoal(['steady', 'carry'], 'keep')).toEqual(['steady', 'carry', 'keep']);
    expect(toggleGoal(['steady'], 'unsure')).toEqual(['unsure']);
    expect(toggleGoal(['unsure'], 'strong')).toEqual(['strong']);
    expect(addDay(['mon', 'thu'])).toEqual(['mon', 'thu', 'sat']);
    expect(dropDay(['mon', 'tue', 'fri'])).toHaveLength(2);
    expect(dropDay([])).toEqual([]);
  });
});

describe('easy to see: words into answers', () => {
  const a = INITIAL;
  test('numbers, heights, times and names as people say them', () => {
    expect(numbersIn('about a hundred and sixty-eight')).toEqual([168]);
    expect(numbersIn('one sixty eight')).toEqual([168]);
    expect(numbersIn('two hundred five pounds')).toEqual([205]);
    expect(numbersIn('72.5 kilos')).toEqual([72.5]);
    for (const text of ['five foot seven', '5\'7"', 'five seven', '170 cm', '1.7 meters']) expect(heightLabel(heightFrom(text, 'lb') ?? 0, 'lb')).toBe('5 ft 7 in');
    expect(heightLabel(heightFrom('six feet', 'lb') ?? 0, 'lb')).toBe('6 ft 0 in');
    for (const [text, label] of [['half past nine in the morning', '9:30 AM'], ['7:15 pm', '7:15 PM'], ['nine thirty am', '9:30 AM'], ['quarter to six in the evening', '5:45 PM'], ['noon', '12:00 PM'], ['five', '5:00 PM'], ['12 am', '12:00 AM']] as const) expect(timeLabel(timeFrom(text) ?? -1)).toBe(label);
    expect(nameFrom('My name is ana maria.')).toBe('Ana Maria');
    expect(nameFrom('I’d rather not say')).toBeNull();
  });

  test('every question understands its sample words, and answers itself with them', () => {
    for (const step of STEP_IDS) {
      const words = SAMPLE_WORDS[step];
      if (!words) continue;
      const heard = hear(step, words, a);
      expect(heard?.said).toBeTruthy();
      expect(answered(step, { ...a, ...heard?.patch })).toBe(true);
    }
  });

  test('weight keeps the unit someone names, and "rather not" passes it', () => {
    const kilos = hear('weight', 'seventy kilos', a);
    expect(kilos?.patch.unit).toBe('kg');
    expect(weightIn(kilos?.patch.weightKg ?? 0, 'kg')).toBe(70);
    expect(hear('weight', 'I’d rather not say', a)?.patch.kept).toEqual(['weight']);
    expect(hear('weight', 'hello there', a)).toBeNull();
  });

  test('limits keep "can’t", "with help" and "rather not" apart, and worsening never guesses', () => {
    expect(hear('limits', 'I can’t kneel, I’d rather not lie down and I need help to balance', a)?.patch.limits).toEqual({ kneel: 'cannot', lie: 'rather', balance: 'help' });
    expect(hear('limits', 'None of these', a)?.patch.limitsNone).toBe(true);
    expect(limitsIn('no bending or twisting')).toEqual(['bend']);
    expect(hear('care-check', 'It’s getting worse', a)?.patch.worsening).toBe('yes');
    expect(hear('care-check', 'No, it’s not getting worse', a)?.patch.worsening).toBe('no');
    expect(hear('care-check', 'I’m not sure', a)?.patch.worsening).toBe('unsure');
    expect(hear('care-check', 'my knee', a)).toBeNull();
    expect(hear('care-check', 'not new but it is getting worse', a)?.patch.worsening).not.toBe('no');
  });

  test('days, places and equipment', () => {
    expect(hear('week', 'Tuesdays and Saturday', a)?.patch.days).toEqual(['tue', 'sat']);
    expect(hear('week', 'three days', a)?.patch.days).toHaveLength(3);
    expect(hear('place', 'the gym and outside', a)?.patch.places).toEqual(['gym', 'outdoors']);
    expect(hear('kit-home', 'nothing', a)?.patch.gear?.home).toEqual([]);
    expect(hear('remind', 'no thanks', a)?.patch.remind).toBe('no');
  });
});

const reactNative = require('react-native') as typeof import('react-native');
const press = async (id: string) => { await fireEvent.press(screen.getByTestId(id)); };

/** The shared set waits a moment, as a company's own window would. */
const signIn = async (by: string) => { jest.useFakeTimers(); try { await press(`sign-in-${by}`); await act(async () => { jest.advanceTimersByTime(1000); }); } finally { jest.useRealTimers(); } };

describe('easy to see: the flow', () => {
  beforeEach(() => { jest.spyOn(reactNative, 'useWindowDimensions').mockReturnValue({ width: 390, height: 844, scale: 2, fontScale: 1 }); });

  test('a name that comes with an account is there to confirm, and an email asks for one', async () => {
    const view = await render(<EasyToSee initialState="name-empty" />);
    await signIn('google');
    expect(screen.getByText('Is this what we should call you?')).toBeTruthy();
    expect(screen.getByTestId('ets-name').props.value).toBe('Alex');
    await view.unmount();
    await render(<EasyToSee initialState="name-empty" />);
    await press('sign-in-email');
    expect(screen.getByTestId('sign-in-create')).toBeTruthy();
    expect(screen.queryByTestId('ets-next')).toBeNull();
    await fireEvent.changeText(screen.getByTestId('sign-in-email-field'), 'sam@example.com');
    await fireEvent.changeText(screen.getByTestId('sign-in-password-field'), 'a long passphrase');
    await signIn('send');
    expect(screen.getByText('What should we call you?')).toBeTruthy();
    expect(screen.getByTestId('ets-name').props.value).toBe('');
    expect(screen.getByTestId('ets-next')).toBeTruthy();
  });

  test('the address opens a step, one of its sub-views, or a look', () => {
    expect(parseState(undefined)).toEqual({ step: 'hello', open: undefined });
    expect(parseState('care-pause')).toEqual({ step: 'care-pause', open: undefined });
    expect(parseState('weight-talk')).toEqual({ step: 'weight', open: 'weight-talk' });
    expect(parseState('nonsense').step).toBe('hello');
    expect(parseLook('evening-3')).toEqual({ light: 'evening', size: 3 });
  });

  test('only what is missing from Apple Health is asked, and every sore spot is checked', () => {
    expect(route({ ...INITIAL, health: 'yes', fromHealth: ['weight', 'age'] })).toEqual(expect.arrayContaining(['tall', 'details']));
    expect(route({ ...INITIAL, health: 'yes', fromHealth: ['weight', 'age'] })).not.toContain('weight');
    expect(route({ ...INITIAL, areas: ['knee'] })).toContain('care-check');
    expect(route({ ...INITIAL, areas: ['knee'], worsening: 'unsure' })).toContain('care-pause');
    expect(route(INITIAL)).not.toContain('care-check');
    expect(route({ ...INITIAL, places: ['home', 'gym', 'outdoors'] })).toEqual(expect.arrayContaining(['kit-home', 'kit-gym', 'kit-outdoors']));
  });

  test('tapping an answer never moves on, an open question says so, and the size carries over', async () => {
    await render(<EasyToSee />);
    await press('ets-bigger');
    await press('ets-next');
    const title = screen.getByText(questionOf('light', INITIAL));
    expect((reactNative.StyleSheet.flatten(title.props.style) as { fontSize: number }).fontSize).toBe(typeSize.title[2]);
    await press('ets-next');
    await press('ets-next');
    expect(screen.getByTestId('ets-step-name')).toBeTruthy();
    expect(screen.getByTestId('ets-nudge')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('ets-name'), 'Ana');
    await press('ets-next');
    await press('ets-goal-carry');
    await press('ets-goal-strong');
    await press('ets-goal-keep');
    expect(screen.getByTestId('ets-step-goal')).toBeTruthy();
    for (const goal of ['carry', 'strong', 'keep']) expect(screen.getByTestId(`ets-goal-${goal}`).props.accessibilityState).toMatchObject({ checked: true });
  });

  test('weight is a normal question: only “rather not”, with what gets less accurate, passes it', async () => {
    await render(<EasyToSee initialState="weight-empty" />);
    expect(screen.queryByText(/optional/i)).toBeNull();
    await press('ets-next');
    expect(screen.getByTestId('ets-step-weight')).toBeTruthy();
    await press('ets-rather-weight');
    expect(screen.getByText(/less accurate/)).toBeTruthy();
    await press('ets-pass');
    expect(screen.getByTestId('ets-step-tall')).toBeTruthy();
  });

  test('an unanswered “new, severe or getting worse” counts as unsure and rests the moves', async () => {
    await render(<EasyToSee initialState="care-check-empty" />);
    await press('ets-next');
    await press('ets-skip');
    expect(screen.getByTestId('ets-step-care-pause')).toBeTruthy();
    expect(screen.getByText(/should be checked by a clinician before you train it/)).toBeTruthy();
  });

  test('changing the look is kept only when confirmed', async () => {
    await render(<EasyToSee initialState="goal" />);
    const size = () => (reactNative.StyleSheet.flatten(screen.getByTestId('ets-question').props.style) as { fontSize: number }).fontSize;
    const before = size();
    await press('ets-look');
    await press('ets-bigger');
    expect(size()).toBeGreaterThan(before);
    await press('ets-look-sheet-close');
    expect(size()).toBe(before);
    await press('ets-look');
    await press('ets-bigger');
    await press('ets-look-sheet-done');
    expect(size()).toBeGreaterThan(before);
  });

  test('a spoken answer shows its words, waits to be used, and can be typed over', async () => {
    jest.useFakeTimers();
    try {
      await render(<EasyToSee initialState="weight-empty" />);
      await press('ets-mic');
      await act(async () => { jest.advanceTimersByTime(1200); });
      expect(screen.getByText('We can hear you')).toBeTruthy();
      await act(async () => { jest.advanceTimersByTime(8000); });
      expect(screen.getByText('168 pounds')).toBeTruthy();
      await fireEvent.changeText(screen.getByTestId('ets-talk-words'), '171 pounds');
      await press('ets-talk-use');
      expect(screen.getByTestId('ets-step-weight')).toBeTruthy();
      expect(screen.getByTestId('ets-weight').props.value).toBe('171');
    } finally { jest.useRealTimers(); }
  });

  test('the last button hands everything to the app', async () => {
    const onDone = jest.fn();
    await render(<EasyToSee initialState="save" look="clear-2" onDone={onDone} />);
    await press('ets-next');
    expect(onDone).toHaveBeenCalledWith(expect.objectContaining({ name: SAMPLE.name, size: 2, light: 'clear', days: SAMPLE.days }));
  });
});

describe('easy to see: in the app', () => {
  beforeEach(() => { jest.spyOn(reactNative, 'useWindowDimensions').mockReturnValue({ width: 390, height: 844, scale: 2, fontScale: 1 }); });

  test('every move is in the library, and the app’s plan is the one that was shown, set by set', () => {
    for (const { options } of Object.values(SLOTS)) for (const option of options) expect(movementById[option.pose]?.name).toBe(option.name);
    const a = { ...SAMPLE, edits: { 'Calf raise': [12, 11, 9] } }, shown = buildPlan(a), facts = fromFirst(sample(), firstResult(a)), today = todays(facts)!;
    expect(today.moves.map((move) => move.id)).toEqual(shown.moves.map((move) => move.pose));
    expect(today.moves.map((move) => move.sets.map((set) => set.reps ?? set.secs))).toEqual(shown.moves.map((move) => [...move.sets]));
    expect(today.moves.every((move) => move.sets.every((set) => set.load === null))).toBe(true);
    expect(today.moves.find((move) => move.id === 'wall-push-up')?.why).toBe('You can’t get down to the floor, so this takes its place.');
  });

  test('two places take turns through the week, and every day keeps its place', () => {
    const facts = fromFirst(sample(), firstResult({ ...SAMPLE, places: ['home', 'gym'], gear: { ...SAMPLE.gear, gym: ['dumbbells', 'bench'] } }));
    expect(facts.workouts.map((workout) => workout.name)).toEqual(['Home workout', 'Gym workout', 'Home workout', 'Home workout', 'Gym workout']);
  });

  test('limits, sore spots, the reminder and the look go with someone', () => {
    const result = firstResult({ ...SAMPLE, limits: { kneel: 'rather', balance: 'help' }, doctor: 'yes', doctorNote: 'nothing overhead', remind: 'yes', remindAt: 570, size: 3, light: 'evening', moving: false });
    expect(result).toMatchObject({ limits: ['overhead'], rather: ['kneel'], helped: ['balance'], sore: ['knee'], check: false, avoid: 'nothing overhead', remind: 570, textSize: 'largest', palette: 'evening', calm: true });
    const facts = fromFirst(sample(), result);
    expect(facts.prefs).toMatchObject({ palette: 'evening', text: 'largest', calm: true });
    expect(facts.areas.snacks).toMatchObject({ workout: true, workoutAt: 570 });
    expect(facts.areas.body).toMatchObject({ sore: [{ place: 'knee', feel: 'careful' }], avoid: 'nothing overhead' });
    expect(fromFirst(sample(), firstResult({ ...SAMPLE, worsening: 'yes' })).areas.body).toMatchObject({ sore: [{ place: 'knee', feel: 'wait' }] });
    for (const id of ['overhead-press', 'bird-dog']) expect(fits(facts, id)).toBe(false);
    for (const limit of LIMITS) for (const option of Object.values(SLOTS).flatMap((slot) => slot.options)) if (limits[limit.id].out(movementById[option.pose])) expect(option.needs).toContain(limit.id);
  });

  test('the app itself would offer every move in the first plan, whatever is hard or sore', () => {
    const areas = ['knee', 'hip', 'lower-back', 'shoulder', 'elbow-wrist', 'neck', 'upper-back', 'ankle-foot'] as const, places = { ...SAMPLE, places: ['home', 'gym'] as const, gear: { ...SAMPLE.gear, home: ALL, gym: ALL }, minutes: 45 as const, start: 'regular' as const };
    for (const area of areas) for (const worsening of ['no', 'yes'] as const) for (const { id } of LIMITS) for (const level of ['cannot', 'help', 'rather'] as const) {
      const facts = fromFirst(sample(), firstResult({ ...places, areas: [area], worsening, limits: { [id]: level } }));
      for (const move of facts.workouts.flatMap((workout) => workout.moves)) expect({ area, worsening, id, level, move: move.id, offered: fits(facts, move.id) }).toMatchObject({ offered: true });
    }
  });

  test('with nothing safe to do yet, the app holds every workout and asks for no reminder', () => {
    const a: Answers = { ...SAMPLE, areas: ['other'], worsening: 'yes', remind: 'yes', remindAt: 570 }, facts = fromFirst(sample(), firstResult(a));
    expect(route(a)).not.toContain('remind');
    expect(facts.workouts).toEqual([]);
    expect(facts.profile.onHold).toBe(true);
    expect(facts.areas.snacks?.workout).not.toBe(true);
    expect(firstResult({ ...SAMPLE, worsening: 'yes' }).onHold).toBe(false);
  });

  test('the last button opens the real Today page with this plan', async () => {
    const shown = buildPlan(SAMPLE);
    await render(<WholeApp first="on7" start={() => launch(null, null, true)} />);
    expect(screen.getByTestId('ets-step-hello')).toBeTruthy();
    await press('ets-returning');
    await signIn('apple');
    expect(screen.getByTestId('tab-today')).toBeTruthy();
    expect(screen.getByTestId('start').props.accessibilityLabel).toBe(`Start Full body, ${shown.minutes} minutes`);
    for (const move of shown.moves) expect(screen.getByTestId(`today-${move.pose}`)).toBeTruthy();
  });
});
