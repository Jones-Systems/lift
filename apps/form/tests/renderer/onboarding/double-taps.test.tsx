// Setup's buttons sit in the same place on every page. The second tap of a double-tap must not answer or skip the page that follows.
import React from 'react';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { Linking } from 'react-native';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import type { Account, Onboarding } from '../../../src/api/domain';
import type { FormResources } from '../../../src/api/resources';
import type { SpeechPort } from '../../../src/features/contract';
import { OnboardingFlow } from '../../../src/features/onboarding/OnboardingFlow';

jest.mock('../../../src/features/baseline/store', () => ({ createBaselineStore: () => ({ load: async () => null }) }));

let clock = 0;
beforeEach(() => { jest.spyOn(performance, 'now').mockImplementation(() => clock); });
afterEach(async () => { await cleanup(); jest.restoreAllMocks(); });

/** The server answers at once, so the next page is open before the second tap. */
async function open(step: Onboarding['step']) {
  const account: Account = {
    accountId: 'synthetic', appAccountToken: 'synthetic-token',
    onboarding: { revision: 1, step, answers: { age: 44, ...(step === 'review' ? { injuryHistory: '' } : {}) }, preferences: {}, status: 'draft', completedAt: null },
    profile: { revision: 1, name: 'Sam', age: null, heightCm: null, weightKg: null, trainingBackground: 'returning', injuryHistory: '', goals: ['stronger'] },
    preferences: { revision: 1, appMode: 'basic', mascot: 'none', animationStyle: 'short', loadUnit: 'kg', heightUnit: 'cm',
      coachVoice: 'direct', communication: 'concise', trainingDaysPerWeek: 3, sessionMinutes: 35, equipment: ['dumbbells'], remindersEnabled: false },
  };
  const saves: Partial<Onboarding>[] = [], onDone = jest.fn();
  const resources = {
    onboarding: async (base: Onboarding, patch: Partial<Onboarding>) => { saves.push(patch); return { ...base, ...patch, revision: base.revision + 1 }; },
    completeOnboarding: async (base: Onboarding) => ({ ...base, status: 'completed', revision: base.revision + 1 }),
    account: async () => account,
  } as unknown as FormResources;
  await render(<OnboardingFlow resources={resources} account={account} speech={{} as SpeechPort} onAccount={() => {}} onUnauthenticated={() => {}} onDone={onDone} />);
  clock += 1000;
  return { saves, onDone };
}
/** A finger on the glass: a parent that takes the touch keeps it from the button. VoiceOver presses the button directly. */
async function touch(id: string) {
  const target = screen.getByTestId(id);
  if (await fireEvent(target, 'startShouldSetResponderCapture') !== true) await fireEvent.press(target);
}
const on = (page: string) => expect(screen.getByTestId(`screen-onboarding-${page}`)).toBeTruthy();

test('a double-tap on Continue does not refuse the next question, and a later tap does', async () => {
  const f = await open('name');
  await touch('a-continue');
  clock += 300;
  await touch('a-footer-secondary'); // "I’d rather not say" is now where Continue was
  on('age');
  expect(f.saves).toHaveLength(1);
  clock += 200;
  await touch('a-footer-secondary');
  on('body');
  expect(f.saves).toEqual([expect.objectContaining({ step: 'name' }), { step: 'measurements', answers: { age: null } }]);
});

test('a double-tap on Continue does not skip a page that only has something to read', async () => {
  await open('measurements');
  on('body');
  await touch('a-continue');
  clock += 300;
  await touch('a-continue');
  on('outcome-pain');
  expect(screen.getByRole('header', { name: /^One in four U.S. adults/ })).toBeTruthy();
});

test('a source that cannot open says so and can be retried', async () => {
  const openURL = jest.spyOn(Linking, 'openURL').mockRejectedValueOnce(new Error('offline')).mockResolvedValue(true);
  await open('measurements');
  await touch('a-continue');
  await fireEvent.press(screen.getByTestId('a-sources'));
  const source = () => screen.getAllByRole('button', { name: /^Open source/ })[0]!;
  await fireEvent.press(source());
  expect(screen.getByText('Couldn’t open this link. Please try again.')).toBeTruthy();
  await fireEvent.press(source());
  expect(screen.queryByText('Couldn’t open this link. Please try again.')).toBeNull();
  expect(openURL).toHaveBeenCalledTimes(2);
});

test('a double-tap on Build my plan stays on the page that says setup is done', async () => {
  const f = await open('review');
  await touch('a-build');
  clock += 300;
  await touch('a-go-today');
  on('ready');
  expect(f.onDone).not.toHaveBeenCalled();
  clock += 200;
  await touch('a-go-today');
  expect(f.onDone).toHaveBeenCalledTimes(1);
});

test('VoiceOver can press a button as soon as its page opens', async () => {
  await open('name');
  await touch('a-continue');
  await fireEvent.press(screen.getByTestId('a-footer-secondary'));
  on('body');
});
