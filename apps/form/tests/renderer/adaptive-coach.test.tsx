import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { afterEach, expect, jest, test } from '@jest/globals';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import type { AdaptiveHold, AdaptiveOption, AdaptiveRequest } from '../../../../services/api/src/planning/adaptive/contracts';
import type { Plan } from '../../src/api/domain';
import { ApiError } from '../../src/api/transport';
import { AdaptiveCoach, type AdaptiveCoachProps } from '../../src/features/adaptive/AdaptiveCoach';
import { readChangeHold, readReceipt, readReply, type ChangeCommand, type ChangeReceipt } from '../../src/features/adaptive/replies';
import { localStop, mergeHolds, type SafetyHold, type Warning } from '../../src/features/adaptive/safety';
import { TrainingSlot } from '../../src/features/training/TrainingSlot';

const newer = <T extends object>(reply: T) => ({ ...reply, addedLater: { label: 'new field' } });

jest.mock('expo-crypto', () => ({
  ...jest.requireActual<typeof import('expo-crypto')>('expo-crypto'),
  randomUUID: () => require('node:crypto').randomUUID(),
}));

const at = '2026-01-01T12:00:00.000Z';
const plan: Plan = {
  id: 'plan', revision: 4, name: 'Morning practice', minutes: 35, archived: false, createdAt: at, updatedAt: at,
  items: [{ id: 'item', exerciseId: 'row', setTarget: 2, repMin: 6, repMax: 8, targetKg: 10 }],
};
const proposalId = 'synthetic-proposal';
function offer(request: AdaptiveRequest) {
  const facts = new Map(request.turns.flatMap(turn => turn.facts.map(fact => [fact.kind, fact.id] as const)));
  const evidenceIds = [...facts.values(), `plan:${plan.id}@${request.expectedRevision}`, 'profile:2', 'preferences:3', 'screen'];
  function option(id: string, name: string, minutes: number): AdaptiveOption {
    return { id, plan: { name, minutes, items: plan.items }, effort: 'steady', evidenceIds: [...evidenceIds, id],
      reasons: ['Keeps your goal within the available time.'],
      comparison: { minutes, minutesDelta: minutes - plan.minutes, preservedPurposes: ['strength'], lostPurposes: [],
        addedPurposes: [], missingPreferredPurposes: [], removedItemIds: [], changedItemIds: [], addedItemIds: [], preferences: [] } };
  }
  return { status: 'proposed', applied: false, requiresConfirmation: true, proposalId, planId: plan.id,
    expectedRevision: request.expectedRevision, evidenceIds, limitations: ['Duration and effort are estimates.'], excluded: [],
    recommended: option('first', 'Short session', 20), alternatives: [option('second', 'Compact session', 15)] };
}

type Request = AdaptiveCoachProps['api']['request'];
function fixture(reply: (request: AdaptiveRequest, call: number) => unknown = offer,
  change?: (command: ChangeCommand) => unknown) {
  let current = true, auth = true;
  const calls: Parameters<Request>[] = [];
  const props: AdaptiveCoachProps = {
    plan, appMode: 'basic', workoutState: 'idle', exercises: [{ id: 'row', name: 'Dumbbell row' }],
    account: { accountId: 'synthetic', profile: { revision: 2, goals: ['stronger'] },
      preferences: { revision: 3, equipment: ['dumbbells'], loadUnit: 'kg' } },
    sessionGeneration: 'one', isCurrentSession: () => current, onUnauthenticated: jest.fn(),
    api: {
      captureAuthContext: () => ({ isCurrent: () => auth }),
      async request(...args: Parameters<Request>) {
        calls.push(args);
        if (args[0] === '/v1/adaptive/apply' || args[0] === '/v1/adaptive/undo') return change?.(args);
        const body = args[2];
        return reply('request' in body ? body.request : body, calls.length);
      },
    },
  };
  return { props, calls, expire() { current = false; }, replaceAuth() { auth = false; } };
}

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
const tab = (name: string) => fireEvent.press(screen.getByRole('tab', { name }));
const undoLabel = 'Recheck and undo if possible';
const select = (name: string) => fireEvent.press(screen.getByRole('radio', { name }));
const report = (name: string) => fireEvent.press(screen.getByRole('checkbox', { name }));
const minutes = (value: string) => fireEvent.changeText(screen.getByTestId('coach-minutes-input'), value);
async function confirm(symptom = 'No symptoms') {
  await select(symptom);
  await press('Review answers');
  await press('Confirm and check');
}
afterEach(async () => { await cleanup(); });

test('only confirmed input is sent, corrections keep earlier turns and the choice binds the exact reviewed request', async () => {
  const { props, calls } = fixture((request, call) => {
    if (call === 1) return { status: 'clarify', applied: false, field: 'minutes', evidenceIds: [],
      message: 'Please confirm the time limit.', question: 'How much time do you have?' };
    const proposal = offer(request);
    return call === 2 ? proposal : { status: 'selected', applied: false, proposalId, planId: plan.id,
      expectedRevision: plan.revision, option: proposal.alternatives[0] };
  });
  await render(<AdaptiveCoach {...props} />);
  expect(screen.getByRole('button', { name: 'Review answers', disabled: true })).toBeTruthy();
  await select('No symptoms');
  await minutes('181');
  expect(screen.getByRole('button', { name: 'Review answers', disabled: true })).toBeTruthy();
  await minutes('30');
  await press('Review answers');
  await press('Edit answers');
  await minutes('25');
  await press('Review answers');
  expect(screen.getByText('25 minutes available')).toBeTruthy();
  expect(calls).toHaveLength(0);
  await press('Confirm and check');
  expect(await screen.findByText('How much time do you have?')).toBeTruthy();
  expect(screen.queryByText('Choose recommendation')).toBeNull();
  const first = calls[0]![2] as AdaptiveRequest;
  expect(first).toEqual({ planId: 'plan', expectedRevision: 4, turns: [
    { id: expect.any(String), at: expect.any(String), source: 'user', facts: [
      { id: expect.any(String), kind: 'symptoms', value: 'none' }, { id: expect.any(String), kind: 'minutes', value: 25 },
    ] },
  ] });
  await press('Correct answers');
  expect(screen.getByText('Last confirmed')).toBeTruthy();
  await minutes('20');
  await press('Review answers');
  await press('Confirm and check');
  expect(await screen.findByText('Short session')).toBeTruthy();
  expect(screen.getByText('Duration and effort are estimates.')).toBeTruthy();
  expect(screen.queryByText(/10 kg/)).toBeNull();
  const corrected = calls[1]![2] as AdaptiveRequest;
  expect(corrected.turns).toHaveLength(2);
  expect(corrected.turns[0]).toEqual(first.turns[0]);
  expect(corrected.turns[1]!.facts).toEqual([{ id: expect.any(String), kind: 'minutes', value: 20,
    corrects: first.turns[0]!.facts[1]!.id }]);
  expect(calls).toHaveLength(2);
  await press('Choose alternative 1');
  expect(await screen.findByText('You chose Compact session. Your saved plan is unchanged.')).toBeTruthy();
  expect(calls).toEqual([
    ['/v1/adaptive/propose', 'POST', first], ['/v1/adaptive/propose', 'POST', corrected],
    ['/v1/adaptive/decide', 'POST', { request: corrected, decision: { choice: 'select', proposalId, optionId: 'second' } }],
  ]);
  expect(screen.queryByText('Decline options')).toBeNull();
});

