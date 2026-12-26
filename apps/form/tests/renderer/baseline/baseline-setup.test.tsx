import React from 'react';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react-native';
import type { Account, Onboarding } from '../../../src/api/domain';
import { FormResources } from '../../../src/api/resources';
import { FormTransport } from '../../../src/api/transport';
import { emptyBaseline, emptyResult, withStep, withWarning } from '../../../src/features/baseline/model';
import { createBaselineStore } from '../../../src/features/baseline/store';
import type { SpeechPort } from '../../../src/features/contract';
import { OnboardingFlow } from '../../../src/features/onboarding/OnboardingFlow';
import { serializeInjury } from '../../../src/features/onboarding/model';

const mockItems = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 1, getItemAsync: async (key: string) => mockItems.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => { mockItems.set(key, value); }, deleteItemAsync: async (key: string) => { mockItems.delete(key); },
}));
jest.mock('expo-crypto', () => ({
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  digestStringAsync: async (_: string, text: string) => (jest.requireActual('node:crypto') as typeof import('node:crypto')).createHash('sha256').update(text).digest('hex'),
}));
const speech = { availability: async () => ({ available: false, reason: 'unavailable' }), subscribe: () => ({ remove() {} }), cancel: async () => {}, stop: async () => {}, dispose: async () => {} } as unknown as SpeechPort;
type Patch = Pick<Onboarding, 'step'> & Partial<Pick<Onboarding, 'answers' | 'preferences'>> & { expectedRevision: number };
const store = createBaselineStore();
beforeEach(() => { mockItems.clear(); });
afterEach(cleanup);

const press = async (id: string) => { await fireEvent.press(screen.getByTestId(id)); await act(async () => undefined); };
const shows = async (id: string) => { expect(await screen.findByTestId(id)).toBeTruthy(); };

/** Setup against a server that keeps what it is sent. */
async function mount(answers: Onboarding['answers'] = {}, step: Onboarding['step'] = 'injuries') {
  let draft: Onboarding = { revision: 1, step, status: 'draft', completedAt: null, preferences: {},
    answers: { name: 'Sam', age: 30, goals: ['stronger'], trainingBackground: 'regular', injuryHistory: '', ...answers } };
  const account: Account = { accountId: 'synthetic-check', appAccountToken: 'synthetic-token', onboarding: draft,
    profile: { revision: 1, name: 'Sam', age: null, heightCm: null, weightKg: null, trainingBackground: null, injuryHistory: '', goals: [] },
    preferences: { revision: 1, appMode: 'basic', mascot: 'none', animationStyle: 'short', loadUnit: 'kg', heightUnit: 'cm', coachVoice: 'direct', communication: 'concise',
      trainingDaysPerWeek: 3, sessionMinutes: 35, equipment: [], remindersEnabled: false } };
  const patches: Patch[] = [];
  const api = new FormTransport('https://form.renderer.invalid', { async load() { return null; }, async save() {}, async clear() {} }, async (url, init) => {
    expect(new URL(String(url)).pathname).toBe('/v1/me/onboarding');
    const patch = JSON.parse(String(init?.body)) as Patch; patches.push(patch);
    draft = { ...draft, step: patch.step, revision: draft.revision + 1, answers: { ...draft.answers, ...patch.answers }, preferences: { ...draft.preferences, ...patch.preferences } };
    return new Response(JSON.stringify(draft));
  });
  await render(<OnboardingFlow resources={new FormResources(api)} account={account} speech={speech} onAccount={() => {}} onUnauthenticated={() => {}} onDone={() => {}} />);
  await act(async () => undefined);
  return { patches, draft: () => draft };
}
const hard = (id = 'push-up' as const) => withStep(emptyBaseline(), id, { ...emptyResult('wall'), amount: 4, source: 'typed', effort: 'hard' });

test('the check comes after the injury and coach questions, can be skipped, and Back reaches it', async () => {
  const { patches } = await mount(); await shows('screen-onboarding-coach'); await press('a-continue');
  await shows('screen-baseline-start'); const sent = patches.length; await press('a-skip');
  await shows('screen-onboarding-plan'); expect(patches).toHaveLength(sent); expect(mockItems.size).toBe(0);
  await press('a-back'); await shows('screen-baseline-start'); await press('a-back'); await shows('screen-onboarding-coach');
});

test('someone told to get checked first is not asked to exercise', async () => {
  await mount({ injuryHistory: serializeInjury({ areas: ['knee'], worsening: 'yes', note: '', skipped: false }) });
  await shows('screen-onboarding-injury-pause'); await press('a-continue'); await shows('screen-onboarding-coach'); await press('a-continue');
  await shows('screen-onboarding-plan'); await press('a-back'); await shows('screen-onboarding-coach');
});

test('an easier start is saved only when chosen, goes back when switched off, and no notes are sent', async () => {
  await store.save('synthetic-check', hard()); const { patches, draft } = await mount(); await press('a-continue'); await shows('screen-baseline-review');
  await press('a-continue'); await shows('screen-onboarding-plan'); expect(draft().answers.trainingBackground).toBe('regular');
  const flip = async (on: boolean) => { await press('a-back'); await shows('screen-baseline-review');
    await fireEvent(within(screen.getByTestId('a-easier')).getByRole('switch'), 'valueChange', on); await press('a-continue'); await shows('screen-onboarding-plan'); };
  await flip(true); expect(patches.at(-1)).toMatchObject({ step: 'preferences', answers: { trainingBackground: 'returning' } });
  expect(Object.keys(patches.at(-1)!.answers!)).toEqual(['trainingBackground']);
  await flip(false); expect(draft().answers.trainingBackground).toBe('regular');
  expect(JSON.stringify(patches)).not.toMatch(/push-up|effort|sensation|trainingContext/);
});

test('pain from the check is asked about before a plan, through the existing pause', async () => {
  await store.save('synthetic-check', withStep(emptyBaseline(), 'push-up', { ...emptyResult('wall'), pain: 'new', painAreas: ['shoulder'] }));
  const { patches } = await mount(); await press('a-continue'); await shows('screen-baseline-review'); const sent = patches.length; await press('a-continue');
  await shows('screen-onboarding-injury'); expect(patches).toHaveLength(sent);
  expect(screen.getByTestId('a-area-shoulder').props.accessibilityState?.checked ?? screen.getByTestId('a-area-shoulder').props['aria-checked']).toBe(true);
  await press('a-continue'); await shows('screen-onboarding-injury-check'); await press('a-check-yes'); await press('a-continue');
  await shows('screen-onboarding-injury-pause'); await press('a-continue'); await press('a-continue'); await shows('screen-onboarding-plan');
  expect(JSON.parse(patches.findLast((patch) => patch.step === 'injuries')!.answers!.injuryHistory!)).toMatchObject({ areas: ['shoulder'], worsening: 'yes' });
});

test('reopening the app after a warning sign does not go straight to a plan', async () => {
  await store.save('synthetic-check', withWarning(emptyBaseline(), 'chest_pain_or_pressure'));
  await mount({}, 'preferences'); await shows('screen-baseline-review'); expect(screen.getByTestId('a-stopped')).toBeTruthy();
  await press('a-continue'); await shows('screen-onboarding-injury');
  await cleanup(); await store.save('someone-else', withWarning(emptyBaseline(), 'worsening')); await store.clear('synthetic-check');
  await mount({}, 'preferences'); await shows('screen-onboarding-plan');
});
