import React from 'react';
import { afterEach, expect, jest, test } from '@jest/globals';
import { AccessibilityInfo } from 'react-native';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import type { Account, Onboarding } from '../../src/api/domain';
import { FormResources } from '../../src/api/resources';
import { FormTransport } from '../../src/api/transport';
import type { SpeechPort } from '../../src/features/contract';
import { OnboardingFlow } from '../../src/features/onboarding/OnboardingFlow';

const pendingCleanup: (() => void)[] = [];
const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status });
function unexpectedSpeech(): never { throw new Error('Injury save must not invoke speech'); }
const speech: SpeechPort = {
  availability: async () => unexpectedSpeech(), requestPermissions: async () => unexpectedSpeech(),
  start: async () => unexpectedSpeech(), stop: async () => {}, cancel: async () => {},
  subscribe: unexpectedSpeech, acceptReview: unexpectedSpeech, dispose: async () => {},
};
type Patch = Pick<Onboarding, 'step'> & Partial<Pick<Onboarding, 'answers' | 'preferences'>> & { expectedRevision: number };

async function mountInjury() { return mountOnboarding('injuries', 'injury'); }

async function mountOnboarding(step: Onboarding['step'], expected: string, answers: Onboarding['answers'] = {},
  preferences: Onboarding['preferences'] = {}, notifications?: React.ComponentProps<typeof OnboardingFlow>['notifications']) {
  const account: Account = {
    accountId: 'synthetic-onboarding', appAccountToken: 'synthetic-token',
    onboarding: { revision: 4, step, answers, preferences, status: 'draft', completedAt: null },
    profile: { revision: 1, name: 'Synthetic', age: null, heightCm: null, weightKg: null,
      trainingBackground: 'returning', injuryHistory: '', goals: ['stronger'] },
    preferences: { revision: 1, appMode: 'basic', mascot: 'none', animationStyle: 'short', loadUnit: 'kg', heightUnit: 'cm',
      coachVoice: 'direct', communication: 'concise', trainingDaysPerWeek: 3, sessionMinutes: 35,
      equipment: ['dumbbells'], remindersEnabled: false },
  };
  const requests: { body: Patch; resolve: (response: Response) => void }[] = [];
  const api = new FormTransport('https://form.renderer.invalid', {
    async load() { return null; }, async save() { throw new Error('Unexpected session save'); }, async clear() {},
  }, async (url, init) => {
    if (new URL(String(url)).pathname === '/v1/me') return json(account);
    expect(new URL(String(url)).pathname).toBe('/v1/me/onboarding');
    expect(init?.method).toBe('PATCH');
    const body: Patch = JSON.parse(String(init?.body));
    return new Promise<Response>(resolve => {
      requests.push({ body, resolve });
      pendingCleanup.push(() => resolve(json({ error: { code: 'unavailable', message: 'Test cleanup' } }, 503)));
    });
  });
  let current = true;
  const onOpenSystemSettings = jest.fn();
  const onAccount = jest.fn(), onUnauthenticated = jest.fn(), onDone = jest.fn();
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
  await render(<OnboardingFlow resources={new FormResources(api)} account={account} speech={speech}
    notifications={notifications} onOpenSystemSettings={onOpenSystemSettings}
    isCurrentSession={() => current} onAccount={onAccount} onUnauthenticated={onUnauthenticated} onDone={onDone} />);
  expect(screen.getByTestId(`screen-onboarding-${expected}`)).toBeTruthy();
  return {
    requests, onAccount, onUnauthenticated, onDone, onOpenSystemSettings,
    async reject(status: number, code: string) {
      await act(async () => { requests.at(-1)!.resolve(json({ error: { code, message: 'Synthetic rejection' } }, status)); });
    },
    advanceServerRevision() { account.onboarding = { ...account.onboarding, revision: 9 }; },
    /** The server saves the last answer and only its reply is lost. `later` is what another device changed since. */
    async loseReply(later: Partial<Onboarding> = {}) {
      const { step, answers, preferences } = requests.at(-1)!.body, saved = account.onboarding;
      account.onboarding = { ...saved, revision: 5, step, answers: { ...saved.answers, ...answers }, preferences: { ...saved.preferences, ...preferences }, ...later };
      await act(async () => { requests.at(-1)!.resolve(json({ error: { code: 'unavailable', message: 'Synthetic loss' } }, 503)); });
    },
    expire() { current = false; },
    async acknowledge(index = 0) {
      const { body, resolve } = requests[index];
      await act(async () => { resolve(json({ ...account.onboarding, step: body.step,
        answers: { ...account.onboarding.answers, ...body.answers },
        preferences: { ...account.onboarding.preferences, ...body.preferences }, revision: body.expectedRevision + 1 })); });
    },
  };
}