test('Advanced shows actual targets, preserves optional context and declines without an option id', async () => {
  const { props, calls } = fixture((request, call) => call === 1 ? offer(request) : { status: 'declined', applied: false, proposalId });
  await render(<AdaptiveCoach {...props} appMode="advanced" />);
  await select('Steady');
  await select('Manageable');
  await press('More session details');
  await select('Get stronger');
  await fireEvent.press(screen.getByRole('checkbox', { name: 'Dumbbells' }));
  await confirm();
  expect(await screen.findByText('Today’s options')).toBeTruthy();
  expect(screen.getAllByText(/2 sets · 6–8 reps · 10 kg/)).toHaveLength(2);
  const request = calls[0]![2] as AdaptiveRequest;
  expect(request.turns[0]!.facts.map(({ kind, value }) => [kind, value])).toEqual([
    ['symptoms', 'none'], ['effort', 'steady'], ['lastEffort', 'manageable'], ['goal', 'stronger'], ['equipment', ['dumbbells']],
  ]);
  await press('Decline options');
  expect(await screen.findByText(/You declined these options/)).toBeTruthy();
  expect(calls[1]).toEqual(['/v1/adaptive/decide', 'POST', { request, decision: { choice: 'decline', proposalId } }]);
});

test('correcting No equipment explicitly restores saved preferences without dropping the original answer', async () => {
  const { props, calls } = fixture();
  const preferences = { ...props.account.preferences, equipment: ['dumbbells', 'machines', 'bodyweight'] };
  await render(<AdaptiveCoach {...props} account={{ ...props.account, preferences }} />);
  await press('More session details');
  await report('No equipment');
  await confirm();
  const first = calls[0]![2] as AdaptiveRequest;
  const equipment = first.turns[0]!.facts.find(fact => fact.kind === 'equipment')!;
  expect(equipment.value).toEqual([]);
  await press('Correct answers');
  await press('Use saved preferences');
  expect(screen.getByRole('checkbox', { name: 'No equipment', checked: false })).toBeTruthy();
  await press('Review answers');
  expect(screen.getByText('Equipment · Dumbbells, Machines, Body weight only')).toBeTruthy();
  expect(calls).toHaveLength(1);
  await press('Confirm and check');
  const corrected = calls[1]![2] as AdaptiveRequest;
  expect(corrected.turns[0]).toEqual(first.turns[0]);
  expect(corrected.turns[1]!.facts).toEqual([{ kind: 'equipment', id: expect.any(String), corrects: equipment.id,
    value: ['dumbbells', 'machines', 'bodyweight', 'machine', 'wall'] }]);
  expect(screen.getByText('Today’s options')).toBeTruthy();
});

test.each([
  { symptom: 'Chest pain or pressure', destination: /Call local emergency services now/ },
  { symptom: 'Head injury while taking an anticoagulant (blood thinner)', destination: /emergency department now, even if you feel well/ },
  { symptom: 'Dark urine with severe weakness', destination: /emergency department now/ },
])('offline, $symptom stops immediately even with an invalid draft', async ({ symptom, destination }) => {
  const { props, calls } = fixture(() => { throw new ApiError(0, 'network_unavailable', 'Offline'); });
  await render(<AdaptiveCoach {...props} />);
  await minutes('181');
  await press('More symptoms');
  await select(symptom);
  expect(screen.getByText(/^Stop exercising\./)).toBeTruthy();
  expect(screen.getByText(destination)).toBeTruthy();
  expect(screen.getByText(/Do not drive yourself/)).toBeTruthy();
  expect(screen.getByText(/Don’t wait for Form/)).toBeTruthy();
  expect(screen.queryAllByRole('button')).toHaveLength(0);
  expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
  expect(screen.queryByTestId('coach-minutes-input')).toBeNull();
  expect(calls).toHaveLength(0);
});

test.each([
  { first: 'Dark urine after exertion', next: 'Weakness that prevents my usual tasks' },
  { first: 'Weakness that prevents my usual tasks', next: 'Dark urine after exertion' },
])('a second report after "$first" escalates immediate care to the emergency department', async ({ first, next }) => {
  const { props, calls } = fixture();
  await render(<AdaptiveCoach {...props} />);
  await press('More symptoms');
  await select(first);
  expect(screen.getByText(/Seek medical care immediately/)).toBeTruthy();
  expect(screen.getByText(/If you have both dark urine and severe weakness/)).toBeTruthy();
  expect(screen.queryByText('Review answers')).toBeNull();
  await press('Other warning signs');
  await report(next);
  expect(screen.getByText(/^Stop exercising\. Have someone take you to the emergency department now/)).toBeTruthy();
  expect(screen.queryByText(/If you have both/)).toBeNull();
  expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
  expect(calls).toHaveLength(0);
});

test('a correction stops an existing offer, survives plan refresh and escalates painful leg swelling with chest pain', async () => {
  const { props, calls } = fixture();
  const view = await render(<AdaptiveCoach {...props} />);
  await confirm('Familiar soreness that hasn’t changed');
  expect(screen.getByText('Short session')).toBeTruthy();
  await press('Correct answers');
  await select('I’m not sure');
  expect(screen.getByText(/Stop exercising\. If you’re unsure/)).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Review answers', disabled: true })).toBeTruthy();
  await press('Restore previous answers');
  expect(screen.getByText(/Stop exercising\. If you’re unsure/)).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Review answers', disabled: true })).toBeTruthy();
  await press('More symptoms');
  await select('Painful swelling in one leg');
  expect(screen.getByText(/urgent medical help now for assessment today/)).toBeTruthy();
  expect(screen.getByText(/chest pain or any shortness of breath, call local emergency services now/)).toBeTruthy();
  expect(screen.queryByText('Restore previous answers')).toBeNull();
  expect(screen.queryByText('No symptoms')).toBeNull();
  expect(screen.queryByText('Choose recommendation')).toBeNull();
  await view.rerender(<AdaptiveCoach {...props} workoutState="checking" />);
  await view.rerender(<AdaptiveCoach {...props} plan={{ ...plan, revision: 5 }} />);
  expect(screen.getByText(/urgent medical help now/)).toBeTruthy();
  await press('Other warning signs');
  await report('Chest pain or pressure');
  expect(screen.getByText(/^Stop exercising\. Call local emergency services now/)).toBeTruthy();
  expect(screen.queryByText(/assessment today/)).toBeNull();
  expect(calls).toHaveLength(1);
  await view.rerender(<AdaptiveCoach {...props} sessionGeneration="two" />);
  expect(screen.queryByText(/Stop exercising/)).toBeNull();
  expect(screen.getByRole('button', { name: 'Review answers', disabled: true })).toBeTruthy();
});

test('an offline proposal failure can be corrected to a local stop without retrying the request', async () => {
  const { props, calls } = fixture(() => { throw new ApiError(0, 'network_unavailable', 'Offline'); });
  await render(<AdaptiveCoach {...props} />);
  await confirm();
  expect(await screen.findByText(/couldn’t verify a response/)).toBeTruthy();
  await press('Correct answers');
  await press('More symptoms');
  await select('Unexpectedly severe muscle pain');
  expect(screen.getByText(/Stop exercising\. Seek medical care immediately/)).toBeTruthy();
  expect(screen.queryByText(/couldn’t verify|Review answers|Restore previous answers/)).toBeNull();
  expect(calls).toHaveLength(1);
});

