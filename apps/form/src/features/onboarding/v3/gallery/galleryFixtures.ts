// Synthetic fixtures for the Onboarding v3 gallery page (`?gallery=1&page=onboarding-v3`). Nothing here imports
// `react-native`, and nothing reaches a network, a Keychain or a real account: the device stores are in-memory
// ports, the "server" is a closure over plain objects with the real onboarding merge rules (receipts by key,
// stale revisions), and the AuthFlow transport's `fetch` always throws.
//
// This mirrors `tests/renderer/onboarding-v3-harness.tsx` (`fakeServer`, `stores`, `draftAt`) without jest. That
// harness is deliberately left alone; converging it onto `createGalleryServer` is a follow-up (D5 §6.5).
import type { Account, Capabilities, Exercise, PlanItem, StoredPlan, StoredWorkoutSession } from '../../../../api/domain';
import { FormResources } from '../../../../api/resources';
import { ApiError, FormTransport } from '../../../../api/transport';
import type { ScheduleTemplatePort, StoredFirstPlanCommand } from '../../commit';
import { createCommitmentStore, createDraftStore, type CommitmentStore, type DraftStore, type OnboardingDraft, type SecureItemPort } from '../../draft';
import type { OnboardingScreenV2, Weekday } from '../../flow';
import type { FirstWorkoutPort } from '../firstWorkout';
import { createHandoffStore, type HandoffStore } from '../handoff';
import { blankDraft } from '../route';

/** Wednesday, December 2, 2026 at local noon: three days from here spread to Wed, Fri and Sun. */
export const GALLERY_NOW = new Date(2026, 11, 2, 12);
/** How long every synthetic server call takes when the pace is `staged`, so Building's rows are visible. */
export const GALLERY_STAGE_MS = 900;
const AT = '2026-12-02T10:00:00.000Z';
const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

/* ---------------- what the gallery offers ---------------- */

/** The Screen chips. `unavailable` and `existing` are Ready's other two exits, which the flow reaches through Building. */
export const GALLERY_SCREENS = [
  { id: 'welcome', label: 'Welcome' },
  { id: 'try', label: 'Try' },
  { id: 'name', label: 'Name' },
  { id: 'goals', label: 'Goals' },
  { id: 'experience', label: 'Experience' },
  { id: 'equipment', label: 'Equipment' },
  { id: 'days', label: 'Days' },
  { id: 'length', label: 'Length' },
  { id: 'body', label: 'Body' },
  { id: 'work-around', label: 'Work around' },
  { id: 'work-around-check', label: 'Check' },
  { id: 'work-around-pause', label: 'Pause' },
  { id: 'week', label: 'Week' },
  { id: 'commit', label: 'Commit' },
  { id: 'save', label: 'Save' },
  { id: 'building', label: 'Building' },
  { id: 'ready', label: 'Ready' },
  { id: 'unavailable', label: 'Unavailable' },
  { id: 'existing', label: 'Existing plan' },
] as const;
export type GalleryScreen = (typeof GALLERY_SCREENS)[number]['id'];

/** The synthetic server's plan result. `unknown` loses the first schedule write so one Building row can't be confirmed. */
export type GalleryOutcome = 'plan' | 'source' | 'unavailable' | 'unknown' | 'existing';
export type GalleryPace = 'staged' | 'instant';
/**
 * What Ready's Start does against the synthetic server. `unknown` loses the first call (the same key then works),
 * `failed` refuses the first key (a new key then works), `conflict` says the plan was archived, and `off` offers no
 * Start at all (Ready then shows Go to Today only).
 */
export type GalleryStart = 'ok' | 'unknown' | 'failed' | 'conflict' | 'off';

/** How a Screen chip mounts the flow (D5 §6.4). Pure, so the table can be read and tested on its own. */
export type GalleryMount = {
  identity: 'guest' | 'signed-in';
  /** The screen the device draft is saved at, or null for no draft at all (Welcome). */
  draftScreen: OnboardingScreenV2 | null;
  outcome: GalleryOutcome;
  pace: GalleryPace;
};

export function galleryMountFor(screen: GalleryScreen, controls: { plan: GalleryOutcome; pace: GalleryPace }): GalleryMount {
  switch (screen) {
    case 'welcome': return { identity: 'guest', draftScreen: null, outcome: controls.plan, pace: controls.pace };
    case 'building': return { identity: 'signed-in', draftScreen: 'building', outcome: controls.plan, pace: controls.pace };
    case 'ready': return { identity: 'signed-in', draftScreen: 'building', outcome: controls.plan === 'source' ? 'source' : 'plan', pace: 'instant' };
    case 'unavailable': return { identity: 'signed-in', draftScreen: 'building', outcome: 'unavailable', pace: 'instant' };
    case 'existing': return { identity: 'signed-in', draftScreen: 'building', outcome: 'existing', pace: 'instant' };
    default: return { identity: 'guest', draftScreen: screen, outcome: controls.plan, pace: controls.pace };
  }
}