afterEach(async () => {
  await cleanup();
  await act(async () => { pendingCleanup.splice(0).forEach(finish => finish()); });
});

async function submitKnee() {
  await fireEvent.press(screen.getByTestId('a-area-knee'));
  expect(screen.getByTestId('a-area-knee').props.accessibilityState).toMatchObject({ checked: true });
  await fireEvent.press(screen.getByTestId('a-continue'));
  expect(screen.getByTestId('screen-onboarding-injury')).toBeTruthy();
}

test('injury Continue advances after the submitted Knee state commits and its save succeeds', async () => {
  const f = await mountInjury();
  await submitKnee();
  expect(f.requests.map(request => request.body)).toEqual([{ step: 'injuries', expectedRevision: 4,
    answers: { injuryHistory: JSON.stringify({ format: 'form.injury.v1', areas: ['knee'], worsening: null, note: '' }) } }]);
  await f.acknowledge();
  expect(screen.getByTestId('screen-onboarding-injury-check')).toBeTruthy();
});

test('an injury edit during save stays visible and requires resubmission at the acknowledged revision', async () => {
  const f = await mountInjury();
  await submitKnee();
  await fireEvent.changeText(screen.getByTestId('a-injury-note-input'), 'A later local detail');
  await f.acknowledge();
  expect(screen.getByTestId('screen-onboarding-injury')).toBeTruthy();
  expect(screen.getByTestId('a-injury-note-input').props.value).toBe('A later local detail');
  expect(f.requests).toHaveLength(1);
  await fireEvent.press(screen.getByTestId('a-continue'));
  expect(f.requests[1].body).toEqual({ step: 'injuries', expectedRevision: 5,
    answers: { injuryHistory: JSON.stringify({ format: 'form.injury.v1', areas: ['knee'], worsening: null, note: 'A later local detail' }) } });
  await f.acknowledge(1);
  expect(screen.getByTestId('screen-onboarding-injury-check')).toBeTruthy();
});

test('an empty injury answer advances directly to coach after saving', async () => {
  const f = await mountInjury();
  await fireEvent.press(screen.getByTestId('a-continue'));
  expect(f.requests[0].body).toEqual({ step: 'injuries', expectedRevision: 4,
    answers: { injuryHistory: JSON.stringify({ format: 'form.injury.v1', areas: [], worsening: null, note: '' }) } });
  await f.acknowledge();
  expect(screen.getByTestId('screen-onboarding-coach')).toBeTruthy();
});

test.each(['no', 'yes', 'unsure'] as const)('clearing the only note after Back drops only a leftover no (%s)', async worsening => {
  const f = await mountInjury();
  await fireEvent.changeText(screen.getByTestId('a-injury-note-input'), 'Sample note');
  await fireEvent.press(screen.getByTestId('a-continue'));
  await f.acknowledge();
  await fireEvent.press(screen.getByTestId(`a-check-${worsening}`));
  await fireEvent.press(screen.getByTestId('a-back'));
  await fireEvent.changeText(screen.getByTestId('a-injury-note-input'), '');
  await fireEvent.press(screen.getByTestId('a-continue'));
  expect(f.requests[1].body.answers?.injuryHistory).toBe(history([], worsening === 'no' ? null : worsening));
  await f.acknowledge(1);
  expect(screen.getByTestId('screen-onboarding-coach')).toBeTruthy();
});