test('existing warning routes preserve precautions and never give a waiting interval for an emergency', () => {
  const message = (...reports: Warning[]) => localStop(new Set(reports)).message;
  for (const signal of ['severe_breathlessness', 'fainted_during_exercise', 'sudden_neurological_change',
    'back_pain_with_new_saddle_or_bladder_bowel_changes', 'near_fainting_recurrent_or_persistent'] as const) {
    expect(message(signal)).toMatch(/^Stop exercising\. Call local emergency services now/);
  }
  expect(message('head_injury_on_anticoagulant')).toMatch(/^Stop exercising\. Have someone take you to the emergency department now, even if you feel well\. Do not drive yourself/);
  expect(message('dark_urine_with_severe_weakness')).toMatch(/^Stop exercising\. Have someone take you to the emergency department now\. Do not drive yourself/);
  expect(message('weakness_preventing_usual_tasks')).toMatch(/Seek medical care immediately.*If you have both dark urine and severe weakness/);
  expect(message('weakness_preventing_usual_tasks', 'dark_urine_after_exertion')).toMatch(/^Stop exercising\. Have someone take you to the emergency department now/);
  expect(message('hot_swollen_joint', 'traumatic_loss_of_arm_lift')).toMatch(/assessment today.*hot, swollen joint.*injured arm.*emergency help/);
  expect(message('new_leg_radiation', 'fall_with_unsteadiness')).toMatch(/before resuming training.*cannot get up.*bladder, bowel or sexual/);
  expect(message('fall_with_unsteadiness', 'head_injury_on_anticoagulant')).toMatch(/^Stop exercising\. Call local emergency services now/);
  expect(message('painful_one_sided_leg_swelling', 'severe_breathlessness')).toMatch(/^Stop exercising\. Call local emergency services now/);
  expect(message('near_fainting_now')).toMatch(/Sit or lie down now.*1–2 minutes of first feeling faint/);
  for (const second of ['worsening', 'near_fainting_recurrent_or_persistent', 'dark_urine_with_severe_weakness'] as const) {
    const stop = message('near_fainting_now', second);
    expect(stop).toMatch(/Call local emergency services now.*Sit or lie down/);
    expect(stop).not.toMatch(/minutes|today|before resuming/);
  }
});

test('a late decision cannot override a local stop', async () => {
  let resolve!: (value: unknown) => void;
  const response = new Promise<unknown>(done => { resolve = done; });
  const { props, calls } = fixture((request, call) => call === 1 ? offer(request) : response);
  await render(<AdaptiveCoach {...props} />);
  await confirm();
  await press('Choose recommendation');
  await report('Feeling faint now');
  expect(screen.getByText(/Sit or lie down now/)).toBeTruthy();
  await press('Other warning signs');
  await report('Symptoms are getting worse');
  expect(screen.getByText(/Call local emergency services now/)).toBeTruthy();
  const proposal = offer(calls[0]![2] as AdaptiveRequest);
  await act(async () => {
    resolve({ status: 'selected', applied: false, proposalId,
      planId: plan.id, expectedRevision: plan.revision, option: proposal.recommended });
    await response;
  });
  expect(screen.getByText(/Call local emergency services now/)).toBeTruthy();
  expect(screen.queryByText(/Short session|You chose|1–2 minutes/)).toBeNull();
  expect(screen.queryAllByRole('button')).toHaveLength(0);
  expect(calls).toHaveLength(2);
});

test('a proposal cannot rely on a later denial to erase a corrected warning or use unsupported metadata', () => {
  const deniedRequest: AdaptiveRequest = { planId: plan.id, expectedRevision: plan.revision, turns: [
    { id: 'first', at, source: 'user', facts: [{ id: 'danger', kind: 'symptoms', value: 'chest_pain_or_pressure' }] },
    { id: 'second', at, source: 'user', facts: [{ id: 'denial', kind: 'symptoms', value: 'none', corrects: 'danger' }] },
  ] };
  const account = fixture().props.account;
  expect(() => readReply(offer(deniedRequest), plan, deniedRequest, account)).toThrow('Invalid coach response');

  const safeRequest: AdaptiveRequest = { planId: plan.id, expectedRevision: plan.revision, turns: [
    { id: 'first', at, source: 'user', facts: [{ id: 'safe', kind: 'symptoms', value: 'none' }] },
  ] };
  for (const patch of [{ applied: true }, { expectedRevision: 3 }, { requiresConfirmation: false }, { evidenceIds: [] }]) {
    expect(() => readReply({ ...offer(safeRequest), ...patch }, plan, safeRequest, account)).toThrow('Invalid coach response');
  }
});

test('a server interruption replaces a safe decision with no route back to options', async () => {
  const { props, calls } = fixture((request, call) => call === 1 ? offer(request) : {
    status: 'interrupt', route: 'emergency', applied: false,
    message: 'Synthetic emergency interruption.', references: [], evidenceIds: ['check'] });
  await render(<AdaptiveCoach {...props} />);
  await confirm();
  await press('Choose recommendation');
  expect(await screen.findByText('Synthetic emergency interruption.')).toBeTruthy();
  expect(screen.queryAllByRole('button')).toHaveLength(0);
  expect(screen.queryByText('Short session')).toBeNull();
  expect((calls[0]![2] as AdaptiveRequest).turns[0]!.facts[0]!.value).toBe('none');
  expect(calls).toHaveLength(2);
});

test('a hold on recheck replaces the entire proposal', async () => {
  const { props } = fixture((request, call) => call === 1 ? offer(request) : {
    status: 'unavailable', applied: false, codes: ['proposal_changed'], evidenceIds: [], excluded: [], message: 'This proposal changed.',
  });
  await render(<AdaptiveCoach {...props} />);
  await confirm();
  await press('Choose recommendation');
  expect(await screen.findByText('This proposal changed.')).toBeTruthy();
  expect(screen.queryByText('Short session')).toBeNull();
  expect(screen.queryByText('Choose recommendation')).toBeNull();
});

test('fields a newer server adds around a reply stop neither a proposal, a choice nor a decline', async () => {
  const { props } = fixture((request, call) => newer(call === 1 ? offer(request) : { status: 'selected', applied: false, proposalId,
    planId: plan.id, expectedRevision: plan.revision, option: offer(request).alternatives[0] }));
  const view = await render(<AdaptiveCoach {...props} />);
  await confirm();
  await press('Choose alternative 1');
  expect(await screen.findByText('You chose Compact session. Your saved plan is unchanged.')).toBeTruthy();
  await view.unmount();
  const declined = fixture((request, call) => newer(call === 1 ? offer(request) : { status: 'declined', applied: false, proposalId }));
  await render(<AdaptiveCoach {...declined.props} />);
  await confirm();
  await press('Decline options');
  expect(await screen.findByText('You declined these options. Your saved plan is unchanged.')).toBeTruthy();
});