/* ---------------- device stores ---------------- */

export function memoryPort(): SecureItemPort & { items: Map<string, string> } {
  const items = new Map<string, string>();
  return {
    items,
    getItem: async key => items.get(key) ?? null,
    setItem: async (key, value) => { items.set(key, value); },
    deleteItem: async key => { items.delete(key); },
  };
}

/** A stable stand-in for SHA-256: 64 hex characters from the text (FNV-1a), so web needs no expo-crypto. */
export async function standInDigest(text: string): Promise<string> {
  let hash = 2166136261;
  for (const char of text) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0;
  return hash.toString(16).padStart(64, '0');
}

export type GalleryStores = { port: SecureItemPort & { items: Map<string, string> }; drafts: DraftStore; commitments: CommitmentStore; handoffs: HandoffStore };

/** Whether the device draft can be written: `fails` shows the flow's "progress not saved" line. */
export type GalleryStorage = 'ok' | 'fails';

/** The same draft store, except every save is refused (as a full or locked keychain would). Loads still work. */
export function unsavableDrafts(drafts: DraftStore): DraftStore {
  return { ...drafts, save: async () => { throw new Error('gallery_storage_unavailable'); } };
}

/** In-memory device stores on the gallery clock. They live only as long as the gallery page. */
export function galleryStores(): GalleryStores {
  const port = memoryPort();
  const clock = () => GALLERY_NOW.getTime();
  return { port, drafts: createDraftStore(port, clock), commitments: createCommitmentStore(port), handoffs: createHandoffStore(port, clock, standInDigest) };
}

/**
 * A complete synthetic device draft saved at `screen`: Rowan, two goals, some training, three 35-minute workouts on
 * Wed, Fri and Sun, body numbers and a sore knee. Welcome and Try carry no answers. Only values `sanitizeDraft` keeps.
 */
export function galleryDraftAt(screen: OnboardingScreenV2): OnboardingDraft {
  const blank = blankDraft(GALLERY_NOW);
  if (screen === 'welcome' || screen === 'try') return { ...blank, screen };
  const worsening = screen === 'work-around-check' ? null : screen === 'work-around-pause' ? 'yes' : 'no';
  return {
    ...blank,
    screen,
    answers: {
      name: 'Rowan', goals: ['less-pain', 'stronger'], trainingBackground: 'returning',
      age: 34, heightCm: 170, weightKg: 70,
      injury: { areas: ['knee'], worsening, skipped: false },
    },
    preferences: { equipment: ['dumbbells', 'barbell'], trainingDaysPerWeek: 3, sessionMinutes: 35 },
    weekdays: [3, 5, 7] as Weekday[],
  };
}

/* ---------------- the plans ---------------- */

const exercise = (id: string, name: string): Exercise => ({ id, name, loadLabel: 'kg', retired: false, provenance: {}, requiredConstraints: [], cues: [] });

/** Six movements, so Ready lists five and then "and 1 more". */
export const GALLERY_EXERCISES: readonly Exercise[] = [
  exercise('goblet-squat', 'Goblet squat'),
  exercise('db-row', 'Dumbbell row'),
  exercise('romanian-deadlift', 'Romanian deadlift'),
  exercise('split-squat', 'Split squat'),
  exercise('push-up', 'Push-up'),
  exercise('dead-bug', 'Dead bug'),
];

const planItem = (position: number, exerciseId: string, repMin: number, repMax: number): PlanItem => (
  { id: `gallery-item-${position + 1}`, exerciseId, setTarget: 3, repMin, repMax, targetKg: 0 }
);

export const GALLERY_PLAN: StoredPlan = {
  id: 'gallery-plan', name: 'Full body A', minutes: 35, revision: 0, archived: false, createdAt: AT, updatedAt: AT,
  items: GALLERY_EXERCISES.map((item, position) => planItem(position, item.id, 8, 12)),
};

/**
 * A plan from the source-prescription service: a duration range and exercise ids under `registeredDomain`. One id
 * is not in the catalog, so Ready counts it in "and n more" without naming it. Ready reads only the name, the
 * duration and the exercise ids, so the rest of each item is left out.
 */
export const GALLERY_SOURCE_PLAN = {
  schema: 'form.source-prescription-plan/v1', id: 'gallery-source-plan', name: 'Full body A', revision: 0, archived: false,
  createdAt: AT, updatedAt: AT, origin: { kind: 'form-adaptation', id: 'gallery', revision: '1' },
  duration: { kind: 'estimated-range', minMinutes: 30, maxMinutes: 40 },
  items: ['goblet-squat', 'db-row', 'romanian-deadlift', 'split-squat', 'gallery-unlisted-move']
    .map((exerciseId, position) => ({ id: `gallery-source-item-${position + 1}`, registeredDomain: { exerciseId } })),
} as unknown as StoredPlan;

