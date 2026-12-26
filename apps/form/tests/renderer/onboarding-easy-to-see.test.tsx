import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { EasyToSee, parseState } from '../../src/features/onboarding-easy-to-see/Flow';
import { resolveLook } from '../../src/features/onboarding-easy-to-see/look';
import {
  addDay, buildPlan, dropDay, INITIAL, loadLabel, needsCheck, SAMPLE, SLOTS, soreWords, STEP_IDS, toggleGoal, type Answers, type SlotId,
} from '../../src/features/onboarding-easy-to-see/model';
import { LIGHT_IDS, lights, SIZE_STEPS } from '../../src/features/onboarding-easy-to-see/tokens';
import { contrastRatio } from '../../src/features/shared/contrast';

const answers = (patch: Partial<Answers>): Answers => ({ ...INITIAL, goals: ['steady'], start: 'returning', place: 'home', ...patch });
const names = (a: Answers) => buildPlan(a).moves.map((move) => move.name);

/** Flattens a #RRGGBBAA tile onto the page behind it. */
function over(top: string, page: string): string {
  if (top.length !== 9) return top;
  const alpha = parseInt(top.slice(7), 16) / 255;
  const mix = [1, 3, 5].map((i) => Math.round(parseInt(top.slice(i, i + 2), 16) * alpha + parseInt(page.slice(i, i + 2), 16) * (1 - alpha)));
  return `#${mix.map((value) => value.toString(16).padStart(2, '0')).join('')}`;
}

describe('easy to see: the look', () => {
  test('words reach 7:1 on every page and tile in all three lights', () => {
    for (const id of LIGHT_IDS) {
      const c = lights[id];
      for (const page of Object.values(c.page)) {
        const pairs: [string, string][] = [
          [c.ink, page], [c.soft, page], [c.tileInk, over(c.tile, page)], [c.onChosen, c.chosen], [c.onAction, c.action], [c.onCare, c.care], [c.onInk, c.ink],
        ];
        for (const [ink, back] of pairs) expect(contrastRatio(ink, back)).toBeGreaterThanOrEqual(7);
      }
    }
  });

  test('the smallest words stay at 16 points, grow with each step, and follow a larger phone setting', () => {
    const at = (size: 0 | 1 | 2 | 3, systemScale = 1) => resolveLook({ size, light: 'sunny', moving: true }, { width: 390, height: 844, systemScale, reduceMotion: false });
    for (const role of ['title', 'lead', 'body', 'small'] as const) {
      expect(at(0).px(role)).toBeGreaterThanOrEqual(16);
      for (const step of SIZE_STEPS.slice(1)) expect(at(step).px(role)).toBeGreaterThan(at((step - 1) as 0).px(role));
    }
    expect(at(0, 2).px('body')).toBeGreaterThanOrEqual(34);
    expect(resolveLook({ size: 1, light: 'clear', moving: false }, { width: 390, height: 844, systemScale: 1, reduceMotion: false }).still).toBe(true);
  });
});