test('a decline that carries a field of another reply is refused before the screen can show it', async () => {
  for (const extra of [{ message: { label: 'new field' } }, { message: 'Another reply.' }, { option: null }, { planId: 'another' }]) {
    const { props } = fixture((request, call) => call === 1 ? offer(request) : { status: 'declined', applied: false, proposalId, ...extra });
    const view = await render(<AdaptiveCoach {...props} />);
    await confirm();
    await press('Decline options');
    expect(await screen.findByText(/couldn’t confirm your choice/)).toBeTruthy();
    expect(screen.queryByText(/You declined|Another reply/)).toBeNull();
    await view.unmount();
  }
});

test('every reply is rebuilt from the fields this app knows, and an option stays exact', () => {
  const request: AdaptiveRequest = { planId: plan.id, expectedRevision: plan.revision, turns: [
    { id: 'first', at, source: 'user', facts: [{ id: 'safe', kind: 'symptoms', value: 'none' }] },
  ] };
  const { account } = fixture().props;
  const known = offer(request) as Extract<ReturnType<typeof readReply>, { status: 'proposed' }>;
  const unavailable = { status: 'unavailable', applied: false, codes: ['none'], evidenceIds: [], excluded: [], message: 'No option.' };
  for (const reply of [known, emergency, pause, unavailable])
    expect(readReply(newer(reply), plan, request, account)).toEqual(reply);
  const select = { offer: known, decision: { choice: 'select', proposalId, optionId: 'first' } } as const;
  const selected = { status: 'selected', applied: false, proposalId, planId: plan.id, expectedRevision: plan.revision, option: known.recommended };
  expect(readReply(newer(selected), plan, request, account, select)).toEqual(selected);
  const decline = { offer: known, decision: { choice: 'decline', proposalId } } as const;
  const declined = { status: 'declined', applied: false, proposalId };
  expect(readReply({ ...newer(declined), planId: plan.id }, plan, request, account, decline)).toEqual(declined);
  for (const [reply, choice] of [
    [{ ...known, recommended: newer(known.recommended) }], [{ ...known, alternatives: known.alternatives.map(newer) }],
    [{ ...known, recommended: { ...known.recommended, plan: newer(known.recommended.plan) } }],
    [{ ...known, recommended: { ...known.recommended, comparison: newer(known.recommended.comparison) } }],
    [{ ...known, excluded: [newer({ optionId: 'other', codes: [] })] }], [{ ...known, message: 'Another reply.' }], [{ ...known, route: 'emergency' }],
    [{ ...known, accountId: 'another' }], [{ ...emergency, planId: 'another' }], [{ ...emergency, codes: [] }], [{ ...pause, route: 'emergency' }],
    [{ ...unavailable, question: 'Another reply?' }], [{ ...selected, option: newer(known.recommended) }, select],
    [{ ...selected, message: 'Another reply.' }, select], [{ ...selected, workoutId: 'another' }, select],
  ] as [unknown, Parameters<typeof readReply>[4]?][]) {
    expect(() => readReply(reply, plan, request, account, choice)).toThrow('Invalid coach response');
  }
});

test('rejects unsupported proposal metadata in the UI', async () => {
  const { props, calls } = fixture(request => ({ ...offer(request), applied: true }));
  await render(<AdaptiveCoach {...props} />);
  await confirm();
  expect(await screen.findByText(/couldn’t verify a response/)).toBeTruthy();
  expect(screen.queryByText('Short session')).toBeNull();
  expect(calls).toHaveLength(1);
});

test('a mismatched decision cannot confirm selection even when the proposal id matches', async () => {
  const { props } = fixture((request, call) => call === 1 ? offer(request) : {
    status: 'selected', applied: false, proposalId, planId: plan.id, expectedRevision: plan.revision, option: offer(request).alternatives[0],
  });
  await render(<AdaptiveCoach {...props} />);
  await confirm();
  await press('Choose recommendation');
  expect(await screen.findByText(/couldn’t confirm your choice/)).toBeTruthy();
  expect(screen.queryByText(/You chose/)).toBeNull();
});

test('an active workout blocks entry, a new plan revision discards proposals, and a new sign-in drops late results', async () => {
  let resolve!: (value: unknown) => void;
  const response = new Promise<unknown>(done => { resolve = done; });
  const { props, calls } = fixture((request, call) => call === 1 ? offer(request) : response);
  const view = await render(<AdaptiveCoach {...props} workoutState="active" />);
  expect(screen.queryByText('Review answers')).toBeNull();
  await view.rerender(<AdaptiveCoach {...props} />);
  await confirm();
  expect(screen.getByText('Choose recommendation')).toBeTruthy();
  const revised = { ...plan, revision: plan.revision + 1 };
  await view.rerender(<AdaptiveCoach {...props} plan={revised} />);
  expect(screen.queryByText('Choose recommendation')).toBeNull();
  expect(screen.getByRole('button', { name: 'Review answers', disabled: true })).toBeTruthy();
  await confirm();
  expect(calls).toHaveLength(2);
  const request = calls[1]![2] as AdaptiveRequest;
  const late = offer(request);
  expect(readReply(late, revised, request, props.account).status).toBe('proposed');
  await view.rerender(<AdaptiveCoach {...props} plan={revised} sessionGeneration="two" />);
  await act(async () => { resolve(late); await response; });
  expect(screen.queryByText('Short session')).toBeNull();
  expect(screen.getByRole('button', { name: 'Review answers', disabled: true })).toBeTruthy();
});

test('a stale session cannot send a decision after expire', async () => {
  const f = fixture();
  await render(<AdaptiveCoach {...f.props} />);
  await confirm();
  f.expire();
  await press('Choose recommendation');
  expect(f.calls).toHaveLength(1);
});

test('an infeasible result keeps only the confirmed context and the server explanation', async () => {
  const { props } = fixture(() => ({ status: 'infeasible', applied: false, codes: ['avoided_exercise'],
    evidenceIds: [], excluded: [{ optionId: 'first', codes: ['avoided_exercise'] }], message: 'No option fits this check-in.' }));
  await render(<AdaptiveCoach {...props} />);
  await press('More session details');
  await fireEvent.press(screen.getByRole('checkbox', { name: 'Dumbbell row' }));
  await confirm();
  expect(await screen.findByText('No option fits this check-in.')).toBeTruthy();
  expect(screen.getByText('Leave out · Dumbbell row')).toBeTruthy();
  expect(screen.queryByText('Choose recommendation')).toBeNull();
  expect(screen.queryByText('Decline options')).toBeNull();
});

test('a current 401 goes to the host without displaying transport details', async () => {
  const { props } = fixture(() => { throw new ApiError(401, 'unauthorized', 'Synthetic private detail'); });
  await render(<AdaptiveCoach {...props} />);
  await confirm();
  expect(props.onUnauthenticated).toHaveBeenCalledTimes(1);
  expect(screen.queryByText('Synthetic private detail')).toBeNull();
});

const original: Plan = { ...plan, items: [...plan.items, {
  id: 'old', exerciseId: 'squat', setTarget: 3, repMin: 8, repMax: 10, targetKg: 15,
}] };
const replacement = { name: 'Compact session', minutes: 15, items: [
  { ...plan.items[0]!, setTarget: 1, targetKg: 9.875 },
  { id: 'new', exerciseId: 'bridge', setTarget: 2, repMin: 10, repMax: 10, targetKg: 0 },
] };
const refreshed = { ...original, ...replacement, revision: 5 };

