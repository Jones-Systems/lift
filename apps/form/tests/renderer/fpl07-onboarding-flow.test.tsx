// FPL-07 legacy onboarding polish: typed number entry beside the steppers, the anchored footer that keeps a notice and
// its retry directly above a resting primary action, and the directional step stage. The Reanimated mock resolves every
// animation to its target, so these tests watch what the flow asks its motion leaves for (the FlowStep direction and the
// focus target), not how anything looks on a device.
import React from 'react';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo } from 'react-native';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react-native';
import type { Account, Onboarding } from '../../src/api/domain';
import { FormResources } from '../../src/api/resources';
import { FormTransport } from '../../src/api/transport';
import type { SpeechPort } from '../../src/features/contract';
import { OnboardingFlow } from '../../src/features/onboarding/OnboardingFlow';

type StageProps = { stepKey: string; direction: string };
const mockStages: StageProps[] = [];
const mockFocus: string[] = [];

jest.mock('../../src/features/shared/flowStep', () => {
  const React = require('react') as typeof import('react');
  const actual = jest.requireActual<typeof import('../../src/features/shared/flowStep')>('../../src/features/shared/flowStep');
  return {
    ...actual,
    FlowStep: (props: StageProps & { children?: React.ReactNode }) => {
      mockStages.push({ stepKey: props.stepKey, direction: props.direction });
      return React.createElement(actual.FlowStep, props as never);
    },
    useFocusTitleOnChange: (stepKey: string, titleId: string) => {
      const seen = React.useRef(stepKey);
      React.useEffect(() => {
        if (seen.current === stepKey) return;
        seen.current = stepKey;
        mockFocus.push(`${stepKey}:${titleId}`);
      }, [stepKey, titleId]);
    },
  };
});

const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status });
function unexpectedSpeech(): never { throw new Error('This flow must not invoke speech'); }
const speech: SpeechPort = {
  availability: async () => unexpectedSpeech(), requestPermissions: async () => unexpectedSpeech(),
  start: async () => unexpectedSpeech(), stop: async () => {}, cancel: async () => {},
  subscribe: unexpectedSpeech, acceptReview: unexpectedSpeech, dispose: async () => {},
};
type Patch = Pick<Onboarding, 'step'> & Partial<Pick<Onboarding, 'answers' | 'preferences'>> & { expectedRevision: number };

async function mount(step: Onboarding['step'], options: { units?: 'metric' | 'imperial'; fail?: (attempt: number) => boolean } = {}) {
  const imperial = options.units === 'imperial';
  const account: Account = {
    accountId: 'synthetic-fpl07', appAccountToken: 'synthetic-token',
    onboarding: { revision: 4, step, answers: { name: 'Synthetic' }, preferences: {}, status: 'draft', completedAt: null },
    profile: { revision: 1, name: 'Synthetic', age: null, heightCm: null, weightKg: null,
      trainingBackground: 'returning', injuryHistory: '', goals: ['stronger'] },
    preferences: { revision: 1, appMode: 'basic', mascot: 'none', animationStyle: 'short', loadUnit: imperial ? 'lb' : 'kg',
      heightUnit: imperial ? 'ft-in' : 'cm', coachVoice: 'direct', communication: 'concise', trainingDaysPerWeek: 3,
      sessionMinutes: 35, equipment: ['dumbbells'], remindersEnabled: false },
  };
  const bodies: Patch[] = [];
  let revision = 4;
  const api = new FormTransport('https://form.renderer.invalid', {
    async load() { return null; }, async save() { throw new Error('Unexpected session save'); }, async clear() {},
  }, async (_url, init) => {
    const body: Patch = JSON.parse(String(init?.body));
    bodies.push(body);
    if (options.fail?.(bodies.length)) throw new TypeError('Synthetic network loss after dispatch');
    revision = body.expectedRevision + 1;
    return json({ ...account.onboarding, step: body.step, answers: { ...account.onboarding.answers, ...body.answers },
      preferences: { ...account.onboarding.preferences, ...body.preferences }, revision });
  });
  await render(<OnboardingFlow resources={new FormResources(api)} account={account} speech={speech}
    onAccount={jest.fn()} onUnauthenticated={jest.fn()} onDone={jest.fn()} />);
  return { bodies };
}

/** Host component names from an element up to the root. */
function ancestry(element: { type: unknown; parent: unknown } | null): string[] {
  const names: string[] = [];
  for (let node = element; node; node = node.parent as typeof node) if (typeof node.type === 'string') names.push(node.type);
  return names;
}
const disabled = (id: string) => screen.getByTestId(id).props.accessibilityState?.disabled === true;
const press = async (id: string) => { await fireEvent.press(screen.getByTestId(id)); await act(async () => {}); };

beforeEach(() => {
  mockStages.length = 0;
  mockFocus.length = 0;
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
});
afterEach(async () => { await cleanup(); });