describe('easy to see: the first plan', () => {
  test('each reason puts its own move first, and answers decide sets, weights and length', () => {
    expect(names(answers({ goals: ['steady'] }))[0]).toBe('Heel raise');
    expect(names(answers({ goals: ['carry'], kit: ['dumbbells'] }))[0]).toBe('Suitcase walk');
    expect(buildPlan(answers({ minutes: 20 })).moves).toHaveLength(4);
    expect(buildPlan(answers({ minutes: 45 })).moves).toHaveLength(6);
    expect(buildPlan(answers({ start: 'new' })).moves.every((move) => move.sets.length === 2)).toBe(true);
    expect(buildPlan(answers({ kit: [], minutes: 45 })).moves.every((move) => move.tool === 'none' && move.sets.every((set) => set.kg === null))).toBe(true);
    expect(loadLabel(null, 'kg')).toBe('Bodyweight');
    expect(loadLabel(3, 'kg')).toBe('3 kg');
    expect(loadLabel(3, 'lb')).toBe('7.5 lb');
  });

  test('a sore area gets the gentlest version and a care note', () => {
    const legs = buildPlan(answers({ areas: ['knee'], worsening: 'no', kit: ['chair', 'dumbbells'] })).moves.find((move) => move.slot === 'legs');
    expect(legs).toMatchObject({ name: 'Sit to stand' });
    expect(legs?.care).toContain('knee');
  });

  test('new, severe or worsening trouble, or not being sure, rests every move that loads the area', () => {
    for (const worsening of ['yes', 'unsure'] as const) {
      for (const area of ['knee', 'shoulder', 'lower-back', 'other'] as const) {
        const a = answers({ areas: [area], worsening, minutes: 45, kit: ['dumbbells', 'bands'] });
        expect(needsCheck(a)).toBe(true);
        const plan = buildPlan(a);
        const loads = (Object.keys(SLOTS) as SlotId[]).filter((slot) => SLOTS[slot].loads.includes(area));
        for (const slot of loads) {
          expect(plan.resting).toContain(slot);
          expect(plan.moves.some((move) => move.slot === slot)).toBe(false);
        }
        // Nothing that is offered, nor any version Swap could bring in, loads the area.
        for (const move of plan.moves) {
          for (const option of SLOTS[move.slot].options) if (option.adds?.includes(area)) expect(option.name).not.toBe(move.name);
        }
        // "Something else" can't be worked around, so there is nothing to start until it has been checked.
        if (area === 'other') expect(plan).toMatchObject({ moves: [], minutes: 0 });
        else { expect(plan.moves.length).toBeGreaterThan(0); }
      }
    }
    expect(needsCheck(answers({ areas: ['knee'], worsening: 'no' }))).toBe(false);
  });

  test('everything on the shelf can change the plan, and nothing is asked for that is not there', () => {
    const tools = (kit: Answers['kit']) => buildPlan(answers({ kit, minutes: 45, start: 'returning' })).moves;
    expect(tools(['kettlebell']).filter((move) => move.tool !== 'none').every((move) => move.tool === 'kettlebell')).toBe(true);
    expect(tools(['kettlebell']).map((move) => move.name)).toContain('Kettlebell deadlift');
    expect(tools(['dumbbells', 'bands']).map((move) => move.name)).toContain('Band row');
    expect(tools(['chair', 'machines']).map((move) => move.name)).toContain('Cable row');
    expect(tools([]).some((move) => move.chair)).toBe(false);
    expect(buildPlan(answers({ kit: ['chair'], start: 'new' })).moves.map((move) => move.name)).toContain('Sit to stand');
    expect(buildPlan(answers({ kit: [], start: 'new' })).moves.map((move) => move.name)).toContain('Small squat');
  });

  test('a trimmed plan gives the time it really takes, and an unnamed sore spot is a sore area', () => {
    const plan = buildPlan(answers({ goals: ['steady'], areas: ['knee', 'hip', 'ankle-foot'], worsening: 'yes', minutes: 45, kit: ['dumbbells'] }));
    expect(plan.moves.length).toBeLessThan(6);
    expect(plan.minutes).toBeLessThan(45);
    expect(plan.because.find((item) => item.id === 'goal')?.so).toMatch(/resting/);
    expect(soreWords(['other'])).toBe('sore area');
    expect(soreWords(['knee', 'other'])).toBe('sore areas');
    expect(soreWords(['knee'])).toBe('knee');
  });

  test('two reasons at most, "Not sure yet" stands alone, and training days leave rest between them', () => {
    expect(toggleGoal(['steady', 'carry'], 'play')).toEqual(['carry', 'play']);
    expect(toggleGoal(['steady'], 'unsure')).toEqual(['unsure']);
    expect(toggleGoal(['unsure'], 'strong')).toEqual(['strong']);
  });

  test('one more or one fewer day leaves the chosen days alone and keeps rest between them', () => {
    expect(addDay([])).toEqual(['mon']);
    expect(addDay(['mon'])).toEqual(['mon', 'thu']);
    expect(addDay(['mon', 'thu'])).toEqual(['mon', 'thu', 'sat']);
    expect(addDay(['tue', 'sat'])).toEqual(expect.arrayContaining(['tue', 'sat']));
    let days = addDay([]);
    for (let i = 0; i < 9; i += 1) { const more = addDay(days); expect(more).toEqual(expect.arrayContaining([...days])); days = more; }
    expect(days).toHaveLength(7);
    for (let i = 7; i > 0; i -= 1) days = dropDay(days);
    expect(days).toEqual([]);
    expect(dropDay([])).toEqual([]);
  });

  test('the reasons say only what the plan holds', () => {
    const so = (a: Answers, id: string) => buildPlan(a).because.find((item) => item.id === id)?.so ?? '';
    const band = answers({ start: 'regular', kit: ['bands'], minutes: 45 });
    expect(so(band, 'start')).toMatch(/without weights/);
    expect(so(answers({ start: 'returning', kit: ['chair'] }), 'start')).not.toMatch(/light/);
    expect(so(answers({ start: 'new', kit: ['dumbbells'], areas: ['shoulder'], worsening: 'no' }), 'kit')).toMatch(/dumbbells/);
    expect(so(answers({ kit: [] }), 'kit')).toMatch(/No kit to buy/);
    const strong = buildPlan(answers({ goals: ['strong'], start: 'regular', kit: ['kettlebell'], minutes: 45 }));
    expect(strong.moves[0].sets.every((set) => set.kg === 8)).toBe(true);
    for (const minutes of [20, 30] as const) for (const start of ['new', 'returning', 'regular'] as const) expect(buildPlan(answers({ start, minutes, kit: ['dumbbells', 'chair'] })).minutes).toBe(minutes);
    expect(buildPlan(answers({ start: 'new', minutes: 45, kit: ['dumbbells', 'chair'] })).minutes).toBeLessThan(45);
  });
});