/* ---------------- the synthetic server ---------------- */

/**
 * A synthetic account server with the real onboarding merge rules: a patch needs the current revision, a
 * completion or first-plan command with a key it has seen returns the same receipt, and a stale revision is a 409.
 * Every call first waits `GALLERY_STAGE_MS` when the pace is `staged`. `dispose()` drops the calls still waiting.
 */
export function createGalleryServer({ outcome, pace, start = 'ok' }: { outcome: GalleryOutcome; pace: GalleryPace; start?: GalleryStart }) {
  const delay = pace === 'staged' ? GALLERY_STAGE_MS : 0;
  const waiting = new Set<ReturnType<typeof setTimeout>>();
  const settle = (): Promise<void> => delay > 0
    ? new Promise<void>(resolve => { const id = setTimeout(() => { waiting.delete(id); resolve(); }, delay); waiting.add(id); })
    : Promise.resolve();
  const calls: string[] = [];
  const receipts = new Map<string, unknown>();
  const existing = outcome === 'existing';
  let loseFirstScheduleWrite = outcome === 'unknown';

  let profile: Account['profile'] = {
    revision: 1, name: 'Rowan', age: null, heightCm: null, weightKg: null, trainingBackground: null, injuryHistory: '', goals: [],
  };
  let preferences: Account['preferences'] = {
    revision: 1, appMode: 'basic', mascot: 'scholarly', animationStyle: 'short', loadUnit: 'kg', heightUnit: 'cm', coachVoice: 'calm',
    communication: 'concise', trainingDaysPerWeek: 3, sessionMinutes: 35, equipment: [], remindersEnabled: false,
  };
  let onboarding: Account['onboarding'] = {
    revision: 1, step: 'name', answers: {}, preferences: {}, status: existing ? 'completed' : 'draft', completedAt: existing ? AT : null,
  };
  const state = { plans: existing ? [clone(GALLERY_PLAN)] : [] as StoredPlan[] };
  const account = (): Account => clone({ accountId: 'gallery-account', appAccountToken: 'gallery-account', profile, preferences, onboarding });
  const stale = () => new ApiError(409, 'stale_revision', 'Gallery: stale revision.');
  const log = (call: string) => { calls.push(call); };

  const resources = {
    account: async () => { await settle(); log('GET /v1/me'); return account(); },
    plans: async () => { await settle(); log('GET /v1/plans'); return { items: clone(state.plans) }; },
    exercises: async () => { await settle(); log('GET /v1/exercises'); return { items: clone([...GALLERY_EXERCISES]) }; },
    onboarding: async (current: Account['onboarding'], changes: { step: Account['onboarding']['step']; answers?: object; preferences?: object }) => {
      await settle(); log('PATCH /v1/me/onboarding');
      if (current.revision !== onboarding.revision) throw stale();
      onboarding = {
        ...onboarding, revision: onboarding.revision + 1, step: changes.step,
        answers: { ...onboarding.answers, ...changes.answers }, preferences: { ...onboarding.preferences, ...changes.preferences },
      };
      return clone(onboarding);
    },
    completeOnboarding: async (current: Account['onboarding'], key: string) => {
      await settle(); log('POST /v1/me/onboarding/complete');
      if (receipts.has(key)) return clone(receipts.get(key)) as Account['onboarding'];
      if (current.revision !== onboarding.revision) throw stale();
      if (onboarding.status === 'completed') throw new ApiError(409, 'onboarding_completed', 'Gallery: already completed.');
      profile = { ...profile, ...onboarding.answers, revision: profile.revision + 1 };
      preferences = { ...preferences, ...onboarding.preferences, revision: preferences.revision + 1 };
      onboarding = { ...onboarding, revision: onboarding.revision + 1, step: 'review', status: 'completed', completedAt: AT };
      receipts.set(key, clone(onboarding));
      return clone(onboarding);
    },
  };

  const storedFirstPlanCommand = async (confirmation: { profileRevision: number; preferencesRevision: number }, key: string) => {
    await settle(); log('POST /v1/plans/first');
    if (outcome === 'unavailable') throw new ApiError(501, 'first_plan_unavailable', 'Gallery: first plans are unavailable.');
    if (receipts.has(key)) return clone(receipts.get(key));
    if (confirmation.profileRevision !== profile.revision || confirmation.preferencesRevision !== preferences.revision) throw stale();
    const plan = clone(outcome === 'source' ? GALLERY_SOURCE_PLAN : GALLERY_PLAN);
    const receipt = {
      plan,
      provenance: {
        schema: 'form.first-plan-provenance/v1', contextKey: 'gallery-context', selectedCandidateId: 'candidate-1',
        profileRevision: confirmation.profileRevision, preferencesRevision: confirmation.preferencesRevision, sources: [], candidates: [],
      },
    };
    state.plans.push(plan);
    receipts.set(key, receipt);
    return clone(receipt);
  };

  const schedule: ScheduleTemplatePort & { revision: number } = {
    revision: 0,
    current: async () => { await settle(); log('GET /v1/schedule'); return { revision: schedule.revision, zone: 'Etc/UTC' }; },
    saveTemplate: async (current, template) => {
      await settle(); log('PUT /v1/schedule/template');
      // The connection drops before the write lands: Building says it can't confirm the row, and Check again succeeds.
      if (loseFirstScheduleWrite) { loseFirstScheduleWrite = false; throw new ApiError(0, 'network_unavailable', 'Gallery: connection lost.', true); }
      if (current.revision !== schedule.revision) throw stale();
      schedule.revision += 1;
      return { revision: schedule.revision, zone: current.zone, template };
    },
  };

  // Ready's Start (D5 §6.5): the same pace as every other call, and the scenario the Start chip chose.
  let started = 0;
  let lostFirstStart = start === 'unknown';
  let refusedKey: string | null = null;
  const firstWorkout: FirstWorkoutPort | undefined = start === 'off' ? undefined : {
    canStart: plan => !plan.archived,
    start: async (plan, key) => {
      await settle(); log(`POST /v1/workout-sessions · ${key}`);
      if (start === 'conflict') throw new ApiError(409, 'plan_archived', 'Gallery: archived.');
      if (lostFirstStart) { lostFirstStart = false; throw new ApiError(0, 'network_unavailable', 'Gallery: connection lost.', true); }
      if (start === 'failed') {
        // The first key is refused outright; a new key is a new attempt and goes through.
        refusedKey ??= key;
        if (key === refusedKey) throw new ApiError(503, 'server_unavailable', 'Gallery: the server is unavailable.');
      }
      started += 1;
      return galleryWorkoutSession(plan, `gallery-session-${started}`);
    },
  };

  return {
    calls, schedule, state, account, firstWorkout,
    resources: resources as unknown as FormResources,
    storedFirstPlanCommand: storedFirstPlanCommand as unknown as StoredFirstPlanCommand,
    dispose: () => { for (const id of waiting) clearTimeout(id); waiting.clear(); },
  };
}
export type GalleryServer = ReturnType<typeof createGalleryServer>;