test('age can be typed: a too-low entry is called out after the field loses focus and holds Continue until fixed', async () => {
  const { bodies } = await mount('measurements');
  expect(screen.getByTestId('screen-onboarding-age')).toBeTruthy();
  const input = screen.getByTestId('a-age-field-input');
  expect(input.props.keyboardType).toBe('number-pad');
  expect(input.props.accessibilityLabel).toBe('Age, years');

  await fireEvent(input, 'focus');
  await fireEvent.changeText(input, '7');
  expect(disabled('a-continue')).toBe(true);
  expect(screen.queryByTestId('a-age-field-error')).toBeNull();
  await fireEvent(input, 'blur');
  expect(screen.getByTestId('a-age-field-error').props.accessibilityLabel).toBe('Enter an age from 13 to 120, in whole years.');

  await fireEvent(input, 'focus');
  await fireEvent.changeText(input, '142');
  expect(screen.getByTestId('a-age-field-error')).toBeTruthy();
  await fireEvent.changeText(input, '42');
  expect(screen.queryByTestId('a-age-field-error')).toBeNull();
  expect(disabled('a-continue')).toBe(false);
  await press('a-continue');
  expect(bodies).toEqual([{ step: 'measurements', expectedRevision: 4, answers: { age: 42 } }]);
  expect(screen.getByTestId('screen-onboarding-body')).toBeTruthy();
});

test('the stepper keeps its E2E label and first value, and the skip sits with the question instead of the footer', async () => {
  const { bodies } = await mount('measurements');
  await fireEvent.press(screen.getByLabelText('Increase Age, years'));
  expect(screen.getByTestId('a-age-field-input').props.value).toBe('40');
  expect(screen.queryByTestId('a-footer-secondary')).toBeNull();
  await press('a-age-skip');
  expect(bodies).toEqual([{ step: 'measurements', expectedRevision: 4, answers: { age: null } }]);
  // One tap declines and moves on; the declined answer is not mistaken for an edit made during its own save.
  expect(screen.getByTestId('screen-onboarding-body')).toBeTruthy();
});

test('Skip on Injuries saves an empty answer and moves on in one tap', async () => {
  const { bodies } = await mount('injuries');
  expect(screen.getByTestId('screen-onboarding-injury')).toBeTruthy();
  await press('a-skip');
  expect(bodies).toEqual([{ step: 'injuries', expectedRevision: 4, answers: { injuryHistory: '' } }]);
  expect(screen.getByTestId('screen-onboarding-coach')).toBeTruthy();
});

test('imperial height and weight are typed in feet, inches and pounds and saved in centimetres and kilograms', async () => {
  const { bodies } = await mount('measurements', { units: 'imperial' });
  await press('a-age-skip');
  expect(screen.getByTestId('screen-onboarding-body')).toBeTruthy();
  await fireEvent.changeText(screen.getByTestId('a-height-field-ft'), '5');
  await fireEvent.changeText(screen.getByTestId('a-height-field-in'), '10');
  await fireEvent.changeText(screen.getByTestId('a-weight-field-input'), '154');
  await press('a-continue');
  expect(bodies[1]).toEqual({ step: 'measurements', expectedRevision: 5,
    answers: { heightCm: 177.8, weightKg: 69.9 }, preferences: { heightUnit: 'ft-in', loadUnit: 'lb' } });
});

test('an unconfirmed write keeps its notice and retry in the anchored footer while the primary action rests', async () => {
  const { bodies } = await mount('name', { fail: attempt => attempt === 1 });
  await press('a-continue');
  const notice = screen.getByTestId('a-onboarding-notice');
  expect(notice).toBeTruthy();
  // The notice is outside the scrolling page, beside the action it concerns.
  expect(ancestry(notice)).not.toContain('RCTScrollView');
  expect(ancestry(screen.getByTestId('a-continue'))).not.toContain('RCTScrollView');
  expect(disabled('a-continue')).toBe(true);
  await fireEvent.press(within(notice).getByText('Try again'));
  await act(async () => {});
  expect(bodies).toHaveLength(2);
  expect(bodies[1]).toEqual(bodies[0]);
  expect(screen.getByTestId('screen-onboarding-age')).toBeTruthy();
  expect(screen.queryByTestId('a-onboarding-notice')).toBeNull();
});

test('steps enter forward, Back enters from the other side, and VoiceOver focus moves to each new title', async () => {
  await mount('measurements');
  await fireEvent.press(screen.getByLabelText('Increase Age, years'));
  await press('a-continue');
  expect(screen.getByTestId('screen-onboarding-body')).toBeTruthy();
  await press('a-back');
  expect(screen.getByTestId('screen-onboarding-age')).toBeTruthy();
  const changes = mockStages.filter((stage, i) => i === 0 || stage.stepKey !== mockStages[i - 1].stepKey);
  expect(changes).toEqual([
    { stepKey: 'age', direction: 'none' }, { stepKey: 'body', direction: 'forward' }, { stepKey: 'age', direction: 'back' },
  ]);
  expect(mockFocus).toEqual(['body:a-question', 'age:a-question']);
  // The progress bar is anchored above the stage, is decorative, and tracks the question.
  expect(screen.queryByTestId('a-onboarding-progress')).toBeNull();
  expect(screen.getByTestId('a-onboarding-progress', { includeHiddenElements: true }).props.accessibilityValue).toEqual({ min: 0, max: 100, now: 25 });
});