test.each(['no', 'yes', 'unsure'] as const)('injury acknowledgement %s saves before following its existing route', async worsening => {
  const f = await mountInjury();
  await submitKnee();
  await f.acknowledge();
  await fireEvent.press(screen.getByTestId(`a-check-${worsening}`));
  await fireEvent.press(screen.getByTestId('a-continue'));
  expect(screen.getByTestId('screen-onboarding-injury-check')).toBeTruthy();
  expect(f.requests[1].body).toEqual({ step: 'injuries', expectedRevision: 5,
    answers: { injuryHistory: JSON.stringify({ format: 'form.injury.v1', areas: ['knee'], worsening, note: '' }) } });
  await f.acknowledge(1);
  expect(screen.getByTestId(`screen-onboarding-${worsening === 'no' ? 'coach' : 'injury-pause'}`)).toBeTruthy();
  // These answers are changed on Settings, so the pause page has to send people there.
  if (worsening !== 'no') expect(screen.getByText(/Update it in Settings/)).toBeTruthy();
});

test('an expired session cannot advance after an injury acknowledgement or dispatch another save', async () => {
  const f = await mountInjury();
  await submitKnee();
  f.expire();
  await f.acknowledge();
  expect(screen.getByTestId('screen-onboarding-injury')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('a-continue'));
  expect(f.requests).toHaveLength(1);
  expect(f.onAccount).not.toHaveBeenCalled();
  expect(f.onUnauthenticated).not.toHaveBeenCalled();
  expect(f.onDone).not.toHaveBeenCalled();
});

test.each([undefined, 44])(
  '"I’d rather not say" saves a blank age and moves on when the age was %s', async (age) => {
    const f = await mountOnboarding('measurements', age === undefined ? 'age' : 'body', { age });
    if (age !== undefined) await fireEvent.press(screen.getByTestId('a-back'));
    await fireEvent.press(screen.getByTestId('a-footer-secondary'));
    // An impatient second tap neither sends a second save nor strands the person on this question.
    await fireEvent.press(screen.getByTestId('a-footer-secondary'));
    expect(f.requests.map(request => request.body)).toEqual([{ step: 'measurements', expectedRevision: 4, answers: { age: null } }]);
    await f.acknowledge();
    expect(screen.getByTestId('screen-onboarding-body')).toBeTruthy();
  });

const history = (areas: string[], worsening: string | null) => JSON.stringify({ format: 'form.injury.v1', areas, worsening, note: '' });
test.each<[string, Onboarding['step'], Onboarding['answers'], Onboarding['preferences']]>([
  ['name', 'welcome', {}, {}],
  ['age', 'name', { name: 'Sam' }, {}],
  ['body', 'measurements', { name: 'Sam', age: 44 }, {}],
  ['body', 'measurements', { name: 'Sam', age: null }, {}],
  ['goals', 'measurements', { age: 44 }, { heightUnit: 'cm' }],
  ['experience', 'goals', { goals: ['stronger'] }, {}],
  ['injury', 'background', { trainingBackground: 'new' }, {}],
  ['coach', 'injuries', { injuryHistory: '' }, {}],
  ['coach', 'injuries', { injuryHistory: history([], null) }, {}],
  ['injury-check', 'injuries', { injuryHistory: history(['knee'], null) }, {}],
  ['injury-pause', 'injuries', { injuryHistory: history(['knee'], 'yes') }, {}],
  ['coach', 'injuries', { injuryHistory: history(['knee'], 'no') }, {}],
  ['plan', 'preferences', { injuryHistory: '' }, { coachVoice: 'calm' }],
])('reopening setup shows the first question without an answer: %s', async (expected, step, answers, preferences) => {
  await mountOnboarding(step, expected, answers, preferences);
});

