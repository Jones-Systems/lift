// Shared fixtures for the v3 onboarding renderer tests (not a test file): in-memory device stores, a synthetic
// account server with the real onboarding merge rules, and a mount helper. Nothing here touches the network;
// the Reanimated mock jumps to final values, so these tests prove structure, state and haptic counts, not feel.
import React, { type ReactElement } from 'react';
import { jest } from '@jest/globals';
import { Dimensions, Pressable, Text } from 'react-native';
import { render, screen } from '@testing-library/react-native';
import type { Account, Exercise, StoredPlan } from '../../src/api/domain';
import type { FormResources } from '../../src/api/resources';
import { ApiError } from '../../src/api/transport';
import { createCommitmentStore, createDraftStore, type OnboardingDraft, type SecureItemPort } from '../../src/features/onboarding/draft';
import { createHandoffStore } from '../../src/features/onboarding/v3/handoff';
import { OnboardingV3, type OnboardingV3Props } from '../../src/features/onboarding/v3/OnboardingV3';
import { MotionProvider } from '../../src/features/shared/motionProvider';

/** Wednesday, December 2, 2026 at local noon: three days from here spread to Wed, Fri, Sun. */
export const NOW = new Date(2026, 11, 2, 12);
export const INSTANT = '2026-12-02T10:00:00Z';
const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value));

export function memoryPort(): SecureItemPort & { items: Map<string, string> } {
  const items = new Map<string, string>();
  return {
    items,
    getItem: async key => items.get(key) ?? null,
    setItem: async (key, value) => { items.set(key, value); },
    deleteItem: async key => { items.delete(key); },
  };
}

/** A stable stand-in for SHA-256: 64 hex characters from the text. */
export async function fakeDigest(text: string): Promise<string> {
  let hash = 2166136261;
  for (const char of text) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0;
  return hash.toString(16).padStart(64, '0');
}

export const EXERCISES: Exercise[] = [
  { id: 'goblet-squat', name: 'Goblet squat', loadLabel: 'kg', retired: false, provenance: {}, requiredConstraints: [], cues: [] },
  { id: 'db-row', name: 'Dumbbell row', loadLabel: 'kg', retired: false, provenance: {}, requiredConstraints: [], cues: [] },
];

export const FIRST_PLAN: StoredPlan = {
  id: 'plan-first', name: 'Synthetic first plan', minutes: 35, revision: 0, archived: false, createdAt: INSTANT, updatedAt: INSTANT,
  items: [
    { id: 'item-1', exerciseId: 'goblet-squat', setTarget: 2, repMin: 8, repMax: 10, targetKg: 0 },
    { id: 'item-2', exerciseId: 'db-row', setTarget: 2, repMin: 8, repMax: 10, targetKg: 0 },
  ],
} as StoredPlan;

/** A plan from the source-prescription service: a duration range and exercise ids under `registeredDomain`. */
export const SOURCE_PLAN = {
  schema: 'form.source-prescription-plan/v1', id: 'plan-source', name: 'Source plan', revision: 0, archived: false,
  createdAt: INSTANT, updatedAt: INSTANT, duration: { minMinutes: 30, maxMinutes: 40 },
  items: [{ id: 'item-1', registeredDomain: { exerciseId: 'goblet-squat' } }, { id: 'item-2', registeredDomain: { exerciseId: 'unknown-move' } }],
} as unknown as StoredPlan;

type Fault = { error: ApiError; applied?: boolean };
type Op = 'account' | 'onboarding' | 'complete' | 'first' | 'plans' | 'scheduleRead' | 'scheduleWrite';