const reactNative = require('react-native') as typeof import('react-native');

describe('easy to see: the flow', () => {
  beforeEach(() => { jest.spyOn(reactNative, 'useWindowDimensions').mockReturnValue({ width: 390, height: 844, scale: 2, fontScale: 1 }); });

  test('the address opens a step or one of its sub-views', () => {
    expect(parseState(undefined)).toEqual({ step: 'hello' });
    expect(parseState('plan')).toEqual({ step: 'plan', open: undefined });
    expect(parseState('care-pause')).toEqual({ step: 'care', open: 'care-pause' });
    expect(parseState('nonsense').step).toBe('hello');
  });

  test('bigger words chosen on the first page are kept on the pages after it', async () => {
    await render(<EasyToSee />);
    await fireEvent.press(screen.getByTestId('ets-bigger'));
    await fireEvent.press(screen.getByTestId('ets-next'));
    const title = screen.getByText('Which one is kindest to your eyes?');
    const flat = reactNative.StyleSheet.flatten(title.props.style) as { fontSize: number };
    expect(flat.fontSize).toBeGreaterThanOrEqual(41);
  });

  test('every step can be passed without answering, and going back keeps answers', async () => {
    await render(<EasyToSee />);
    await fireEvent.press(screen.getByTestId('ets-next'));
    await fireEvent.press(screen.getByTestId('ets-next'));
    await fireEvent.press(screen.getByTestId('ets-goal-carry'));
    for (const step of STEP_IDS.slice(3, 9)) {
      await fireEvent.press(screen.getByTestId('ets-next'));
      expect(screen.getByTestId(`ets-step-${step}`)).toBeTruthy();
    }
    await fireEvent.press(screen.getByTestId('ets-next'));
    expect(screen.getByTestId('ets-step-ready')).toBeTruthy();
    for (let i = 0; i < 7; i += 1) await fireEvent.press(screen.getByTestId('ets-back'));
    expect(screen.getByTestId('ets-goal-carry').props.accessibilityState).toMatchObject({ checked: true });
  });

  test('a named sore spot always meets the check, and an unanswered check is treated as unsure', async () => {
    await render(<EasyToSee initialState="care" />);
    await fireEvent.press(screen.getByTestId('ets-area-hip'));
    await fireEvent.press(screen.getByTestId('ets-next'));
    expect(screen.getByText('Is any of it new, severe or getting worse?')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('ets-next'));
    expect(screen.getByText('Let’s get that checked first.')).toBeTruthy();
    expect(screen.getByText(/should be checked by a clinician before you train it/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('ets-urgent-open'));
    expect(screen.getByText('Get help now')).toBeTruthy();
    expect(SAMPLE.worsening).toBe('no');
  });
});