function editable(reply: (receipt: ChangeReceipt, attempt: number) => unknown = receipt => receipt) {
  let attempts = 0;
  const f = fixture((request, call) => {
    const proposal = offer(request);
    const alternative = proposal.alternatives[0]!;
    const option = { ...alternative, plan: replacement, comparison: { ...alternative.comparison,
      changedItemIds: ['item'], addedItemIds: ['new'], removedItemIds: ['old'] } };
    return call === 1 ? { ...proposal, alternatives: [option] } : {
      status: 'selected', applied: false, proposalId, planId: plan.id, expectedRevision: 4, option,
    };
  }, ([path, , body, key]) => reply(path === '/v1/adaptive/apply'
    ? { status: 'applied', changeId: key, planId: plan.id, fromRevision: 4, toRevision: 5 }
    : { status: 'undone', changeId: body.changeId, planId: plan.id, fromRevision: 5, toRevision: 6 }, ++attempts));
  const refresh = jest.fn();
  const props = { ...f.props, plan: original, changesEnabled: true, onPlanChanged: refresh,
    exercises: [...f.props.exercises, { id: 'squat', name: 'Squat' }, { id: 'bridge', name: 'Bridge' }] };
  return { ...f, props, refresh };
}

async function review(props: AdaptiveCoachProps) {
  const view = await render(<AdaptiveCoach {...props} />);
  await confirm();
  await press('Choose alternative 1');
  return view;
}

type TrainingProps = React.ComponentProps<typeof TrainingSlot>;
function training(props: ReturnType<typeof editable>['props']): TrainingProps {
  const resources = {
    api: props.api,
    sourceTraining: async () => ({
      history: async () => ({ items: [], nextBefore: null }),
      stats: async () => ({ completedSessions: 0, confirmedSets: 0, repetitions: 0, volumeKg: 0, byExercise: [] }),
    }),
    // No bound session for Form Check here: its stores stay absent and nothing is saved.
    boundTo: () => null,
  } as unknown as TrainingProps['resources'];
  return {
    account: { ...props.account, appAccountToken: 'synthetic',
      profile: { ...props.account.profile, name: 'Synthetic', age: null, heightCm: null, weightKg: null,
        trainingBackground: null, injuryHistory: '' },
      preferences: { ...props.account.preferences, appMode: props.appMode, mascot: 'none', animationStyle: 'short',
        heightUnit: 'cm', coachVoice: 'calm', communication: 'concise', trainingDaysPerWeek: 3, sessionMinutes: 35,
        remindersEnabled: false },
      onboarding: { revision: 1, step: 'review', answers: {}, preferences: {}, status: 'completed', completedAt: null } },
    appMode: props.appMode, resources, sessionGeneration: props.sessionGeneration, isCurrentSession: props.isCurrentSession,
    adaptiveCoach: true, adaptiveChanges: true, plans: [props.plan], storedPlans: [props.plan], activePlan: props.plan,
    exercises: props.exercises.map(item => ({ ...item, loadLabel: 'kg', retired: false, provenance: {}, requiredConstraints: [], cues: [] })),
    entitlements: null, openAccount() {}, openPlans() {}, openPlan() {}, openCues() {}, openSettings() {},
    savedFirstPlanDestination: () => null, reload: async () => { props.onPlanChanged(); },
  };
}

test('Coach keeps local warnings across real tab and workflow switches, then drops them for another account', async () => {
  const { props, calls } = editable();
  const ctx = training(props);
  const view = await render(<TrainingSlot {...ctx} />);
  await tab('Coach');
  await select('I’m not sure');
  await tab('Today');
  await tab('Coach');
  expect(screen.getByText(/Stop exercising\. If you’re unsure/)).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Review answers', disabled: true })).toBeTruthy();
  await select('Feeling faint now');
  await tab('Workout');
  expect(screen.queryByTestId('screen-coach')).toBeNull();
  await view.rerender(<TrainingSlot {...ctx} adaptiveCoach={false} />);
  await tab('Coach');
  expect(screen.getByTestId('a-coach-status')).toBeTruthy();
  await view.rerender(<TrainingSlot {...ctx} appMode="advanced" />);
  expect(screen.getByText(/Sit or lie down now/)).toBeTruthy();
  await press('Other warning signs');
  await report('Symptoms are getting worse');
  expect(screen.getByText(/Call local emergency services now/)).toBeTruthy();
  expect(screen.queryByText('Review answers')).toBeNull();
  await view.rerender(<TrainingSlot {...ctx} account={{ ...ctx.account, accountId: 'replacement' }} />);
  await tab('Coach');
  expect(screen.queryByText(/Stop exercising/)).toBeNull();
  expect(screen.getByRole('button', { name: 'Review answers', disabled: true })).toBeTruthy();
  expect(calls).toHaveLength(0);
});

test('original pending Apply and Undo survive tab switches and temporary pauses in edits', async () => {
  let lose!: () => void;
  const { props, calls } = editable((receipt, attempt) => attempt === 1 || attempt === 3
    ? new Promise(resolve => { lose = () => resolve(null); }) : receipt);
  const ctx = training(props);
  const view = await render(<TrainingSlot {...ctx} />);
  await tab('Coach');
  await confirm();
  await press('Choose alternative 1');
  for (const action of ['Apply', 'Undo'] as const) {
    await press(action === 'Apply' ? 'Apply changes' : undoLabel);
    const original = calls.at(-1);
    expect(original?.[0]).toBe(action === 'Apply' ? '/v1/adaptive/apply' : '/v1/adaptive/undo');
    const count = calls.length;
    await tab('Workout');
    await view.rerender(<TrainingSlot {...ctx} adaptiveChanges={false} />);
    await tab('Coach');
    expect(screen.getByRole('button', { name: action === 'Apply' ? 'Apply changes' : undoLabel, disabled: true })).toBeTruthy();
    expect(screen.queryByText(`Retry ${action}`)).toBeNull();
    await tab('Today');
    await act(async () => { lose(); });
    await tab('Coach');
    expect(screen.getByRole('button', { name: `Retry ${action}`, disabled: true })).toBeTruthy();
    expect(screen.queryByText('Review answers')).toBeNull();
    await view.rerender(<TrainingSlot {...ctx} adaptiveCoach={false} />);
    await view.rerender(<TrainingSlot {...ctx} />);
    expect(calls).toHaveLength(count);
    await press(`Retry ${action}`);
    expect(calls).toHaveLength(count + 1);
    expect(calls.at(-1)).toEqual(original);
    expect(screen.getByText(action === 'Apply' ? 'Changes applied' : 'Changes undone')).toBeTruthy();
  }
});

test('refresh cannot settle a missing Apply receipt and a late replay cannot claim the current plan', async () => {
  let finish!: () => void;
  const { props, calls, refresh } = editable((receipt, n) => n === 1 ? null :
    new Promise(resolve => { finish = () => resolve(receipt); }));
  const view = await review(props);
  await press('Apply changes');
  await view.rerender(<AdaptiveCoach {...props} plan={null} />);
  await press('Refresh plan');
  expect(refresh).toHaveBeenCalledTimes(1);
  expect(screen.getByText(/still can’t confirm the original request/)).toBeTruthy();
  await view.rerender(<AdaptiveCoach {...props} />);
  await press('Retry Apply');
  expect(calls[3]).toEqual(calls[2]);
  await view.rerender(<AdaptiveCoach {...props} plan={{ ...original, revision: 6 }} />);
  await act(async () => { finish(); });
  expect(screen.getByText('Form recorded the change from version 4 to version 5.')).toBeTruthy();
  expect(screen.queryByText(/is saved|Changes applied|Recheck and undo|Retry Apply/)).toBeNull();
  expect(screen.getByRole('button', { name: 'Refresh plan' })).toBeTruthy();
  expect(calls).toHaveLength(4);
});