test('Back still reaches earlier answers after setup is reopened', async () => {
  await mountOnboarding('goals', 'experience', { name: 'Sam', age: 44, goals: ['stronger'] }, { heightUnit: 'cm' });
  for (const earlier of ['outcome-plans', 'goals', 'outcome-pain', 'body', 'age', 'name']) {
    await fireEvent.press(screen.getByTestId('a-back'));
    expect(screen.getByTestId(`screen-onboarding-${earlier}`)).toBeTruthy();
  }
  expect(screen.getByLabelText('Your name').props.value).toBe('Sam');
});

test('Skip on height and weight is remembered', async () => {
  const f = await mountOnboarding('measurements', 'body', { name: 'Sam', age: 44 });
  await fireEvent.press(screen.getByTestId('a-skip'));
  expect(f.requests.map(request => request.body)).toEqual([
    { step: 'measurements', expectedRevision: 4, preferences: { heightUnit: 'cm', loadUnit: 'kg' } }]);
  await f.acknowledge();
  expect(screen.getByTestId('screen-onboarding-outcome-pain')).toBeTruthy();
});

test('Skip on the injury question saves an empty answer and moves on to coach', async () => {
  const f = await mountInjury();
  await fireEvent.press(screen.getByTestId('a-area-knee'));
  await fireEvent.press(screen.getByTestId('a-skip'));
  await fireEvent.press(screen.getByTestId('a-skip'));
  expect(f.requests.map(request => request.body)).toEqual([{ step: 'injuries', expectedRevision: 4, answers: { injuryHistory: '' } }]);
  await f.acknowledge();
  expect(screen.getByTestId('screen-onboarding-coach')).toBeTruthy();
});

test('repeated Continue while the injury save is pending sends one request and never completes onboarding', async () => {
  const f = await mountInjury();
  await submitKnee();
  await fireEvent.press(screen.getByTestId('a-continue'));
  await fireEvent.press(screen.getByTestId('a-continue'));
  expect(f.requests).toHaveLength(1);
  expect(screen.getByTestId('screen-onboarding-injury')).toBeTruthy();
  expect(f.onDone).not.toHaveBeenCalled();
  await f.acknowledge();
  expect(screen.getByTestId('screen-onboarding-injury-check')).toBeTruthy();
  expect(f.onDone).not.toHaveBeenCalled();
});

test('an answer that was saved although its reply was lost moves on, without blaming another device', async () => {
  const f = await mountInjury();
  await submitKnee();
  await f.loseReply();
  await fireEvent.press(screen.getByText('Try again'));
  await f.reject(409, 'stale_revision');
  expect(screen.getByTestId('screen-onboarding-injury-check')).toBeTruthy();
  expect(screen.queryByText(/another device/)).toBeNull();
  // The next answer builds on the version that was saved.
  await fireEvent.press(screen.getByTestId('a-check-no'));
  await fireEvent.press(screen.getByTestId('a-continue'));
  expect(f.requests[2].body.expectedRevision).toBe(5);
});

test.each<[string, Partial<Onboarding>]>([
  ['holds another answer', { answers: { injuryHistory: '' } }],
  ['has changed again', { revision: 6 }],
  ['is at another step', { step: 'review' }],
])('after a lost reply the person checks their answer when the server %s', async (_, later) => {
  const f = await mountInjury();
  await submitKnee();
  await f.loseReply(later);
  await fireEvent.press(screen.getByText('Try again'));
  await f.reject(409, 'stale_revision');
  expect(screen.getByTestId('screen-onboarding-injury')).toBeTruthy();
  expect(screen.getByText(/another device/)).toBeTruthy();
});

