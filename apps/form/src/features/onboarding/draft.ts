// Account-last onboarding on the device (iface.onboarding-draft.001): one draft snapshot, the four-week
// commitment and a local step recorder. Both items are this-device-only secure-store entries behind a port.
// Nothing here is sent anywhere. Free-text notes are never stored; they live in memory as `DraftNotes`.
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { AREAS, DAYS, EQUIPMENT, EXPERIENCE, GOALS, MAX_GOALS, MINUTES, TEXT_LIMITS, type InjuryArea } from './model';
import { isOnboardingScreen, screenIndex, type OnboardingScreenV2, type SessionMinutes, type TrainingDays, type Weekday } from './flow';

export type DraftInjury = { areas: InjuryArea[]; worsening: 'no' | 'yes' | 'unsure' | null; skipped: boolean };
export type DraftAnswers = {
  name?: string; goals?: string[]; trainingBackground?: 'new' | 'returning' | 'regular' | null;
  age?: number | null; heightCm?: number | null; weightKg?: number | null; injury?: DraftInjury;
};
export type DraftPreferences = {
  equipment?: string[]; trainingDaysPerWeek?: TrainingDays; sessionMinutes?: SessionMinutes;
  heightUnit?: 'cm' | 'ft-in'; loadUnit?: 'kg' | 'lb';
};
/** What the local recorder keeps: no answers and no identifier. */
export type StepMetrics = {
  furthest: OnboardingScreenV2 | null;
  skipped: OnboardingScreenV2[];
  seconds: Partial<Record<OnboardingScreenV2, number>>;
};
export type OnboardingDraft = {
  version: 1;
  /** ISO instant, stamped by the store on save. A snapshot older than seven days is ignored. */
  updatedAt: string;
  /** Where to resume. */
  screen: OnboardingScreenV2;
  answers: DraftAnswers;
  preferences: DraftPreferences;
  /** 1..7, Monday is 1; as many as trainingDaysPerWeek once chosen. */
  weekdays?: Weekday[];
  metrics?: StepMetrics;
};
/** Memory only, never stored. */
export type DraftNotes = { trainingContext?: string; injury?: string };
/** Device only, never sent to the server. `startedOn` is a local calendar date (YYYY-MM-DD). */
export type Commitment = { daysPerWeek: number; weeks: 4; startedOn: string };

export interface DraftStore { load(): Promise<OnboardingDraft | null>; save(d: OnboardingDraft): Promise<void>; clear(): Promise<void>; }
export interface CommitmentStore { load(): Promise<Commitment | null>; save(c: Commitment): Promise<void>; clear(): Promise<void>; }
export interface FlowMetrics {
  stepViewed(step: OnboardingScreenV2): void;
  stepLeft(step: OnboardingScreenV2, how: 'next' | 'back' | 'skip'): void;
  flowFinished(): void;
}

/** The secure-store operations the stores need. Tests pass a fake. */
export interface SecureItemPort {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  deleteItem(key: string): Promise<void>;
}

export const DRAFT_KEY = 'form.onboarding.draft.v1';
export const COMMITMENT_KEY = 'form.onboarding.commitment.v1';
/** The snapshot stays under two kilobytes of UTF-8 JSON. */
export const DRAFT_MAX_BYTES = 2047;
export const DRAFT_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
/** A snapshot dated further ahead than this is treated as a clock problem and discarded. */
const FUTURE_TOLERANCE_MS = 24 * 60 * 60 * 1000;
const MAX_STEP_SECONDS = 86_400;
export const COMMITMENT_WEEKS = 4;

const ONE_DEVICE = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
const webItems = new Map<string, string>();
const askFirst = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = true; };
/** Closing the page empties webItems, so the browser asks first while a workout change is still unsent. */
function guardUnsent(): void {
  if (typeof window === 'undefined' || !window.addEventListener) return;
  if ([...webItems.keys()].some(key => key.startsWith('form.workout.pending-sets.'))) window.addEventListener('beforeunload', askFirst);
  else window.removeEventListener('beforeunload', askFirst);
}
/**
 * This app's Keychain, readable on this device only and not restored from a backup onto another phone.
 * The browser reference build keeps the items in memory, like the session.
 */