/** A synthetic account server. `faults` queues one outcome per operation; `applied` means the write landed first. */
export function fakeServer({ completed = false, plans = [] as StoredPlan[], firstPlan = 'plan' as 'plan' | 'source' | 'unavailable', name = '' } = {}) {
  const calls: unknown[][] = [];
  const faults: Partial<Record<Op, Fault[]>> = {};
  const receipts = new Map<string, unknown>();
  const holds: Partial<Record<Op, Promise<void>>> = {};
  let profile = { revision: 1, name, age: null, heightCm: null, weightKg: null, trainingBackground: null, injuryHistory: '', goals: [] as string[] } as Account['profile'];
  let preferences = {
    revision: 1, appMode: 'basic', mascot: 'scholarly', animationStyle: 'short', loadUnit: 'kg', heightUnit: 'cm', coachVoice: 'calm',
    communication: 'concise', trainingDaysPerWeek: 3, sessionMinutes: 35, equipment: [], remindersEnabled: false,
  } as unknown as Account['preferences'];
  let onboarding = { revision: 1, step: 'name', answers: {}, preferences: {}, status: completed ? 'completed' : 'draft', completedAt: completed ? INSTANT : null } as Account['onboarding'];
  const state = { plans: clone(plans), exercises: clone(EXERCISES), firstPlan };
  const account = (): Account => clone({ accountId: 'acct-1', appAccountToken: 'acct-1', profile, preferences, onboarding });
  async function fault<T>(op: Op, effect: () => T): Promise<T> {
    if (holds[op]) await holds[op];
    const injected = faults[op]?.shift();
    if (!injected) return effect();
    if (injected.applied) effect();
    throw injected.error;
  }
  const stale = () => new ApiError(409, 'stale_revision', 'Synthetic stale revision.');
  const resources = {
    account: async () => { calls.push(['GET /v1/me']); return fault('account', account); },
    plans: async () => { calls.push(['GET /v1/plans']); return fault('plans', () => ({ items: clone(state.plans) })); },
    exercises: async () => ({ items: clone(state.exercises) }),
    onboarding: async (current: Account['onboarding'], changes: { step: Account['onboarding']['step']; answers?: object; preferences?: object }) => {
      calls.push(['PATCH /v1/me/onboarding', clone({ ...changes, expectedRevision: current.revision })]);
      return fault('onboarding', () => {
        if (current.revision !== onboarding.revision) throw stale();
        onboarding = { ...onboarding, revision: onboarding.revision + 1, step: changes.step,
          answers: { ...onboarding.answers, ...changes.answers }, preferences: { ...onboarding.preferences, ...changes.preferences } };
        return clone(onboarding);
      });
    },
    completeOnboarding: async (current: Account['onboarding'], key: string) => {
      calls.push(['POST /v1/me/onboarding/complete', current.revision, key]);
      return fault('complete', () => {
        if (receipts.has(key)) return clone(receipts.get(key)) as Account['onboarding'];
        if (current.revision !== onboarding.revision) throw stale();
        if (onboarding.status === 'completed') throw new ApiError(409, 'onboarding_completed', 'Synthetic completed.');
        profile = { ...profile, ...onboarding.answers, revision: profile.revision + 1 } as Account['profile'];
        preferences = { ...preferences, ...onboarding.preferences, revision: preferences.revision + 1 } as Account['preferences'];
        onboarding = { ...onboarding, revision: onboarding.revision + 1, step: 'review', status: 'completed', completedAt: INSTANT };
        receipts.set(key, clone(onboarding));
        return clone(onboarding);
      });
    },
  };
  const storedFirstPlanCommand = async (confirmation: { profileRevision: number; preferencesRevision: number }, key: string) => {
    calls.push(['POST /v1/plans/first', clone(confirmation), key]);
    return fault('first', () => {
      if (state.firstPlan === 'unavailable') throw new ApiError(501, 'first_plan_unavailable', 'Synthetic unavailable.');
      if (receipts.has(key)) return clone(receipts.get(key)) as { plan: StoredPlan; provenance: object };
      if (confirmation.profileRevision !== profile.revision || confirmation.preferencesRevision !== preferences.revision) throw stale();
      const plan = clone(state.firstPlan === 'source' ? SOURCE_PLAN : FIRST_PLAN);
      const receipt = { plan, provenance: { schema: 'form.first-plan-provenance/v1', contextKey: 'synthetic-context', selectedCandidateId: 'candidate-1',
        profileRevision: confirmation.profileRevision, preferencesRevision: confirmation.preferencesRevision, sources: [], candidates: [] } };
      state.plans.push(plan);
      receipts.set(key, receipt);
      return clone(receipt);
    }) as Promise<never>;
  };
  const schedule = {
    revision: 0,
    current: async () => { calls.push(['GET /v1/schedule']); return fault('scheduleRead', () => ({ revision: schedule.revision, zone: 'Etc/UTC' })); },
    saveTemplate: async (current: { revision: number; zone: string }, template: unknown[]) => {
      calls.push(['PUT /v1/schedule/template', current.revision, clone(template)]);
      return fault('scheduleWrite', () => {
        if (current.revision !== schedule.revision) throw stale();
        schedule.revision += 1;
        return { revision: schedule.revision, zone: current.zone, template };
      });
    },
  };
  /** Holds an operation until the returned function is called. */
  const hold = (op: Op) => {
    let release!: () => void;
    holds[op] = new Promise<void>(resolve => { release = () => { delete holds[op]; resolve(); }; });
    return release;
  };
  return {
    calls, faults, schedule, state, storedFirstPlanCommand, account, hold,
    resources: resources as unknown as FormResources,
    names: () => calls.map(call => String(call[0])),
  };
}
export type Server = ReturnType<typeof fakeServer>;