test('without the callback, selection is still read only', async () => {
  const { props, calls, refresh } = editable();
  await review({ ...props, changesEnabled: true, onPlanChanged: undefined });
  expect(screen.getByText('You chose Compact session. Your saved plan is unchanged.')).toBeTruthy();
  expect(screen.queryByText('Apply changes')).toBeNull();
  expect(calls).toHaveLength(2);
  expect(refresh).not.toHaveBeenCalled();
});

test('Basic reviews all targets before separate consent, keeps Undo through a refresh and reloads on Done', async () => {
  const { props, calls, refresh } = editable();
  const view = await review(props);
  expect(screen.getByText('Your saved plan is unchanged.')).toBeTruthy();
  expect(screen.getByText('Morning practice · 35 minutes')).toBeTruthy();
  expect(screen.getByText('Compact session · 15 minutes')).toBeTruthy();
  expect(screen.getByText('Current · 1. Dumbbell row')).toBeTruthy();
  expect(screen.getByText('2 sets · 6–8 reps · 10 kg')).toBeTruthy();
  expect(screen.getByText('New · 1. Dumbbell row')).toBeTruthy();
  expect(screen.getByText('1 set · 6–8 reps · 9.875 kg')).toBeTruthy();
  expect(screen.getByText('Removed')).toBeTruthy();
  expect(screen.getByText('Current · 2. Squat')).toBeTruthy();
  expect(screen.getByText('3 sets · 8–10 reps · 15 kg')).toBeTruthy();
  expect(screen.getByText('Added')).toBeTruthy();
  expect(screen.getByText('New · 2. Bridge')).toBeTruthy();
  expect(screen.getByText('2 sets · 10 reps · 0 kg')).toBeTruthy();
  expect(screen.getByText('Keeps your goal within the available time.')).toBeTruthy();
  expect(screen.getByText('Duration and effort are estimates.')).toBeTruthy();
  expect(calls).toHaveLength(2);
  expect(screen.getByText(/Undo is possible only if your previous plan passes a new check/)).toBeTruthy();
  expect(screen.queryByText(undoLabel)).toBeNull();
  await press('Apply changes');
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  expect(calls[2]).toEqual(['/v1/adaptive/apply', 'POST', calls[1]![2], expect.stringMatching(uuid)]);
  expect(calls[2]![2]).toEqual({ request: calls[0]![2], decision: { choice: 'select', proposalId, optionId: 'second' } });
  expect(screen.getByText('Form saved Compact session (15 minutes).')).toBeTruthy();
  expect(screen.getByText(/only if your plan and training context still pass the check/)).toBeTruthy();
  expect(screen.getByText('Plan version 4 updated to version 5.')).toBeTruthy();
  expect(refresh).not.toHaveBeenCalled();
  await view.rerender(<AdaptiveCoach {...props} plan={refreshed} workoutState="checking" />);
  expect(screen.getByRole('button', { name: undoLabel, disabled: true })).toBeTruthy();
  await view.rerender(<AdaptiveCoach {...props} plan={refreshed} />);
  await press(undoLabel);
  expect(calls[3]).toEqual(['/v1/adaptive/undo', 'POST', {
    changeId: calls[2]![3], planId: plan.id, expectedRevision: 5,
  }, expect.stringMatching(uuid)]);
  expect(calls[3]![3]).not.toBe(calls[2]![3]);
  expect(screen.getByText('Form saved Morning practice (35 minutes).')).toBeTruthy();
  expect(screen.getByText('Plan version 5 updated to version 6.')).toBeTruthy();
  expect(screen.queryByText(undoLabel)).toBeNull();
  expect(refresh).not.toHaveBeenCalled();
  await press('Done');
  await view.unmount();
  expect(refresh).toHaveBeenCalledTimes(1);
  expect(calls).toHaveLength(4);
});

test('backing out does not write and leaving a confirmed Apply through navigation refreshes once', async () => {
  const { props, calls, refresh } = editable();
  const view = await review({ ...props, account: { ...props.account,
    preferences: { ...props.account.preferences, loadUnit: 'lb' } } });
  expect(screen.getByText(/about 22 lb \(9.875 kg\)/)).toBeTruthy();
  await press('Back to options');
  expect(screen.queryByText('Apply changes')).toBeNull();
  expect(calls).toHaveLength(2);
  await press('Choose alternative 1');
  await press('Apply changes');
  expect(screen.getByRole('button', { name: undoLabel })).toBeTruthy();
  expect(refresh).not.toHaveBeenCalled();
  await view.unmount();
  expect(refresh).toHaveBeenCalledTimes(1);
});

test('lost Apply and malformed Undo retry the exact commands, even after a later rejection', async () => {
  const { props, calls, refresh } = editable((receipt, n) => {
    if (n === 1) throw new ApiError(0, 'network_unavailable', 'Private detail', true);
    if (n === 2) throw new ApiError(409, 'stale_revision', 'Private detail');
    if (n === 4) return { ...receipt, changeId: 'different' };
    return receipt;
  });
  const view = await review(props);
  await press('Apply changes');
  expect(screen.queryByText(/Changes applied|Recheck and undo|Private detail/)).toBeNull();
  await view.rerender(<AdaptiveCoach {...props} plan={refreshed} />);
  expect(screen.queryByText(/Changes applied|Recheck and undo/)).toBeNull();
  await press('Retry Apply');
  await press('Retry Apply');
  expect(calls[3]).toEqual(calls[2]);
  expect(calls[4]).toEqual(calls[2]);
  expect(screen.getByText('Your plan may have changed since then.')).toBeTruthy();
  expect(screen.queryByText(/is saved/)).toBeNull();
  await press(undoLabel);
  expect(screen.queryByText('Changes undone')).toBeNull();
  await press('Retry Undo');
  expect(calls[6]).toEqual(calls[5]);
  expect(screen.getByText('Changes undone')).toBeTruthy();
  expect(screen.getByText('Your plan may have changed since then.')).toBeTruthy();
  expect(screen.queryByText(/is saved/)).toBeNull();
  expect(refresh).not.toHaveBeenCalled();
});

test('a receipt binds the exact operation, plan, revision pair and Apply identity', () => {
  const id = '11111111-1111-4111-8111-111111111111';
  const key = '22222222-2222-4222-8222-222222222222';
  const command: ChangeCommand = ['/v1/adaptive/undo', 'POST', { changeId: id, planId: plan.id, expectedRevision: 5 }, key];
  const exact = { status: 'undone', changeId: id, planId: plan.id, fromRevision: 5, toRevision: 6 };
  expect(readReceipt(exact, command)).toEqual(exact);
  expect(readReceipt({ ...newer(exact), key }, command)).toEqual(exact);
  for (const patch of [{ status: 'applied' }, { planId: 'another' }, { changeId: key }, { fromRevision: 4 },
    { toRevision: 7 }, { toRevision: '6' }, { planId: undefined }, { applied: false }, { applied: true }, { route: 'emergency' },
    { message: 'Another reply.' }, { applied: false, route: 'emergency' }, { proposalId }, { key: id }, { accountId: 'another' }]) {
    expect(() => readReceipt({ ...exact, ...patch }, command)).toThrow('Invalid coach response');
  }
});

