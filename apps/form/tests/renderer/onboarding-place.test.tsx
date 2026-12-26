import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { OnboardingPlace } from '../../src/features/onboarding-place/OnboardingPlace';
import {
  buildFirstWorkout, FIRST_ANSWERS, GEAR_FOR, MOVES, loadText, nextDay, onHold, ready, SAMPLE_ANSWERS, STEP_IDS, STEPS, usesWeight, withJustMe, withPlace, type Answers,
} from '../../src/features/onboarding-place/model';
import { groundOf, paletteAt, wallOf } from '../../src/features/onboarding-place/paletteTokens';

const having = (patch: Partial<Answers>): Answers => ({ ...FIRST_ANSWERS, goals: ['stronger'], experience: 'returning', place: 'home', ...patch });

describe('a place that changes: what the answers do', () => {
  test('runs twelve moments from first light to evening', () => {
    expect(STEP_IDS).toEqual(['welcome', 'light', 'hopes', 'trail', 'week', 'place', 'gear', 'gentle', 'you', 'plan', 'keep', 'evening']);
    const hours = STEPS.map((step) => step.hour);
    expect([...hours].sort((a, b) => a - b)).toEqual(hours);
  });

  test('never plans or offers a movement that loads a named area, or needs something that is not there', () => {
    const areas = ['neck', 'shoulder', 'upper-back', 'lower-back', 'elbow-wrist', 'hip', 'knee', 'ankle-foot'] as const;
    for (const area of areas) for (const worsening of ['no', 'yes'] as const) for (const gear of [[], GEAR_FOR.home, GEAR_FOR.gym]) {
      const a = having({ areas: [area], worsening, gear, minutes: 60, experience: 'regular' });
      const plan = buildFirstWorkout(a);
      expect(plan.moves.length).toBeGreaterThanOrEqual(2);
      for (const id of plan.moves.flatMap((m) => [m.id, ...m.others.map((o) => o.id)])) {
        const move = MOVES.find((m) => m.id === id)!;
        expect(move.loads).not.toContain(area);
        expect(move.needs.length === 0 || move.needs.some((need) => gear.includes(need))).toBe(true);
      }
    }
  });

  test('a worry that is new, worse or unsure is held back, and an unnamed one keeps to the gentlest movements', () => {
    expect(onHold(having({ areas: ['knee'], worsening: 'unsure' }))).toBe(true);
    expect(onHold(having({ areas: ['knee'], worsening: 'no' }))).toBe(false);
    // An area on hold is neither loaded nor worked, and the plan says it is shorter.
    for (const area of ['neck', 'shoulder', 'lower-back', 'hip', 'knee', 'ankle-foot'] as const) {
      const held = buildFirstWorkout(having({ areas: [area], worsening: 'yes', gear: GEAR_FOR.home }));
      expect(held.moves.length).toBeGreaterThanOrEqual(2);
      expect(held.minutes).toBeLessThanOrEqual(35);
      for (const m of held.moves) expect(MOVES.find((move) => move.id === m.id)!.works).not.toContain(area);
    }
    const plan = buildFirstWorkout(having({ areas: ['other'], worsening: 'yes', gear: GEAR_FOR.gym, experience: 'regular' }));
    expect(plan.heldBack).toBe('what you told us about');
    expect(plan.moves.every((m) => MOVES.find((move) => move.id === m.id)!.level === 1)).toBe(true);
  });

  test('time, experience, age and gear each change the first workout', () => {
    expect(buildFirstWorkout(having({ minutes: 20 })).moves).toHaveLength(4);
    expect(buildFirstWorkout(having({ minutes: 45 })).moves).toHaveLength(6);
    expect(buildFirstWorkout(having({ experience: 'new' })).moves[0].sets).toHaveLength(2);
    expect(buildFirstWorkout(having({ age: 64 }))).toMatchObject({ restSeconds: 90, warmupMinutes: 6 });
    expect(buildFirstWorkout(having({ age: 30 }))).toMatchObject({ restSeconds: 60, warmupMinutes: 4 });
    // Weight is asked only when the plan has a first weight that it changes.
    expect(usesWeight(having({ gear: ['chair', 'bands'] }))).toBe(false);
    expect(usesWeight(having({ gear: ['barbell'] }))).toBe(false);
    for (const experience of ['new', 'returning', 'regular'] as const) {
      const a = having({ gear: ['chair', 'dumbbells'], experience, minutes: 35 });
      expect(usesWeight(a)).toBe(true);
      const first = (weightKg: number) => {
        const move = buildFirstWorkout({ ...a, weightKg }).moves.find((m) => m.sets[0].kg !== null)!;
        return loadText(move.sets[0].kg, 'lb', move.prop, move.each);
      };
      expect(first(55)).not.toBe(first(100));
      expect(first(75)).toMatch(/^\d+ lb/);
    }
    expect(withPlace(having({ gear: ['chair', 'dumbbells'] }), 'outside').gear).toEqual(['dumbbells']);
    expect(nextDay([1, 3, 5], 5)).toBe(1);
  });

  test('the first hope shapes the plan, and the reason names only what it did', () => {
    const room = { gear: GEAR_FOR.home, minutes: 35 } as const;
    const slots = (goals: Answers['goals']) => buildFirstWorkout(having({ ...room, goals })).moves.map((m) => m.slot);
    expect(slots(['stronger']).slice(0, 2)).toEqual(['legs', 'hips']);
    expect(slots(['keep-up-family']).slice(0, 2)).toEqual(['legs', 'carry']);
    expect(slots(['independent']).slice(0, 2)).toEqual(['legs', 'steady']);
    expect(slots(['build-muscle']).slice(0, 2)).toEqual(['push', 'pull']);
    const easier = buildFirstWorkout(having({ ...room, goals: ['less-pain'] }));
    for (const m of easier.moves) expect(MOVES.find((move) => move.id === m.id)!.level).toBe(1);
    // Nothing for the legs without a chair when a knee is sore, so the reason doesn't claim it.
    const sore = buildFirstWorkout(having({ gear: ['dumbbells'], goals: ['keep-up-family'], areas: ['knee'], worsening: 'no' }));
    expect(sore.moves[0].slot).toBe('carry');
    expect(sore.reasons[0]).toContain('so it starts with easy carry');
  });

  test('looking at another place, or “Just me”, never loses the equipment', () => {
    const home = having({ gear: ['chair', 'barbell'] });
    expect(withPlace(withPlace(home, 'outside'), 'home').gear).toEqual(['chair', 'barbell']);
    const justMe = withJustMe(home, true);
    expect(justMe).toMatchObject({ gear: [], gearNone: true });
    expect(withJustMe(justMe, false)).toMatchObject({ gear: ['chair', 'barbell'], gearNone: false });
  });

  test('says what is missing before going on', () => {
    expect(ready('hopes', FIRST_ANSWERS, false)).toEqual({ ok: false, hint: 'Choose at least one' });
    expect(ready('gentle', { ...FIRST_ANSWERS, areas: ['knee'] }, true)).toEqual({ ok: false, hint: 'Choose the closest answer' });
    expect(ready('you', FIRST_ANSWERS, false)).toEqual({ ok: true });
  });
});

