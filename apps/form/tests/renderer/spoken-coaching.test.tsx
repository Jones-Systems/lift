import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { Account } from '../../src/api/domain';
import { FormResources } from '../../src/api/resources';
import { createSourceTrainingResources } from '../../src/api/sourceTrainingResources';
import { FormTransport } from '../../src/api/transport';
import { StandardCoach } from '../../src/features/adaptive/StandardCoach';
import { AiSettingsRow } from '../../src/features/shared/AiPermissions';
import { FoundationProvider } from '../../src/features/shared/foundation';
import { TrainingSlot } from '../../src/features/training/TrainingSlot';
import type { StandardClientTurnResult, StandardVoiceHandle } from '../../src/voice-coaching/standard';
import { createStandardVoiceConsumer } from '../../src/voice-coaching/standard/controller';

jest.mock('expo-crypto', () => ({
  ...jest.requireActual<typeof import('expo-crypto')>('expo-crypto'),
  randomUUID: () => require('node:crypto').randomUUID(),
}));

const at = '2026-01-02T12:00:00.000Z';
const account: Account = {
  accountId: 'synthetic', appAccountToken: 'synthetic-token',
  onboarding: { revision: 1, status: 'completed', completedAt: at, step: 'review', answers: {}, preferences: {} },
  profile: { revision: 2, name: 'Sam', age: null, heightCm: null, weightKg: null, trainingBackground: null,
    goals: ['stronger'], injuryHistory: '' },
  preferences: { revision: 3, appMode: 'basic', mascot: 'none', animationStyle: 'short', loadUnit: 'kg', heightUnit: 'cm',
    coachVoice: 'calm', communication: 'concise', trainingDaysPerWeek: 3, sessionMinutes: 30,
    equipment: ['dumbbells'], remindersEnabled: false },
};
const reply = 'Keep your back flat and slow down.';
const review = { transcript: 'How was my row?', reply };
const speech = { kind: 'succeeded', value: { audio: new Uint8Array([1, 2, 3]), mediaType: 'audio/wav' } } as const;
const limitsOn = async () => ({ configured: true });

function json(value: unknown) {
  const text = JSON.stringify(value), response = new Response(text);
  // The training decoder checks plain-object prototypes in the renderer's realm.
  response.json = async () => JSON.parse(text);
  return response;
}

async function mount({ decision = true, canRecord = async () => true, interrupted, readUsage = limitsOn, turn, closing, play = async () => {}, adaptiveCoach = false, spoken = true }: {
  decision?: boolean | null; canRecord?: () => Promise<boolean>; interrupted?: (stop: (reason: 'interruption' | 'background' | 'account_changed') => void) => void;
  readUsage?: () => Promise<unknown>; turn?: () => StandardClientTurnResult | Promise<StandardClientTurnResult>;
  closing?: Promise<void>; play?: () => Promise<void>; adaptiveCoach?: boolean; spoken?: boolean;
} = {}) {
  const calls: string[] = [];
  const identity = { accountId: account.accountId, authSessionId: 'first', accountEpoch: 1 };
  const create = () => {
    let id = 0;
    const consumer = createStandardVoiceConsumer({
      scope: { account: identity, isCurrent: () => true }, newSessionId: () => `turn-${++id}`, onManual() {},
      host: { async startStandard() {
        return { fence: { ...identity, generation: id }, assertCurrent() {},
          async startCapture() { calls.push('capture'); },
          async finishCapture() { return new Blob([new Uint8Array([1])], { type: 'audio/wav' }); },
          async play() { calls.push('play'); await play(); },
          async stop() { calls.push('stop'); await closing; return { status: 'released', failedSteps: [] }; },
        } as unknown as StandardVoiceHandle;
      } },
      turn: { async run() {
        calls.push('turn');
        return turn ? turn() : { outcome: speech, accounting: 'delivered', review };
      } },
    });
    interrupted?.(reason => { void consumer.stop(reason); });
    return { props: { consumer }, dispose: () => consumer.dispose() };
  };
  const api = new FormTransport('https://form.renderer.invalid', {
    async load() { return null; }, async save() {}, async clear() {},
  }, async (url, init) => {
    const route = `${init?.method} ${new URL(String(url)).pathname}`;
    if (route.endsWith(' /v1/me/ai-permissions')) {
      if (init?.method === 'POST') {
        const write = JSON.parse(String(init.body));
        expect(write).toEqual({ accountId: account.accountId, feature: 'standard', version: 'v1', revision: 0, allowed: write.allowed });
        decision = write.allowed;
      }
      return json({ accountId: account.accountId, choices: [{ feature: 'standard', title: 'Spoken coaching',
        company: 'Synthetic Voice', purpose: 'answer out loud', data: 'your recording and training details',
        revision: 0, version: 'v1', available: true, decision }] });
    }
    if (route === 'GET /v1/history') return json({ items: [], nextBefore: null });
    if (route === 'GET /v1/workout-sessions/active') return json({ session: null });
    if (route === 'GET /v1/stats') return json({ completedSessions: 0, confirmedSets: 0, repetitions: 0,
      volumeKg: 0, byExercise: [], units: { load: 'kg', volume: 'kg-repetitions' }, includesActiveConfirmedSets: true });
    throw new Error(`Unexpected request ${route}`);
  });
  const auth = api.captureAuthContext(), resources = new FormResources(api);
  // Load the source port statically to keep FormResources' dynamic import out of Jest.
  resources.sourceTraining = async () => createSourceTrainingResources(api.request.bind(api), () => {
    if (!auth.isCurrent()) throw new Error('Expired synthetic session');
  });
  await render(<TrainingSlot account={account} resources={resources} appMode="basic" sessionGeneration="first"
    isCurrentSession={auth.isCurrent} adaptiveCoach={adaptiveCoach} plans={[]} storedPlans={[]} activePlan={null}
    exercises={[]} entitlements={null} openAccount={() => {}} openPlans={() => {}} openPlan={() => {}} openCues={() => {}}
    openSettings={() => {}} savedFirstPlanDestination={() => null} reload={async () => {}}
    {...(spoken ? { renderSpokenCoaching: (fallback: React.ReactNode) =>
      <StandardCoach permissions={{ api, accountId: account.accountId }} canRecord={canRecord} readUsage={readUsage} create={create} fallback={fallback} /> } : {})} />, {
    wrapper: ({ children }: React.PropsWithChildren) => <FoundationProvider reduceMotion>{children}</FoundationProvider>,
  });
  await fireEvent.press(screen.getByRole('tab', { name: 'Coach' }));
  return { calls };
}
const press = async (name: string) => fireEvent.press(await screen.findByRole('button', { name }));
async function askOnce() {
  await press('Ask a question');
  await press('Send question');
}
const refused = (extra: Partial<StandardClientTurnResult>): StandardClientTurnResult =>
  ({ outcome: { kind: 'not_dispatched', reason: 'synthetic' }, accounting: 'not_reserved', ...extra });