/** Deterministic command keys: key-1, key-2, ... */
export function keySource() {
  let n = 0;
  return () => `key-${++n}`;
}

export function stores() {
  const port = memoryPort();
  const clock = () => NOW.getTime();
  return {
    port,
    drafts: createDraftStore(port, clock),
    commitments: createCommitmentStore(port),
    handoffs: createHandoffStore(port, clock, fakeDigest),
  };
}

function SaveStub({ onBack, prefillName }: { onBack: () => void; prefillName?: string }) {
  return (
    <>
      <Text testID="save-stub">{`Save ${prefillName ?? ''}`}</Text>
      <Pressable testID="save-back" onPress={onBack}><Text>Back</Text></Pressable>
    </>
  );
}

export type MountOptions = Partial<OnboardingV3Props> & {
  reduceMotion?: boolean; wrap?: (children: ReactElement) => ReactElement;
  /** The system text scale. Jest's own default is 2 (Large); these tests default to 1 (Standard). */
  fontScale?: number;
  /** Saved to the device draft store before the flow mounts. */
  seed?: OnboardingDraft;
};

/** Mounts the flow with fresh in-memory stores and jest.fn callbacks, and waits for the first screen. */
export async function mountFlow(options: MountOptions = {}) {
  const { reduceMotion = false, wrap, seed, fontScale = 1, ...overrides } = options;
  const metrics = { width: 402, height: 874, scale: 3, fontScale };
  jest.spyOn(Dimensions, 'get').mockImplementation(() => metrics as ReturnType<typeof Dimensions.get>);
  const device = stores();
  if (seed) await device.drafts.save(seed);
  const callbacks = { onDone: jest.fn(), onSignInInstead: jest.fn(), onUnauthenticated: jest.fn(), onAccount: jest.fn() };
  const props: OnboardingV3Props = {
    mode: 'fresh', account: null, resources: null, isCurrentSession: () => true,
    drafts: device.drafts, commitments: device.commitments, handoffs: device.handoffs,
    now: () => NOW, locale: 'en-GB', newKey: keySource(),
    renderSave: ({ onBack, prefillName }) => <SaveStub onBack={onBack} prefillName={prefillName} />,
    ...callbacks, ...overrides,
  };
  const tree = (
    <MotionProvider reduceMotion={reduceMotion}>
      <OnboardingV3 {...props} />
    </MotionProvider>
  );
  const view = await render(wrap ? wrap(tree) : tree);
  return { props, device, view, ...callbacks };
}

export const byId = (id: string) => screen.getByTestId(id);
export const maybeId = (id: string) => screen.queryByTestId(id);

/** A complete draft at `screen`: every question answered, three workouts of 35 minutes on Wed, Fri and Sun. */
export function draftAt(screen: OnboardingDraft['screen'], extra: Partial<OnboardingDraft> = {}): OnboardingDraft {
  return {
    version: 1, updatedAt: NOW.toISOString(), screen,
    answers: { name: 'Rowan', goals: ['stronger'], trainingBackground: 'returning', injury: { areas: ['knee'], worsening: 'no', skipped: false } },
    preferences: { equipment: ['dumbbells'], trainingDaysPerWeek: 3, sessionMinutes: 35, heightUnit: 'cm', loadUnit: 'kg' },
    weekdays: [3, 5, 7],
    ...extra,
  };
}