const channel = (value: number) => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
const light = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => channel(parseInt(hex.slice(i, i + 2), 16) / 255));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe('a place that changes: words stay easy to read', () => {
  test.each(STEPS.flatMap((step) => (['soft', 'clear'] as const).map((look) => [step.id, look, step.hour] as const)))('%s in the %s look', (_, look, hour) => {
    const p = paletteAt(hour, look);
    const least = look === 'clear' ? 7 : 4.5;
    for (const place of ['home', 'outside', 'gym', null] as const) {
      expect(contrast(p.onGround, groundOf(p, place))).toBeGreaterThanOrEqual(least);
      expect(contrast(p.onGroundSoft, groundOf(p, place))).toBeGreaterThanOrEqual(4.5);
      expect(contrast(p.ink, wallOf(p, place))).toBeGreaterThanOrEqual(least);
    }
    expect(contrast(p.ink, p.skyTop)).toBeGreaterThanOrEqual(least);
    expect(contrast(p.onLit, p.lit)).toBeGreaterThanOrEqual(least);
    expect(contrast(p.onAction, p.action)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(p.onGround, p.pebble)).toBeGreaterThanOrEqual(least);
  });
});

const reactNative = require('react-native') as typeof import('react-native');
const press = async (id: string) => { await fireEvent.press(screen.getByTestId(id)); };
const checked = (id: string) => screen.getByTestId(id).props.accessibilityState?.checked;