export const deviceSecureItems: SecureItemPort = {
  getItem: async key => Platform.OS === 'web' ? webItems.get(key) ?? null : SecureStore.getItemAsync(key, ONE_DEVICE),
  setItem: async (key, value) => {
    if (Platform.OS === 'web') { webItems.set(key, value); guardUnsent(); }
    else await SecureStore.setItemAsync(key, value, ONE_DEVICE);
  },
  deleteItem: async key => {
    if (Platform.OS === 'web') { webItems.delete(key); guardUnsent(); }
    else await SecureStore.deleteItemAsync(key, ONE_DEVICE);
  },
};

/* ---------------- draft ---------------- */

export function createDraftStore(port: SecureItemPort = deviceSecureItems, clock: () => number = Date.now): DraftStore {
  return {
    async load() {
      let text: string | null;
      try { text = await port.getItem(DRAFT_KEY); } catch { return null; }
      if (text === null) return null;
      const draft = parseJson(text, sanitizeDraft);
      const age = draft ? clock() - Date.parse(draft.updatedAt) : NaN;
      if (draft && age <= DRAFT_MAX_AGE_MS && age >= -FUTURE_TOLERANCE_MS) return draft;
      await port.deleteItem(DRAFT_KEY).catch(() => undefined);
      return null;
    },
    async save(input) {
      const draft = sanitizeDraft({ ...input, updatedAt: new Date(clock()).toISOString() });
      if (!draft) throw new TypeError('onboarding_draft_invalid');
      await port.setItem(DRAFT_KEY, encodeDraft(draft));
    },
    clear: () => port.deleteItem(DRAFT_KEY),
  };
}

/** The exact stored text. Recorder values are the first thing given up if the snapshot would be too large. */
export function encodeDraft(draft: OnboardingDraft): string {
  let text = JSON.stringify(draft);
  if (utf8Length(text) > DRAFT_MAX_BYTES && draft.metrics) {
    const { metrics: _metrics, ...rest } = draft;
    text = JSON.stringify(rest);
  }
  if (utf8Length(text) > DRAFT_MAX_BYTES) throw new RangeError('onboarding_draft_too_large');
  return text;
}

const GOAL_KEYS = new Set<string>(GOALS.map(g => g.key));
const EQUIPMENT_KEYS = new Set<string>(EQUIPMENT.map(e => e.key));
const AREA_KEYS = new Set<string>(AREAS.map(a => a.key));
const EXPERIENCE_VALUES = new Set<string>(EXPERIENCE.map(e => e.value));

/**
 * Rebuilds a draft from known structured fields only. Unknown keys (a note, an identifier, anything else) are
 * dropped, and a field with an invalid value is left out. Returns null when the envelope itself is invalid.
 */