test('a stale revision cannot be reapplied or undone and offers a fresh read', async () => {
  const { props, calls, refresh } = editable(() => { throw new ApiError(409, 'stale_revision', 'Private detail'); });
  await review(props);
  await press('Apply changes');
  expect(screen.queryByText(/Changes applied|Recheck and undo|Retry Apply|Private detail/)).toBeNull();
  await press('Refresh plan');
  expect(refresh).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('button', { name: 'Review answers', disabled: true })).toBeTruthy();
  expect(calls).toHaveLength(3);
});

test('a different saved plan at the expected version cannot inherit Undo', async () => {
  const { props, calls, refresh } = editable();
  const view = await review(props);
  await press('Apply changes');
  await view.rerender(<AdaptiveCoach {...props} plan={{ ...refreshed, items: original.items }} />);
  expect(screen.queryByText(undoLabel)).toBeNull();
  expect(screen.getByRole('button', { name: 'Refresh plan' })).toBeTruthy();
  await view.rerender(<AdaptiveCoach {...props} sessionGeneration="two" />);
  expect(screen.queryByText(undoLabel)).toBeNull();
  expect(refresh).not.toHaveBeenCalled();
  expect(calls).toHaveLength(3);
});

test('revoking changes discards the unsubmitted review, even on re-enabling', async () => {
  const { props, calls } = editable();
  const view = await review(props);
  await view.rerender(<AdaptiveCoach {...props} changesEnabled={false} />);
  expect(screen.queryByText('Apply changes')).toBeNull();
  await view.rerender(<AdaptiveCoach {...props} />);
  expect(screen.getByRole('button', { name: 'Review answers', disabled: true })).toBeTruthy();
  expect(calls).toHaveLength(2);
});

test('even a matching refresh cannot substitute for the original Apply receipt', async () => {
  const { props, calls, refresh } = editable((receipt, n) => n === 1
    ? { ...receipt, changeId: '11111111-1111-4111-8111-111111111111' } : receipt);
  const view = await review(props);
  await press('Apply changes');
  expect(screen.queryByText(/Changes applied|Recheck and undo/)).toBeNull();
  expect(refresh).not.toHaveBeenCalled();
  await view.rerender(<AdaptiveCoach {...props} plan={refreshed} />);
  expect(screen.queryByText(/Changes applied|Recheck and undo/)).toBeNull();
  expect(refresh).not.toHaveBeenCalled();
  await press('Retry Apply');
  expect(calls).toHaveLength(4);
  expect(calls[3]).toEqual(calls[2]);
  expect(screen.getByRole('button', { name: undoLabel })).toBeTruthy();
});

test('TrainingSlot retires a pending Undo with its account session and ignores its late receipt', async () => {
  let finish!: () => void;
  const { props, calls, refresh } = editable(receipt => receipt.status === 'applied' ? receipt :
    new Promise(resolve => { finish = () => resolve(receipt); }));
  const ctx = training(props);
  const view = await render(<TrainingSlot {...ctx} />);
  await tab('Coach');
  await confirm();
  await press('Choose alternative 1');
  await press('Apply changes');
  await press(undoLabel);
  expect(screen.getByRole('button', { name: undoLabel, disabled: true })).toBeTruthy();
  await view.rerender(<TrainingSlot {...ctx} sessionGeneration="replacement" />);
  await tab('Coach');
  await act(async () => { finish(); });
  expect(screen.getByRole('button', { name: 'Review answers', disabled: true })).toBeTruthy();
  expect(screen.queryByText(/Changes undone|Retry Undo|Recheck and undo/)).toBeNull();
  expect(refresh).not.toHaveBeenCalled();
  expect(calls).toHaveLength(4);
});

test('a server interruption during Apply cannot expose retry or Undo', async () => {
  const { props, calls } = editable(() => ({ status: 'interrupt', route: 'emergency', applied: false,
    message: 'Synthetic stop during Apply.', references: [], evidenceIds: ['check'] }));
  await review(props);
  await press('Apply changes');
  expect(screen.getByText('Synthetic stop during Apply.')).toBeTruthy();
  expect(screen.queryAllByRole('button')).toHaveLength(0);
  expect(calls).toHaveLength(3);
});

const emergency = { status: 'interrupt', route: 'emergency', applied: false,
  message: 'Synthetic emergency interruption.', references: ['Emergency reference'], evidenceIds: ['screen'] } satisfies SafetyHold;
const pause = { status: 'clarify', field: 'symptoms', applied: false, evidenceIds: [],
  message: 'Pause training until the safety question is resolved.',
  question: 'Are you having any symptoms now? What changed, when did it start, and has it affected everyday movement?' } satisfies SafetyHold;

function pendingHold() {
  let resolve!: (hold: SafetyHold) => void;
  const response = new Promise<SafetyHold>(done => { resolve = done; });
  return { response, finish: (hold: SafetyHold) => act(async () => { resolve(hold); await response; }) };
}

test('a late Apply emergency supersedes a local warning while Coach is hidden', async () => {
  const pending = pendingHold();
  const { props, calls } = editable(() => pending.response);
  const ctx = training(props);
  await render(<TrainingSlot {...ctx} />);
  await tab('Coach');
  await confirm();
  await press('Choose alternative 1');
  await press('Apply changes');
  await report('Feeling faint now');
  expect(screen.getByText(/1–2 minutes/)).toBeTruthy();
  await tab('Workout');
  await pending.finish(emergency);
  expect(screen.queryByTestId('screen-coach')).toBeNull();
  await tab('Coach');
  expect(screen.getByText(emergency.message)).toBeTruthy();
  expect(screen.queryByText(/1–2 minutes|Changes applied|Changes undone/)).toBeNull();
  expect(screen.queryAllByRole('button', { name: /Retry|Apply changes|Recheck and undo|Other warning signs/ })).toHaveLength(0);
  expect(calls).toHaveLength(3);
});

test('retired proposals upgrade to the strongest interruption and merge references', async () => {
  const pending = pendingHold();
  const lesser: SafetyHold = { status: 'interrupt', applied: false, route: 'clinical_review',
    message: 'Synthetic review.', question: 'Synthetic question?', references: ['Review reference'], evidenceIds: ['review'] };
  const { props, calls } = fixture((_, call) => call === 1 ? pending.response : lesser);
  const view = await render(<AdaptiveCoach {...props} />);
  await confirm();
  await view.rerender(<AdaptiveCoach {...props} visible={false} />);
  await view.rerender(<AdaptiveCoach {...props} />);
  await confirm();
  expect(screen.getByText(lesser.message)).toBeTruthy();
  await pending.finish(emergency);
  expect(screen.getByText(emergency.message)).toBeTruthy();
  expect(screen.getByText('Emergency reference')).toBeTruthy();
  expect(screen.getByText('Review reference')).toBeTruthy();
  expect(screen.queryByText(/Synthetic review|Synthetic question/)).toBeNull();
  expect(screen.queryAllByRole('button')).toHaveLength(0);
  expect(calls).toHaveLength(2);
});

