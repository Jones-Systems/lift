import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { OnboardingV4 } from '../../src/features/onboarding-v4/OnboardingV4';
import { HELP } from '../../src/features/onboarding-v4/Help';
import {
  cottage, flag, frontRidge, frontTufts, heightAt, midFirs, midRidge, nearFirs, nearRidge, peakLit, peakShade, ridgeFill, ridgeLine,
} from '../../src/features/onboarding-v4/terrain';
import {
  adaptFirstWorkout, BEAT_IDS, beatReady, EASE_AREAS, EQUIPMENT, GOALS, INITIAL_ANSWERS, toggleEquipment, weekAdvice, weekRibbon, weeklyMinutes, type Answers,
} from '../../src/features/onboarding-v4/model';

const answers = (patch: Partial<Answers>): Answers => ({ ...INITIAL_ANSWERS, goal: 'everyday', start: 'returning', reminder: 'morning', ...patch });
const names = (a: Answers) => adaptFirstWorkout(a).moves.map((m) => `${m.status}:${m.name}`);

describe('onboarding V4 model', () => {
  test('runs twelve beats, welcome first and the account last', () => {
    expect(BEAT_IDS).toHaveLength(12);
    expect(BEAT_IDS[0]).toBe('welcome');
    expect(BEAT_IDS[BEAT_IDS.length - 1]).toBe('account');
    expect(BEAT_IDS.indexOf('practice')).toBeLessThan(BEAT_IDS.indexOf('account'));
  });

  test('time trims movements with a reason, and kept movements adapt to equipment and comfort', () => {
    const short = adaptFirstWorkout(answers({ minutes: 20 }));
    expect(short).toMatchObject({ kept: 4, sets: 2, minutes: 20 });
    const calf = short.moves.find((m) => m.id === 'calf');
    expect(calf).toMatchObject({ status: 'trimmed', dose: 'Not today', why: 'Trimmed to fit 20 minutes. It returns when a session has room.' });

    expect(adaptFirstWorkout(answers({ minutes: 45 })).kept).toBe(7);
    expect(names(answers({ ease: ['knees'], equipment: ['dumbbells', 'bench'] }))).toContain('kept:Box squat to a bench');
    expect(names(answers({ ease: ['back'] }))).toContain('kept:Hip hinge drill');
    expect(names(answers({ equipment: ['body'] })).slice(0, 4)).toEqual([
      'kept:Sit-to-stand', 'kept:Hip hinge with a broomstick', 'kept:Incline push-up', 'kept:Towel row on a door',
    ]);
    expect(names(answers({ equipment: ['bands'] }))).toContain('kept:Band row');
    expect(adaptFirstWorkout(answers({ start: 'new', minutes: 30 })).sets).toBe(2);
  });

  test('the week ribbon pairs strength days with easy walks and flags heavy or back-to-back weeks', () => {
    expect(weekRibbon(['mon', 'wed', 'fri']).map((cell) => cell.kind)).toEqual(['strength', 'walk', 'strength', 'walk', 'strength', 'walk', 'rest']);
    expect(weekAdvice(['mon', 'wed', 'fri'])).toBeNull();
    expect(weekAdvice([])).toBe('Pick at least one day. Two or three is a strong start.');
    expect(weekAdvice(['mon', 'tue'])).toBe('Monday and Tuesday are back to back. That’s fine; the second will be lighter.');
    expect(weekAdvice(['mon', 'tue', 'wed', 'thu', 'fri'])).toMatch(/^5 days is a lot to start with\./);
    expect(weeklyMinutes(answers({ days: ['mon', 'thu'], minutes: 45 }))).toBe(90);
  });

  test('Continue explains what is missing, and “Just my body” excludes the weights', () => {
    expect(beatReady('goal', INITIAL_ANSWERS)).toEqual({ ready: false, reason: 'Choose what matters most to continue.' });
    expect(beatReady('goal', answers({}))).toEqual({ ready: true });
    expect(beatReady('body', answers({ ease: [], easeNone: true }))).toEqual({ ready: true });
    expect(beatReady('week', answers({ days: [] })).ready).toBe(false);
    expect(toggleEquipment(['dumbbells', 'bench'], 'body')).toEqual(['body']);
    expect(toggleEquipment(['body'], 'kettlebell')).toEqual(['kettlebell']);
    expect(toggleEquipment(['dumbbells'], 'dumbbells')).toEqual([]);
  });
});

// The renderer's mocked window reports a 2× font scale; the flow runs at a standard phone size and text scale
// unless a test says otherwise. The real module object is spied so the component's own import sees it.
const reactNative = require('react-native') as typeof import('react-native');
const windowAt = (width: number, height: number, fontScale: number) =>
  jest.spyOn(reactNative, 'useWindowDimensions').mockReturnValue({ width, height, scale: 2, fontScale });