export function sanitizeDraft(value: unknown): OnboardingDraft | null {
  const row = plain(value);
  if (!row || row.version !== 1 || !isInstant(row.updatedAt) || !isOnboardingScreen(row.screen)) return null;
  const draft: OnboardingDraft = { version: 1, updatedAt: row.updatedAt, screen: row.screen, answers: {}, preferences: {} };
  const answers = plain(row.answers) ?? {};
  if (typeof answers.name === 'string' && answers.name.length <= TEXT_LIMITS.name) draft.answers.name = answers.name;
  const goals = keyList(answers.goals, GOAL_KEYS, MAX_GOALS);
  if (goals) draft.answers.goals = goals;
  if (answers.trainingBackground === null || EXPERIENCE_VALUES.has(answers.trainingBackground as string)) {
    draft.answers.trainingBackground = answers.trainingBackground as DraftAnswers['trainingBackground'];
  }
  const age = bounded(answers.age, 13, 120, true), height = bounded(answers.heightCm, 50, 260), weight = bounded(answers.weightKg, 15, 500);
  if (age !== undefined) draft.answers.age = age;
  if (height !== undefined) draft.answers.heightCm = height;
  if (weight !== undefined) draft.answers.weightKg = weight;
  const injury = plain(answers.injury);
  const areas = injury ? keyList(injury.areas, AREA_KEYS, AREAS.length, true) : undefined;
  if (injury && areas && typeof injury.skipped === 'boolean' &&
    (injury.worsening === null || injury.worsening === 'no' || injury.worsening === 'yes' || injury.worsening === 'unsure')) {
    draft.answers.injury = { areas: areas as InjuryArea[], worsening: injury.worsening, skipped: injury.skipped };
  }
  const prefs = plain(row.preferences) ?? {};
  const equipment = keyList(prefs.equipment, EQUIPMENT_KEYS, EQUIPMENT.length);
  if (equipment) draft.preferences.equipment = equipment;
  if ((DAYS as readonly unknown[]).includes(prefs.trainingDaysPerWeek)) draft.preferences.trainingDaysPerWeek = prefs.trainingDaysPerWeek as TrainingDays;
  if ((MINUTES as readonly unknown[]).includes(prefs.sessionMinutes)) draft.preferences.sessionMinutes = prefs.sessionMinutes as SessionMinutes;
  if (prefs.heightUnit === 'cm' || prefs.heightUnit === 'ft-in') draft.preferences.heightUnit = prefs.heightUnit;
  if (prefs.loadUnit === 'kg' || prefs.loadUnit === 'lb') draft.preferences.loadUnit = prefs.loadUnit;
  if (Array.isArray(row.weekdays) && row.weekdays.length <= 7 && new Set(row.weekdays).size === row.weekdays.length &&
    row.weekdays.every(day => Number.isInteger(day) && day >= 1 && day <= 7)) {
    draft.weekdays = [...(row.weekdays as Weekday[])].sort((a, b) => a - b);
  }
  const metrics = sanitizeMetrics(row.metrics);
  if (metrics) draft.metrics = metrics;
  return draft;
}

function sanitizeMetrics(value: unknown): StepMetrics | null {
  const row = plain(value);
  if (!row) return null;
  const furthest = row.furthest === null ? null : isOnboardingScreen(row.furthest) ? row.furthest : undefined;
  const skipped = Array.isArray(row.skipped) ? [...new Set(row.skipped.filter(isOnboardingScreen))] : [];
  const seconds: StepMetrics['seconds'] = {};
  for (const [step, count] of Object.entries(plain(row.seconds) ?? {})) {
    if (isOnboardingScreen(step) && Number.isSafeInteger(count) && (count as number) >= 0) seconds[step] = Math.min(count as number, MAX_STEP_SECONDS);
  }
  return furthest === undefined ? null : { furthest, skipped, seconds };
}

/* ---------------- commitment ---------------- */

export function createCommitmentStore(port: SecureItemPort = deviceSecureItems): CommitmentStore {
  return {
    async load() {
      let text: string | null;
      try { text = await port.getItem(COMMITMENT_KEY); } catch { return null; }
      if (text === null) return null;
      const commitment = parseJson(text, parseCommitment);
      if (commitment) return commitment;
      await port.deleteItem(COMMITMENT_KEY).catch(() => undefined);
      return null;
    },
    async save(input) {
      const commitment = parseCommitment(input);
      if (!commitment) throw new TypeError('onboarding_commitment_invalid');
      await port.setItem(COMMITMENT_KEY, JSON.stringify(commitment));
    },
    clear: () => port.deleteItem(COMMITMENT_KEY),
  };
}

export function parseCommitment(value: unknown): Commitment | null {
  const row = plain(value);
  if (!row || !(DAYS as readonly unknown[]).includes(row.daysPerWeek) || row.weeks !== COMMITMENT_WEEKS || !isCivilDate(row.startedOn)) return null;
  return { daysPerWeek: row.daysPerWeek as number, weeks: COMMITMENT_WEEKS, startedOn: row.startedOn };
}

export function makeCommitment(daysPerWeek: TrainingDays, today: Date = new Date()): Commitment {
  return { daysPerWeek, weeks: COMMITMENT_WEEKS, startedOn: localDate(today) };
}