/**
 * An active session for a plan the synthetic server just started: no sets yet, one occurrence per item. A source plan
 * has a different item shape, so its occurrences are left out; the gallery stand-in reads only the plan name.
 */
export function galleryWorkoutSession(plan: StoredPlan, id: string): StoredWorkoutSession {
  const legacy = !('schema' in plan);
  return clone({
    id, planId: plan.id, planRevision: plan.revision, revision: 1, status: 'active', planSnapshot: plan,
    occurrences: legacy ? plan.items.map((item, position) => ({ id: `${id}-occurrence-${position + 1}`, itemId: item.id, exerciseId: item.exerciseId, position, target: item })) : [],
    sets: [], startedAt: AT, completedAt: null,
  }) as unknown as StoredWorkoutSession;
}

/* ---------------- sign-in (Save) ---------------- */

/** Resources for the real AuthFlow on Save: no stored session, and a `fetch` that always throws. Nothing leaves the page. */
export function galleryAuthResources(): FormResources {
  return new FormResources(new FormTransport('https://form.gallery.invalid', {
    async load() { return null; },
    async save() { throw new Error('Gallery: sessions are never saved.'); },
    async clear() { /* nothing is stored */ },
  }, async () => { throw new Error('Gallery: sign-in is not available.'); }));
}

/** What the server says it offers: email sign-in on the allowlist, everything else off (as `auth-variants.test.tsx`). */
export const GALLERY_CAPABILITIES: Capabilities = {
  authentication: {
    emailPassword: { status: 'configured', registration: 'allowlist', passwordRecovery: 'unconfigured' },
    google: { status: 'unconfigured' }, apple: { status: 'unconfigured' }, phone: { status: 'unconfigured' },
    session: { transport: 'bearer', expiresInSeconds: 3600 },
  },
  transcription: { grok: { status: 'unconfigured' }, appleOnDevice: { status: 'unconfigured' } },
  purchases: { apple: { status: 'unconfigured' }, chargesEnabled: false },
  promos: { status: 'unconfigured', chargesEnabled: false },
};