afterEach(async () => { await cleanup(); });

test('the Settings row reads and revokes the named permission', async () => {
  const saved = { title: 'Spoken coaching', feature: 'standard', purpose: 'reply', data: 'voice', company: 'Synthetic Voice',
    revision: 1, version: 'v1', decision: true, available: true };
  const request = async <T,>(path: string, method?: string, body?: unknown) => {
    expect(path).toBe('/v1/me/ai-permissions');
    if (method === 'POST') {
      expect(body).toEqual({ accountId: 'one', feature: 'standard', version: 'v1', revision: 1, allowed: false });
      saved.decision = false;
    }
    return { accountId: 'one', choices: [{ ...saved }] } as T;
  };
  await render(<FoundationProvider reduceMotion><AiSettingsRow source={{ api: { request }, accountId: 'one' }} /></FoundationProvider>);
  await fireEvent.press(screen.getByTestId('a-ai-sharing'));
  await press('Turn off spoken coaching');
  expect(await screen.findByText('Spoken coaching · Off')).toBeTruthy();
});

test('first use waits for a named choice and remembers Not now without recording', async () => {
  const { calls } = await mount({ decision: null });
  await press('Ask a question');
  expect(await screen.findByText(/your recording and training details to Synthetic Voice to answer out loud/)).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Yes' })).toBeTruthy();
  await press('Not now');
  await press('Back');
  await press('Ask a question');
  expect(await screen.findByText(/Spoken coaching is off/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Yes' })).toBeNull();
  expect(calls).toEqual([]);
});

test('first use starts the microphone only after confirmation', async () => {
  const { calls } = await mount({ decision: null });
  await press('Ask a question');
  await press('Yes');
  await screen.findByText('Send question');
  expect(calls).toEqual(['capture']);
});

test('spoken coaching stays hidden without a transport or a way to record, while limits are off and when the server cannot say', async () => {
  for (const options of [{ spoken: false }, { canRecord: async () => false }, { canRecord: async () => { throw new Error('native'); } }, { readUsage: async () => { throw new Error('404'); } },
    { readUsage: async () => ({ configured: false }) }, { readUsage: async () => null }]) {
    const { calls } = await mount(options);
    expect(await screen.findByText('Coach chat isn’t available yet.')).toBeTruthy();
    expect(screen.queryByText('Ask your coach')).toBeNull();
    expect(calls).toEqual([]);
    await cleanup();
  }
});

test('with limits on, a question is recorded, answered and played, and the reply stays readable after the audio stops', async () => {
  let finish = () => {};
  const { calls } = await mount({ play: () => new Promise(resolve => { finish = resolve; }) });
  await askOnce();
  await press('Stop audio');
  expect(await screen.findByText(reply)).toBeTruthy();
  expect(screen.queryByText(/count/)).toBeNull();
  expect(calls).toEqual(['capture', 'turn', 'play', 'stop']);
  finish();
});

test('a reached limit says when coaching resumes and that the request did not count', async () => {
  const { calls } = await mount({ turn: () => refused({ usage: 'limit_reached', usageResetsAtMs: Date.UTC(2026, 10, 15, 12) }) });
  await askOnce();
  expect(await screen.findByText(/You’ve reached your coaching limit\. You can ask your coach again on November 1\d at .*didn’t count/)).toBeTruthy();
  expect(calls).not.toContain('play');
});

test('a limit that reset in between offers the question again instead of another month of waiting', async () => {
  await mount({ turn: () => refused({ usage: 'limit_reached', usageAvailableNow: true }) });
  await askOnce();
  expect(await screen.findByText(/You can ask your coach again now/)).toBeTruthy();
  expect(await screen.findByRole('button', { name: 'Ask another question' })).toBeTruthy();
});

test('a limit that cannot be confirmed offers a short retry and does not mention a used-up month', async () => {
  await mount({ turn: () => refused({ usage: 'limit_reached' }) });
  await askOnce();
  expect(await screen.findByText(/couldn’t take that question\. This request didn’t count\. Try again in a few minutes/)).toBeTruthy();
  expect(screen.queryByText(/limit|month/)).toBeNull();
});

test('an earlier question that is still finishing is not shown as a used-up month', async () => {
  await mount({ turn: () => refused({ usage: 'limit_reached', usageHeld: true }) });
  await askOnce();
  expect(await screen.findByText(/Your last question is still finishing\. This request didn’t count\. Ask again in a few minutes/)).toBeTruthy();
  expect(screen.queryByText(/reached your coaching limit/)).toBeNull();
});

test('a delivered reply and its notice outlive an interruption or the background, but not an account change', async () => {
  for (const reason of ['interruption', 'background'] as const) {
    let stop = (_: typeof reason | 'account_changed') => {};
    await mount({ play: () => new Promise(() => {}), interrupted: next => { stop = next; } });
    await askOnce();
    await screen.findByText('Your coach is answering.');
    await act(async () => { stop(reason); });
    expect(await screen.findByText(/couldn’t play your coach’s reply\. A request your coach answered usually counts\. You can read the reply here/)).toBeTruthy();
    expect(screen.getByText(reply)).toBeTruthy();
    await act(async () => { stop('account_changed'); });
    expect(screen.queryByText(reply)).toBeNull();
    await cleanup();
  }
});

test('an account change hides the reply at once, while the microphone and audio are still closing', async () => {
  let stop = (_: 'interruption' | 'account_changed') => {}, release = () => {};
  await mount({ play: () => new Promise(() => {}), interrupted: next => { stop = next; }, closing: new Promise(resolve => { release = resolve; }) });
  await askOnce();
  await screen.findByText('Your coach is answering.');
  await act(async () => { stop('interruption'); });
  expect(screen.getByText(reply)).toBeTruthy();
  await act(async () => { stop('account_changed'); });
  expect(screen.queryByText(reply)).toBeNull();
  await act(async () => { release(); });
  expect(screen.queryByText(reply)).toBeNull();
});

test('a delivered reply that cannot be played shows its text without claiming that it counted', async () => {
  const cases = [{ play: async () => { throw new Error('synthetic playback failure'); } },
    { turn: (): StandardClientTurnResult => ({ outcome: { kind: 'rejected', reason: 'synthetic' }, accounting: 'delivered', review }) }];
  for (const options of cases) {
    await mount(options);
    await askOnce();
    expect(await screen.findByText(/couldn’t play your coach’s reply\. A request your coach answered usually counts\. You can read the reply here/)).toBeTruthy();
    expect(screen.getByText(reply)).toBeTruthy();
    await press('Ask another question');
    expect(await screen.findByRole('button', { name: 'Send question' })).toBeTruthy();
    expect(screen.queryByText(reply)).toBeNull();
    await cleanup();
  }
});

test('cancelling while the coach works says the outcome is not known yet', async () => {
  let finish = (_: StandardClientTurnResult) => {};
  await mount({ turn: () => new Promise(resolve => { finish = resolve; }) });
  await askOnce();
  await press('Cancel');
  expect(await screen.findByText(/You stopped this request\. We’re not sure yet whether this request counted/)).toBeTruthy();
  finish({ outcome: speech, accounting: 'delivered', review });
});

test('the panel sits under the session check-in when both are on', async () => {
  await mount({ adaptiveCoach: true });
  await waitFor(() => expect(screen.getByTestId('a-coach-spoken')).toBeTruthy());
  expect(screen.getAllByTestId('screen-coach')).toHaveLength(1);
  expect(screen.getByText('Session check-in')).toBeTruthy();
});