/** Week 1 to 4 of the commitment on `today` (a local date or YYYY-MM-DD), or null before it starts and once it has passed. */
export function weekOf(commitment: Commitment, today: Date | string = new Date()): 1 | 2 | 3 | 4 | null {
  const day = typeof today === 'string' ? today : localDate(today);
  if (!isCivilDate(day) || !isCivilDate(commitment.startedOn)) return null;
  const days = civilDay(day) - civilDay(commitment.startedOn);
  if (days < 0) return null;
  const week = Math.floor(days / 7) + 1;
  return week <= commitment.weeks ? week as 1 | 2 | 3 | 4 : null;
}

/** The device's local calendar date as YYYY-MM-DD. */
export function localDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/* ---------------- sign-out and deletion ---------------- */

/** Sign-out and the account-deletion sweep leave no draft or commitment behind. Both are attempted. */
export async function clearOnboardingDeviceState(stores: { drafts: DraftStore; commitments: CommitmentStore }): Promise<void> {
  const results = await Promise.allSettled([stores.drafts.clear(), stores.commitments.clear()]);
  const failed = results.find((r): r is PromiseRejectedResult => r.status === 'rejected');
  if (failed) throw failed.reason;
}

/* ---------------- local step recorder ---------------- */

export type FlowRecorder = FlowMetrics & { snapshot(): StepMetrics };

/**
 * The default `FlowMetrics`: the furthest step reached, which steps were last left by Skip, and whole seconds
 * spent on each step. It keeps no answer and no identifier and sends nothing; the shell stores `snapshot()`
 * in the draft.
 */
export function createFlowRecorder(initial?: StepMetrics | null, clock: () => number = Date.now): FlowRecorder {
  const start = sanitizeMetrics(initial) ?? { furthest: null, skipped: [], seconds: {} };
  let furthest = start.furthest;
  const skipped = new Set(start.skipped);
  const seconds: StepMetrics['seconds'] = { ...start.seconds };
  let open: { step: OnboardingScreenV2; since: number } | null = null;
  const close = () => {
    if (!open) return;
    const spent = Math.max(0, Math.floor((clock() - open.since) / 1000));
    seconds[open.step] = Math.min((seconds[open.step] ?? 0) + spent, MAX_STEP_SECONDS);
    open = null;
  };
  return {
    stepViewed(step) {
      if (!isOnboardingScreen(step)) return;
      close();
      open = { step, since: clock() };
      if (furthest === null || screenIndex(step) > screenIndex(furthest)) furthest = step;
    },
    stepLeft(step, how) {
      if (!isOnboardingScreen(step)) return;
      if (open?.step === step) close();
      if (how === 'skip') skipped.add(step);
      else if (how === 'next') skipped.delete(step);
    },
    flowFinished() { close(); },
    snapshot() {
      const elapsed = open ? Math.max(0, Math.floor((clock() - open.since) / 1000)) : 0;
      const current = open ? { [open.step]: Math.min((seconds[open.step] ?? 0) + elapsed, MAX_STEP_SECONDS) } : {};
      return { furthest, skipped: [...skipped], seconds: { ...seconds, ...current } };
    },
  };
}

/* ---------------- helpers ---------------- */

function plain(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function parseJson<T>(text: string, parse: (value: unknown) => T | null): T | null {
  try { return parse(JSON.parse(text)); } catch { return null; }
}

function keyList(value: unknown, known: ReadonlySet<string>, max: number, allowEmpty = false): string[] | undefined {
  if (!Array.isArray(value) || value.length > max || new Set(value).size !== value.length) return undefined;
  if (!value.every(item => typeof item === 'string' && known.has(item))) return undefined;
  return value.length || allowEmpty ? [...value] as string[] : undefined;
}

function bounded(value: unknown, min: number, max: number, integer = false): number | null | undefined {
  if (value === null) return null;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) return undefined;
  return integer && !Number.isInteger(value) ? undefined : value;
}

function isInstant(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(value) && Number.isFinite(Date.parse(value));
}

function isCivilDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

/** Days since the epoch for a civil date, independent of time zone and daylight saving. */
function civilDay(value: string): number {
  const [y, m, d] = value.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86_400_000);
}

function utf8Length(text: string): number {
  let bytes = 0;
  for (const char of text) {
    const code = char.codePointAt(0)!;
    bytes += code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x10000 ? 3 : 4;
  }
  return bytes;
}