describe('onboarding V4 flow', () => {
  beforeEach(() => { windowAt(390, 844, 1); });

  test('Continue waits for a goal, then moves to the next beat', async () => {
    await render(<OnboardingV4 initialBeat="goal" />);
    expect(screen.getByText('Choose what matters most to continue.')).toBeTruthy();
    expect(screen.getByTestId('onboarding-continue').props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(screen.getByTestId('onboarding-goal-everyday'));
    expect(screen.getByTestId('onboarding-continue').props.accessibilityState).toMatchObject({ disabled: false });
    await fireEvent.press(screen.getByTestId('onboarding-continue'));
    expect(screen.getByTestId('onboarding-beat-start')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('onboarding-back'));
    expect(screen.getByTestId('onboarding-beat-goal')).toBeTruthy();
  });

  test('the live week builder updates the ribbon as days are tapped', async () => {
    await render(<OnboardingV4 initialBeat="week" />);
    expect(screen.getByText('3 strength days')).toBeTruthy();
    expect(screen.getByText('90 min a week · Mon · Wed · Fri')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('onboarding-day-sat'));
    expect(screen.getByText('4 strength days')).toBeTruthy();
    expect(screen.getByText('120 min a week · Mon · Wed · Fri · Sat')).toBeTruthy();
  });

  test('the practice mini-set counts three reps before Continue stops offering to skip', async () => {
    await render(<OnboardingV4 initialBeat="practice" />);
    expect(screen.getByText('Continue without practising')).toBeTruthy();
    for (let i = 0; i < 3; i += 1) await fireEvent.press(screen.getByTestId('onboarding-rep'));
    expect(screen.getByText('All three done')).toBeTruthy();
    expect(screen.getByTestId('onboarding-rep').props.accessibilityState).toMatchObject({ disabled: true });
    expect(screen.getByText('Continue')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('onboarding-rep-again'));
    expect(screen.getByText('Continue without practising')).toBeTruthy();
  });

  test('at large text on a short window the footer scrolls with the beat and uses a short skip label', async () => {
    windowAt(320, 568, 2);
    await render(<OnboardingV4 initialBeat="practice" />);
    const body = screen.getByTestId('onboarding-scroll');
    expect(within(body).getByTestId('onboarding-continue')).toBeTruthy();
    expect(within(body).getByText('Skip practice')).toBeTruthy();
    expect(screen.queryByText('Continue without practising')).toBeNull();
  });

  test('the account comes last, after the plan, and can be put off', async () => {
    await render(<OnboardingV4 initialBeat="account" />);
    expect(screen.getByTestId('onboarding-plan-card')).toBeTruthy();
    expect(screen.getByTestId('onboarding-apple')).toBeTruthy();
    expect(screen.getByTestId('onboarding-later')).toBeTruthy();
    expect(screen.queryByTestId('onboarding-continue')).toBeNull();
  });

  test('every step after the welcome has a question mark that explains it, and closes again', async () => {
    const view = await render(<OnboardingV4 initialBeat="welcome" />);
    expect(screen.getByTestId('onboarding-wordmark')).toHaveTextContent('form', { exact: true });
    for (const beat of BEAT_IDS.slice(1)) {
      await view.rerender(<OnboardingV4 key={beat} initialBeat={beat} />);
      const topic = beat as Exclude<(typeof BEAT_IDS)[number], 'welcome'>;
      expect(screen.getByTestId(`onboarding-help-${topic}`).props.accessibilityLabel).toBe(`Help: ${HELP[topic].title}`);
    }
    await fireEvent.press(screen.getByTestId('onboarding-help-account'));
    expect(screen.getByText(HELP.account.body[0])).toBeTruthy();
    await fireEvent.press(screen.getByTestId('onboarding-help-account-done'));
    expect(screen.queryByText(HELP.account.body[0])).toBeNull();
  });

  test('a choice says what it changes only once it is picked', async () => {
    await render(<OnboardingV4 initialBeat="goal" />);
    const { means } = GOALS[0];
    expect(screen.queryByText(means)).toBeNull();
    await fireEvent.press(screen.getByTestId('onboarding-goal-everyday'));
    expect(screen.getByText(means)).toBeTruthy();
    expect(screen.getByTestId('onboarding-goal-everyday').props.accessibilityLabel).toContain(means);
  });

  test('the reminder step shows the very message the chosen plan would send', async () => {
    await render(<OnboardingV4 initialBeat="rhythm" />);
    expect(screen.getByText('Monday · 7:30 AM')).toBeTruthy();
    expect(screen.getByText('Starting with box squat to a bench. Ready when you are.')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('onboarding-reminder-none'));
    expect(screen.queryByText('Monday · 7:30 AM')).toBeNull();
    expect(screen.getByText('Monday · on Today, whenever you open it')).toBeTruthy();
  });

  test('names each step for the page that hosts the preview', async () => {
    const onScreen = jest.fn();
    await render(<OnboardingV4 initialBeat="week" onScreen={onScreen} />);
    await fireEvent.press(screen.getByTestId('onboarding-continue'));
    await fireEvent.press(screen.getByTestId('onboarding-back'));
    expect(onScreen.mock.calls).toEqual([['Your week'], ['Movements'], ['Your week']]);
  });

  test('large text trades the drawings for room and keeps every control', async () => {
    windowAt(390, 844, 2);
    const view = await render(<OnboardingV4 initialBeat="body" />);
    expect(screen.queryByTestId('onboarding-body-map')).toBeNull();
    for (const area of [...EASE_AREAS.map((a) => a.id), 'none']) expect(screen.getByTestId(`onboarding-ease-${area}`)).toBeTruthy();
    await view.rerender(<OnboardingV4 key="equipment" initialBeat="equipment" />);
    for (const item of EQUIPMENT) expect(screen.getByTestId(`onboarding-equipment-${item.id}`)).toBeTruthy();
  });
});

describe('onboarding V4 landscape', () => {
  test('every layer is a finite drawing, and the cottage and flag stand on the near hill', () => {
    const drawings = [frontTufts, midFirs, nearFirs, peakLit, peakShade, ...[frontRidge, midRidge, nearRidge].flatMap((ridge) => [ridgeLine(ridge), ridgeFill(ridge, 30)])];
    for (const path of drawings) {
      expect(path.startsWith('M')).toBe(true);
      expect(path).not.toMatch(/NaN|Infinity|undefined/);
    }
    for (const place of [cottage, flag]) expect(place.y).toBe(heightAt(nearRidge, place.x));
  });
});