describe('a place that changes: the flow', () => {
  beforeEach(() => { jest.spyOn(reactNative, 'useWindowDimensions').mockReturnValue({ width: 390, height: 844, scale: 2, fontScale: 1 }); });
  afterEach(() => { jest.restoreAllMocks(); });

  test('waits for an answer, and going back keeps every answer', async () => {
    await render(<OnboardingPlace initialStep="hopes" />);
    expect(screen.getByText('Choose at least one')).toBeTruthy();
    expect(screen.getByTestId('place-continue').props.accessibilityState).toMatchObject({ disabled: true });
    await press('place-hope-stronger');
    await press('place-continue');
    await press('place-trail-new');
    await press('place-continue');
    await press('place-day-6');
    await press('place-back');
    expect(checked('place-trail-new')).toBe(true);
    await press('place-back');
    expect(checked('place-hope-stronger')).toBe(true);
    await press('place-continue'); await press('place-continue');
    expect(checked('place-day-6')).toBe(true);
  });

  test('sensitive questions can be skipped, and a worry asks whether it is new or worse', async () => {
    await render(<OnboardingPlace initialStep="gentle" />);
    await press('place-skip');
    expect(screen.getByText('A little about you.')).toBeTruthy();
    expect(screen.getByText('I’d rather not say')).toBeTruthy();
    await press('place-back');
    await press('place-area-knee');
    await press('place-continue');
    expect(screen.getByText('Is it new, severe or getting worse?')).toBeTruthy();
    await press('place-check-unsure');
    await press('place-continue');
    expect(screen.getByText('New, severe or worsening pain should be checked by a clinician before you train it.')).toBeTruthy();
    await press('place-urgent');
    expect(screen.getByText('Get help now')).toBeTruthy();
  });

  test('signing in is its own moment and never enters the later ones', async () => {
    await render(<OnboardingPlace />);
    await press('place-sign-in');
    expect(screen.getByText('Welcome back.')).toBeTruthy();
    expect(screen.getByText('1 of 12')).toBeTruthy();
    await press('place-start-new');
    expect(screen.getByText('A place to get strong, at your pace.')).toBeTruthy();
  });

  test('says why it asks', async () => {
    await render(<OnboardingPlace initialStep="you" />);
    await press('place-info');
    expect(screen.getByText('What these change')).toBeTruthy();
  });

  test('a swap changes the plan', async () => {
    await render(<OnboardingPlace initialStep="plan" />);
    const first = buildFirstWorkout({ ...SAMPLE_ANSWERS, unit: 'lb' }).moves.find((m) => m.others.length)!;
    await press('place-open-plan');
    if (!screen.queryByTestId(`place-swap-open-${first.slot}`)) await press(`place-plan-${first.slot}`);
    await press(`place-swap-open-${first.slot}`);
    await press(`place-swap-${first.others[0].id}`);
    expect(screen.getAllByText(first.others[0].name).length).toBeGreaterThan(0);
    expect(screen.queryByText(first.name)).toBeNull();
  });

  test('nothing starts until the workout is named and confirmed', async () => {
    await render(<OnboardingPlace initialStep="evening" />);
    await press('place-peek');
    expect(screen.getByText('Start your first workout?')).toBeTruthy();
    const plan = buildFirstWorkout({ ...SAMPLE_ANSWERS, unit: 'lb' });
    expect(screen.getByText(`${plan.name}, about ${plan.minutes} minutes`)).toBeTruthy();
    for (const move of plan.moves) expect(screen.getByText(new RegExp(`^${move.name}: `))).toBeTruthy();
    expect(screen.queryByText('Ready when you are.')).toBeNull();
    await press('place-door-start');
    await act(async () => { await Promise.resolve(); });
    expect(screen.getByText('Ready when you are.')).toBeTruthy();
  });

  test('the easier look can be switched on from any moment', async () => {
    await render(<OnboardingPlace initialStep="week" />);
    expect(checked('place-look')).toBe(false);
    await press('place-look');
    expect(checked('place-look')).toBe(true);
  });
});