test('an answer whose reply was lost can be confirmed after it turns out to have been saved', async () => {
  const f = await mountInjury();
  await submitKnee();
  // The server saved the answer; only its reply was lost.
  f.advanceServerRevision();
  await f.reject(503, 'unavailable');
  expect(screen.getByTestId('screen-onboarding-injury')).toBeTruthy();
  await fireEvent.press(screen.getByText('Try again'));
  expect(f.requests[1].body).toEqual(f.requests[0].body);
  await f.reject(409, 'stale_revision');
  expect(screen.queryByText('Try again')).toBeNull();
  await fireEvent.press(screen.getByTestId('a-continue'));
  expect(f.requests[2].body).toEqual({ ...f.requests[0].body, expectedRevision: 9 });
  await f.acknowledge(2);
  expect(screen.getByTestId('screen-onboarding-injury-check')).toBeTruthy();
});

test('trying again resends the first answer at its own revision, and a newer answer is saved only by Continue', async () => {
  const f = await mountInjury();
  await submitKnee();
  await f.reject(503, 'unavailable');
  // A newer answer on this phone, and a newer save from somewhere else.
  await fireEvent.press(screen.getByTestId('a-area-shoulder'));
  f.advanceServerRevision();
  await fireEvent.press(screen.getByText('Try again'));
  // The old answer still names the old revision, so the server refuses it instead of replacing the newer save.
  expect(f.requests[1].body).toEqual(f.requests[0].body);
  expect(f.requests[1].body.expectedRevision).toBe(4);
  await f.reject(409, 'stale_revision');
  expect(f.requests).toHaveLength(2);
  expect(screen.getByTestId('a-area-shoulder').props.accessibilityState).toMatchObject({ checked: true });
  await fireEvent.press(screen.getByTestId('a-continue'));
  expect(f.requests[2].body.expectedRevision).toBe(9);
  expect(JSON.parse(f.requests[2].body.answers!.injuryHistory!).areas).toEqual(expect.arrayContaining(['knee', 'shoulder']));
});

test('stale injury save reloads the server revision and retains local edits for explicit reapply', async () => {
  const f = await mountInjury();
  await submitKnee();
  f.advanceServerRevision();
  await f.reject(409, 'stale_revision');
  expect(screen.getByText('This changed on another device. We’ve loaded the latest, so check it and save again.')).toBeTruthy();
  expect(screen.getByTestId('screen-onboarding-injury')).toBeTruthy();
  expect(screen.getByTestId('a-area-knee').props.accessibilityState).toMatchObject({ checked: true });
  expect(f.requests).toHaveLength(1);
  await fireEvent.press(screen.getByTestId('a-continue'));
  expect(f.requests[1].body).toEqual({ ...f.requests[0].body, expectedRevision: 9 });
  await f.acknowledge(1);
  expect(screen.getByTestId('screen-onboarding-injury-check')).toBeTruthy();
});

const usable = (name: string) => screen.queryByRole('button', { name, disabled: false }) !== null;

/** Setup reopens after an answered question, so Back leads to it. */
async function backTo(page: string) {
  for (let left = 3; left && !screen.queryByTestId(`screen-onboarding-${page}`); left--) await fireEvent.press(screen.getByTestId('a-back'));
  expect(screen.getByTestId(`screen-onboarding-${page}`)).toBeTruthy();
}

test.each<[Onboarding['step'], string, string, Onboarding['answers']]>([
  ['name', 'name', 'name', {}], ['measurements', 'age', 'body', { age: 44 }], ['goals', 'goals', 'experience', { goals: ['stronger'] }],
  ['background', 'experience', 'injury', { trainingBackground: 'new' }], ['injuries', 'injury', 'injury', {}], ['preferences', 'coach', 'plan', { injuryHistory: '' }],
])('while the save of %s has no answer, only Try again looks usable', async (step, page, reopened, answers) => {
  const f = await mountOnboarding(step, reopened, answers);
  await backTo(page);
  expect(usable('Continue')).toBe(true);
  await fireEvent.press(screen.getByTestId('a-continue'));
  await f.loseReply({ revision: 6 });
  expect(['Continue', 'Skip', 'I’d rather not say'].filter(usable)).toEqual([]);
  await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
  await f.acknowledge(1);
  expect(screen.queryByTestId(`screen-onboarding-${page}`)).toBeNull();
});

