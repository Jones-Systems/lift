import React from 'react';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react-native';
import type { Account, Onboarding } from '../../../src/api/domain';
import { FormResources } from '../../../src/api/resources';
import { FormTransport } from '../../../src/api/transport';
import { emptyBaseline, emptyResult, withEasierStart, withStep, withWarning } from '../../../src/features/baseline/model';
import { baselineKey, createBaselineStore } from '../../../src/features/baseline/store';
import type { SpeechPort } from '../../../src/features/contract';
import { OnboardingFlow } from '../../../src/features/onboarding/OnboardingFlow';
import { EMPTY_INJURY, serializeInjury } from '../../../src/features/onboarding/model';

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
afterEach(async () => { await cleanup(); jest.restoreAllMocks(); });

const press = async (id: string) => { await fireEvent.press(screen.getByTestId(id)); await act(async () => undefined); };
const shows = async (id: string) => { expect(await screen.findByTestId(id)).toBeTruthy(); };

/** Setup against a server that keeps what it is sent. */
async function mount(answers: Onboarding['answers'] = {}, step: Onboarding['step'] = 'injuries', rejectOnce = false,
  { revision = 1, accountId = 'synthetic-check' } = {}) {
  let draft: Onboarding = { revision, step, status: 'draft', completedAt: null, preferences: {},
    answers: { name: 'Sam', age: 30, goals: ['stronger'], trainingBackground: 'regular', injuryHistory: '', ...answers } };
  const account: Account = { accountId, appAccountToken: 'synthetic-token', onboarding: draft,
    profile: { revision: 1, name: 'Sam', age: null, heightCm: null, weightKg: null, trainingBackground: null, injuryHistory: '', goals: [] },
    preferences: { revision: 1, appMode: 'basic', mascot: 'none', animationStyle: 'short', loadUnit: 'kg', heightUnit: 'cm', coachVoice: 'direct', communication: 'concise',
      trainingDaysPerWeek: 3, sessionMinutes: 35, equipment: [], remindersEnabled: false } };
  const patches: Patch[] = [];
  const api = new FormTransport('https://form.renderer.invalid', { async load() { return null; }, async save() {}, async clear() {} }, async (url, init) => {
    expect(new URL(String(url)).pathname).toBe('/v1/me/onboarding');
    const patch = JSON.parse(String(init?.body)) as Patch; patches.push(patch);
    if (rejectOnce) {
      rejectOnce = false;
      return new Response(JSON.stringify({ error: { code: 'invalid_request', message: 'Synthetic refusal' } }), { status: 422 });
    }
    draft = { ...draft, step: patch.step, revision: draft.revision + 1, answers: { ...draft.answers, ...patch.answers }, preferences: { ...draft.preferences, ...patch.preferences } };
    return new Response(JSON.stringify(draft));
  });
  await render(<OnboardingFlow resources={new FormResources(api)} account={account} speech={speech} onAccount={() => {}} onUnauthenticated={() => {}} onDone={() => {}} />);
  await act(async () => undefined);
  return { patches, draft: () => draft };
}
const hard = (id = 'push-up' as const) => withStep(emptyBaseline(), id, { ...emptyResult('wall'), amount: 4, source: 'typed', effort: 'hard' });