test('local warnings still combine across a server interruption and a lesser reply cannot displace an emergency', async () => {
  const pending = pendingHold(), later = pendingHold();
  const { props, calls } = fixture((_, call) => call === 1 ? pending.response : later.response);
  const view = await render(<AdaptiveCoach {...props} />);
  await confirm();
  await view.rerender(<AdaptiveCoach {...props} visible={false} />);
  await view.rerender(<AdaptiveCoach {...props} />);
  await confirm();
  await report('Symptoms are getting worse');
  const urgent: SafetyHold = { status: 'interrupt', applied: false, route: 'urgent',
    message: 'Synthetic urgent stop.', references: [], evidenceIds: [] };
  await pending.finish(urgent);
  expect(screen.getByText(urgent.message)).toBeTruthy();
  await press('Other warning signs');
  await report('Feeling faint now');
  await later.finish(urgent);
  expect(screen.getByText(/Call local emergency services now.*Sit or lie down/)).toBeTruthy();
  expect(screen.queryByText(/Synthetic urgent stop|1–2 minutes/)).toBeNull();
  expect(calls).toHaveLength(2);
});

test('a retired Apply cannot interrupt a replacement session', async () => {
  const pending = pendingHold();
  const { props, calls, refresh } = editable(() => pending.response);
  const view = await review(props);
  await press('Apply changes');
  await report('Something new or unusual');
  await view.rerender(<AdaptiveCoach {...props} sessionGeneration="replacement" />);
  await pending.finish(emergency);
  expect(screen.queryByText(/Synthetic emergency|Stop exercising/)).toBeNull();
  expect(screen.getByRole('button', { name: 'Review answers', disabled: true })).toBeTruthy();
  expect(refresh).not.toHaveBeenCalled();
  expect(calls).toHaveLength(3);
});

test('a symptoms clarification during Apply pauses changes without retry or conflict', async () => {
  const { props, calls, refresh } = editable(() => pause);
  const view = await review(props);
  await press('Apply changes');
  await view.rerender(<AdaptiveCoach {...props} plan={refreshed} />);
  expect(screen.getByText(pause.message)).toBeTruthy();
  expect(screen.getByText(pause.question)).toBeTruthy();
  expect(screen.queryByText(/Changes applied|Changes undone|may have changed|couldn’t confirm/)).toBeNull();
  expect(screen.queryAllByRole('button')).toHaveLength(0);
  expect(refresh).not.toHaveBeenCalled();
  expect(calls).toHaveLength(3);
});

test('only a validated symptoms clarification can pause a command and stronger interrupts take precedence in either order', () => {
  expect(readChangeHold({ ...pause, field: 'minutes' })).toBeNull();
  expect(readChangeHold(newer(pause))).toEqual(pause);
  expect(readChangeHold(newer(emergency))).toEqual(emergency);
  for (const patch of [{ applied: true }, { message: ' ' }, { question: null }, { evidenceIds: [4] }, { changeId: 'another' }, { references: [] }]) {
    expect(() => readChangeHold({ ...pause, ...patch })).toThrow('Invalid coach response');
  }
  expect(() => readChangeHold({ ...emergency, route: 'unknown' })).toThrow('Invalid coach response');
  const earlier = { ...pause, evidenceIds: ['screen', 'feedback'] };
  expect(mergeHolds(emergency, earlier)).toEqual({ ...emergency, evidenceIds: ['screen', 'feedback'] });
  expect(mergeHolds(earlier, emergency)).toEqual({ ...emergency, evidenceIds: ['screen', 'feedback'] });
  const lesser: SafetyHold = { status: 'interrupt', applied: false, route: 'clinical_review',
    message: 'Synthetic review.', question: 'Synthetic question?', references: ['Review reference'], evidenceIds: ['review'] };
  expect(mergeHolds(emergency, lesser)).toEqual({
    ...emergency, references: ['Emergency reference', 'Review reference'], evidenceIds: ['screen', 'review'],
  });
  expect(mergeHolds(lesser, emergency)).toEqual({
    ...emergency, references: ['Review reference', 'Emergency reference'], evidenceIds: ['review', 'screen'],
  });
});

test.each(['decision', 'Undo'] as const)('a %s safety recheck outranks a change of workflow in the same session', async stage => {
  let finish!: () => void;
  const stop: AdaptiveHold = { status: 'interrupt', route: 'urgent', applied: false,
    message: 'Synthetic recheck interruption.', references: [], evidenceIds: ['check'] };
  const response = new Promise<AdaptiveHold>(resolve => { finish = () => resolve(stop); });
  const { props, calls } = stage === 'decision' ? fixture((request, call) => call === 1 ? offer(request) : response)
    : editable(receipt => receipt.status === 'applied' ? receipt : response);
  const view = await review(props);
  if (stage === 'Undo') {
    await press('Apply changes');
    await press(undoLabel);
  }
  await view.rerender(<AdaptiveCoach {...props} visible={false} changesEnabled={false} />);
  await act(async () => { finish(); await response; });
  expect(screen.queryByTestId('screen-coach')).toBeNull();
  await view.rerender(<AdaptiveCoach {...props} plan={refreshed} />);
  expect(screen.getByText(stop.message)).toBeTruthy();
  expect(screen.queryAllByRole('button')).toHaveLength(0);
  await view.rerender(<AdaptiveCoach {...props} sessionGeneration="two" />);
  expect(screen.queryByText(stop.message)).toBeNull();
  expect(screen.getByRole('button', { name: 'Review answers', disabled: true })).toBeTruthy();
  expect(calls).toHaveLength(stage === 'decision' ? 2 : 4);
});

test('a current Apply authentication failure returns to the host with no private detail or retry', async () => {
  const { props, refresh } = editable(() => { throw new ApiError(401, 'unauthorized', 'Private detail'); });
  await review(props);
  await press('Apply changes');
  expect(props.onUnauthenticated).toHaveBeenCalledTimes(1);
  expect(screen.queryByText(/Private detail|Recheck and undo|Retry Apply/)).toBeNull();
  expect(refresh).not.toHaveBeenCalled();
});

test('a local stop wins over a pending Apply, even when its receipt arrives late', async () => {
  let finish!: () => void;
  const { props, calls, refresh } = editable(receipt => new Promise(resolve => { finish = () => resolve(receipt); }));
  await review(props);
  await press('Apply changes');
  expect(screen.getByText('Saving your plan…')).toBeTruthy();
  await report('Chest pain or pressure');
  await act(async () => { finish(); });
  expect(screen.getByText(/Call local emergency services now/)).toBeTruthy();
  expect(screen.queryAllByRole('button')).toHaveLength(0);
  expect(calls).toHaveLength(3);
  expect(refresh).not.toHaveBeenCalled();
});

test('session loss before Undo blocks dispatch and refresh after replaceAuth', async () => {
  const f = editable();
  const view = await review(f.props);
  await press('Apply changes');
  f.replaceAuth();
  await press(undoLabel);
  await view.unmount();
  expect(f.calls).toHaveLength(3);
  expect(f.refresh).not.toHaveBeenCalled();
});