test('Back and Skip go while a save has no answer, and Back returns on the next page', async () => {
  const f = await mountOnboarding('measurements', 'body', { age: 44 });
  await backTo('age');
  await fireEvent.press(screen.getByTestId('a-continue'));
  await f.acknowledge();
  for (const id of ['a-back', 'a-skip']) expect(screen.getByTestId(id)).toBeTruthy();
  await fireEvent.press(screen.getByTestId('a-continue'));
  await f.loseReply({ revision: 6 });
  for (const id of ['a-back', 'a-skip']) expect(screen.queryByTestId(id)).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
  await f.acknowledge(2);
  expect(screen.getByTestId('screen-onboarding-outcome-pain')).toBeTruthy();
  expect(screen.getByTestId('a-back')).toBeTruthy();
});


const reminders = (on: boolean) => fireEvent(screen.getByLabelText('Workout reminders'), 'valueChange', on);
const coach = (notifications?: React.ComponentProps<typeof OnboardingFlow>['notifications']) =>
  mountOnboarding('injuries', 'coach', { injuryHistory: history([], null) }, {}, notifications);

test('without the notification component setup leaves the saved preference alone', async () => {
  const f = await coach();
  expect(screen.queryByTestId('a-reminders')).toBeNull();
  await fireEvent.press(screen.getByTestId('a-continue'));
  expect(f.requests[0].body.preferences).not.toHaveProperty('remindersEnabled');
});

test.each(['granted', 'provisional', 'denied', 'unsupported', 'error'] as const)('workout reminders require a deliberate choice and permission (%s)', async answer => {
  const request = jest.fn(async () => {
    if (answer === 'error') throw new Error('Unavailable');
    return answer;
  });
  const f = await coach({ request });
  expect(request).not.toHaveBeenCalled();
  await reminders(true);
  expect(request).toHaveBeenCalledTimes(1);
  const enabled = answer === 'granted' || answer === 'provisional';
  expect(screen.getByLabelText('Workout reminders').props.value).toBe(enabled);
  if (answer === 'denied') {
    await fireEvent.press(screen.getByText('Open Settings'));
    expect(f.onOpenSystemSettings).toHaveBeenCalledTimes(1);
  } else if (!enabled) expect(screen.getByText(/Reminders are unavailable/)).toBeTruthy();
  expect(f.requests).toHaveLength(0);
  await fireEvent.press(screen.getByTestId('a-continue'));
  expect(f.requests[0].body.preferences?.remindersEnabled).toBe(enabled);
});

test('a prompt holds Continue, ignores a duplicate and cannot change a later session', async () => {
  const pending = Promise.withResolvers<'granted'>();
  const request = jest.fn(() => pending.promise);
  const f = await coach({ request });
  await reminders(true);
  await reminders(true);
  await fireEvent.press(screen.getByTestId('a-continue'));
  expect(f.requests).toHaveLength(0);
  expect(request).toHaveBeenCalledTimes(1);
  f.expire();
  await act(async () => { pending.resolve('granted'); });
  expect(screen.getByLabelText('Workout reminders').props.value).toBe(false);
  expect(f.requests).toHaveLength(0);
});

test('switching off again needs no system prompt', async () => {
  const request = jest.fn(async () => 'granted' as const);
  const f = await coach({ request });
  await reminders(true);
  await reminders(false);
  await fireEvent.press(screen.getByTestId('a-continue'));
  expect(f.requests[0].body.preferences?.remindersEnabled).toBe(false);
  expect(request).toHaveBeenCalledTimes(1);
});