test('a failed or dropped marker write blocks the task, with retry and an optional way out', async () => {
  await mount(); await press('a-continue');
  const refused = jest.spyOn(mockItems, 'set').mockImplementationOnce(() => { throw new Error('Unavailable'); })
    .mockImplementationOnce(() => mockItems);
  await press('a-continue');
  await shows('a-baseline-notice');
  expect(screen.queryByTestId('a-begin')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
  await shows('a-baseline-notice');
  expect(screen.queryByTestId('a-unwell')).toBeNull();
  expect(refused).toHaveBeenCalledTimes(2);
  await press('a-skip'); await shows('screen-onboarding-plan');
  expect(mockItems.size).toBe(0);
  await press('a-back'); await press('a-continue'); await shows('a-begin');
  expect(await store.load('synthetic-check')).toMatchObject({ pending: true, notes: null });
  await press('a-back'); await press('a-skip'); await shows('screen-onboarding-plan');
  expect(await store.load('synthetic-check')).toBeNull();
});

test('editing older notes also needs a marker and the old notes cannot clear a failed pain write', async () => {
  await store.save('synthetic-check', hard());
  await mount(); await press('a-continue');
  jest.spyOn(mockItems, 'set').mockImplementationOnce(() => { throw new Error('Unavailable'); });
  await press('a-note-push-up'); await shows('a-baseline-notice');
  expect(screen.queryByTestId('a-pain-new')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Try again' })); await shows('a-pain-new');
  const denied = jest.spyOn(mockItems, 'set').mockImplementation(() => { throw new Error('Unavailable'); });
  await press('a-pain-new'); await press('a-back'); await shows('a-baseline-unsaved');
  denied.mockRestore();
  await cleanup(); await mount({}, 'preferences'); await shows('a-ended');
  expect(screen.queryByTestId('a-easier')).toBeNull();
  await press('a-note-push-up'); expect(screen.queryByTestId('a-again')).toBeNull();
  await press('a-continue'); await press('a-continue'); await shows('screen-onboarding-injury');
  expect((await store.load('synthetic-check'))?.pending).toBe(true);
});

test('a failed finish offers Back without losing the pending check', async () => {
  await mount(); await press('a-continue'); await press('a-continue');
  await press('a-back');
  jest.spyOn(mockItems, 'delete').mockImplementation(() => false);
  await press('a-skip'); await shows('a-baseline-notice');
  expect(screen.queryByTestId('a-build')).toBeNull();
  await press('a-back'); await shows('screen-onboarding-coach'); await press('a-continue');
  await shows('a-ended'); await press('a-skip'); await shows('screen-onboarding-injury');
});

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

test('Build reopens unreadable notes without recording a symptom or sending a plan request', async () => {
  const key = await baselineKey('synthetic-check');
  const text = JSON.stringify({ ...emptyBaseline(), warnings: {} });
  mockItems.set(key, text);
  const { patches } = await mount({}, 'preferences');
  await press('a-build'); await shows('a-baseline-unreadable');
  expect(screen.queryByTestId('a-stopped')).toBeNull();
  expect(mockItems.get(key)).toBe(text);
  expect(patches).toEqual([]);
});

test('a lost variation drops the count but keeps pain through review, editing and the plan gate', async () => {
  const key = await baselineKey('synthetic-check');
  await store.save('synthetic-check', withStep(emptyBaseline(), 'push-up',
    { ...emptyResult('wall'), pain: 'new', painAreas: ['shoulder'], amount: 4, source: 'counted' }));
  const text = mockItems.get(key)!;
  mockItems.set(key, text.replace('"way":"wall"', '"way":"unknown"'));
  await mount({}, 'preferences');
  await shows('a-pain-stop');
  expect(screen.getByText('No number saved')).toBeTruthy();
  expect(screen.getByText('Pain: new or worse pain (shoulder)')).toBeTruthy();
  await press('a-note-push-up');
  expect(screen.getByTestId('a-amount-value').props.accessibilityState.disabled).toBe(true);
  expect(screen.queryByTestId('a-again')).toBeNull();
  await press('a-pain-at-knee'); await press('a-continue');
  expect((await store.load('synthetic-check'))?.notes?.steps['push-up']).toMatchObject({
    way: null, amount: null, source: null, pain: 'new', painAreas: ['shoulder', 'knee'],
  });
  await press('a-continue'); await shows('screen-onboarding-injury');
  expect(screen.getByTestId('a-area-knee').props.accessibilityState.checked).toBe(true);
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

test('opening or failing to save a follow-up never treats the old injury note as the new answer', async () => {
  const answers = { injuryHistory: serializeInjury({ areas: [], note: 'Earlier note', worsening: 'no', skipped: false }) };
  await store.save('synthetic-check', withWarning(emptyBaseline(), 'worsening'));
  const first = await mount(answers, 'preferences', true);
  await shows('screen-baseline-review'); await press('a-continue'); await shows('screen-onboarding-injury');
  expect(first.patches).toEqual([]);
  await press('a-continue'); await shows('a-onboarding-notice');
  await cleanup(); await mount(answers, 'preferences');
  expect(screen.queryByTestId('a-build')).toBeNull();
  await shows('screen-baseline-review'); await press('a-continue');
  expect(screen.getByTestId('a-injury-note-input').props.value).toBe('Earlier note');
  expect(screen.getByTestId('a-area-other').props.accessibilityState?.checked ?? screen.getByTestId('a-area-other').props['aria-checked']).toBe(true);
});

test('a fresh no-injury choice is cancelled by edits and only a successful save releases the recheck', async () => {
  await store.begin('synthetic-check');
  const { patches } = await mount({ injuryHistory: serializeInjury(EMPTY_INJURY) }, 'preferences', true);
  await press('a-continue'); await shows('screen-onboarding-injury');
  await press('a-injury-none'); await press('a-area-knee'); await press('a-area-knee');
  expect(screen.getByTestId('a-injury-none')).not.toBeChecked();
  await press('a-continue'); expect(patches).toEqual([]);
  await press('a-injury-none'); await press('a-continue'); await shows('a-onboarding-notice');
  expect((await store.load('synthetic-check'))?.pending).toBe(true);
  await press('a-continue'); await shows('screen-onboarding-coach');
  expect(await store.load('synthetic-check')).toEqual({ notes: null, pending: false, ended: true });
});

test('Back, a refused final answer, another account and an unrelated draft cannot complete a saved review', async () => {
  const id = 'synthetic-check';
  await store.begin(id);
  await store.save(id, withWarning(emptyBaseline(), 'worsening'));
  const start = await mount({}, 'preferences');
  await press('a-continue'); await press('a-continue'); await shows('screen-onboarding-injury-check');
  const { answers, revision } = start.draft();
  const pending = { pending: true, reviewRevision: revision, notes: { injuryReviewed: false } };
  await press('a-back'); await shows('screen-onboarding-injury');
  expect(await store.load(id)).toMatchObject(pending);
  await cleanup();
  await mount(answers, 'injuries', true, { revision });
  await press('a-check-no'); await press('a-continue'); await shows('a-onboarding-notice');
  expect(await store.load(id)).toMatchObject(pending);
  await cleanup();
  await store.begin('other-account');
  await mount(answers, 'injuries', false, { revision, accountId: 'other-account' });
  await press('a-check-no'); await press('a-continue'); await shows('screen-onboarding-coach');
  expect((await store.load('other-account'))?.pending).toBe(true);
  expect(await store.load(id)).toMatchObject(pending);
  await cleanup();
  await mount(answers, 'injuries', false, { revision: revision + 1 });
  await press('a-check-no'); await press('a-continue'); await shows('screen-onboarding-coach');
  expect(await store.load(id)).toMatchObject(pending);
  await press('a-continue'); await shows('a-stopped'); await press('a-continue');
  await shows('screen-onboarding-injury');
});

test('editing a resumed review replaces the intermediate revision and still waits for the final answer', async () => {
  const id = 'synthetic-check';
  await store.begin(id);
  await store.save(id, withWarning(emptyBaseline(), 'worsening'));
  const start = await mount({}, 'preferences');
  await press('a-continue'); await press('a-continue'); await shows('screen-onboarding-injury-check');
  const { answers, revision } = start.draft();
  await cleanup(); await mount(answers, 'injuries', false, { revision });
  await press('a-back'); await press('a-area-knee'); await press('a-continue');
  expect(await store.load(id)).toMatchObject({ pending: true, reviewRevision: revision + 1 });
  await press('a-check-unsure'); await press('a-continue'); await shows('screen-onboarding-injury-pause');
  expect(await store.load(id)).toMatchObject({ pending: false, ended: true, notes: { injuryReviewed: true } });
});

test('a refused easier start still needs its own confirmed save, even after reopening', async () => {
  await store.save('synthetic-check', hard());
  const first = await mount();
  await press('a-continue'); await shows('screen-baseline-review');
  await fireEvent(within(screen.getByTestId('a-easier')).getByRole('switch'), 'valueChange', true);
  await cleanup();
  const retry = await mount(first.draft().answers, 'preferences', true);
  expect(screen.queryByTestId('a-build')).toBeNull();
  await shows('screen-baseline-review'); await press('a-continue'); await shows('a-onboarding-notice');
  expect(retry.draft().answers.trainingBackground).toBe('regular');
  await press('a-continue'); await shows('screen-onboarding-plan');
  expect(retry.patches.map(patch => patch.answers)).toEqual([{ trainingBackground: 'returning' }, { trainingBackground: 'returning' }]);
  expect(retry.draft().answers.trainingBackground).toBe('returning');
});

test('an interrupted switch back to regular also needs confirmation', async () => {
  await store.save('synthetic-check', withEasierStart(withEasierStart(hard(), true), false));
  const { draft } = await mount({ trainingBackground: 'returning' }, 'review');
  expect(screen.queryByTestId('a-build')).toBeNull();
  await shows('screen-baseline-review'); await press('a-continue'); await shows('screen-onboarding-plan');
  expect(draft().answers.trainingBackground).toBe('regular');
});

test('a missing answer reopens the injury question, and only an explicit skip saves the empty string', async () => {
  const { patches } = await mount({ injuryHistory: undefined }, 'review');
  expect(!!screen.queryByTestId('screen-onboarding-injury')).toBe(true);
  expect(screen.queryByTestId('a-build')).toBeNull();
  expect(patches).toEqual([]);
  await press('a-skip'); await shows('screen-onboarding-coach');
  expect(patches[0]!.answers).toEqual({ injuryHistory: '' });
  await cleanup(); await mount({ injuryHistory: '' }, 'review'); await shows('screen-onboarding-plan');
});

test.each(['preferences', 'review'] as const)('reopening at %s with a saved area and no follow-up asks before Build', async step => {
  const injuryHistory = serializeInjury({ areas: ['knee'], note: '', worsening: null, skipped: false });
  const { patches } = await mount({ injuryHistory }, step);
  expect(!!screen.queryByTestId('screen-onboarding-injury-check')).toBe(true);
  expect(!!screen.queryByTestId('a-build')).toBe(false);
  await press('a-continue'); expect(patches).toEqual([]);
  await press('a-check-yes'); await press('a-continue'); await shows('screen-onboarding-injury-pause');
  expect(JSON.parse(patches[0]!.answers!.injuryHistory!)).toMatchObject({ areas: ['knee'], worsening: 'yes' });
});

test('a stop before plan still needs an answer when an older version only opened the injury question', async () => {
  const key = await baselineKey('synthetic-check');
  const previous = { ...withWarning(emptyBaseline(), 'worsening'), injuryAsked: true };
  mockItems.set(key, JSON.stringify(previous));
  const { patches } = await mount({ injuryHistory: serializeInjury({ areas: ['knee'], note: '', worsening: 'no', skipped: false }) }, 'review');
  expect(!!screen.queryByTestId('a-stopped')).toBe(true);
  expect(!!screen.queryByTestId('a-build')).toBe(false);
  await press('a-continue'); await shows('screen-onboarding-injury');
  expect(patches).toEqual([]);
  await press('a-skip'); await shows('screen-onboarding-coach');
  expect(patches[0]!.answers).toEqual({ injuryHistory: '' });
  await cleanup(); await mount({ injuryHistory: '' }, 'review'); await shows('screen-onboarding-plan');
});
