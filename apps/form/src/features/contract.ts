// Public integration contract for the account-backed Form shell.
// Mirrors docs/workstreams/form-accounts-onboarding/continuation/mobile/onboarding/integration-contract.md.
import type { ReactNode } from 'react';
import type { ApiError } from '../api/client';
import type { AuthAttemptGuard, IdentityProvider } from '../api/transport';
import type { CredentialsPort } from '../api/credentials';
import type {
  Account, AppMode, Capabilities, Entitlements, Exercise, Plan, PlusPreview, Preferences, Profile, SourcePlan, StoredPlan,
} from '../api/domain';
import type { FormResources } from '../api/resources';
import type { AccountSettings } from '../api/settings';
import type { LifecycleHostSession, LifecycleShellBinding } from '../integration/lifecycleSession';
import type { CommandOwner, CommandOwnerSession } from '../integration/commandOwnerSession';
import type { SharedVoiceScope } from '../integration/sharedVoice';
import type { StandardCoachingSession } from '../integration/standardCoachingSession';
import type { ManualProgressController } from '../integration/manualProgressSession';
import type { StandardVoiceConsumerOptions } from '../voice-coaching/standard';
import type { TeardownReason } from '../voice-coaching/contracts';
import type { PresentationPolicy } from '../integration/presentationPolicy';
import type { SourceTrainingRenderer } from './training';
import type { createContextConfirmation, ContextConfirmationResult } from '../integration/contextConfirmation';
import type { SavedFirstPlanDestination } from '../integration/savedFirstPlanDestination';
import type { ReviewedSpeechText, SpeechAvailability, SpeechDraft, SpeechPermissions } from '../native/speech.types';
import type { ReminderPermission } from '../reminders/port';
import type { ReminderChoice } from '../reminders/schedule';

export type { AppMode, StandardCoachingSession, ManualProgressController };

export type FormAccountAppProps = {
  /** Root-owned transport; the shell uses resources.api for restore/sign-in/sign-out and FormResources for data. */
  resources: FormResources;
  onBeforeVoiceExit?: (input: Readonly<{ scope: SharedVoiceScope; reason: TeardownReason }>) => void;
  /** Authoritative account-wide mode: account.preferences.appMode ?? 'basic'. Only Settings selects it. */
  appMode: AppMode;
  /** Settings component slot; the only place appMode is chosen. */
  renderSettings: (ctx: SettingsSlotContext) => ReactNode;
  openEdit?: SettingsSlotContext['openEdit'];
  renderAccountSecurity?: (ctx: AccountSecuritySlotContext) => ReactNode;
  renderMembership?: (ctx: FeatureSlotContext) => ReactNode;
  /** Probe the signed-in server for a no-charge flow, independently of StoreKit. */
  renderPlusPreview?: (ctx: FeatureSlotContext) => ReactNode;
  /** The transaction observer belongs to a signed-in account, across route changes. */
  wrapMembership?: (ctx: FeatureSlotContext, changed: (value: Entitlements) => void, children: ReactNode,
    preview: PlusPreview | null) => ReactNode;
  renderHealth?: (ctx: FeatureSlotContext) => ReactNode;
  /** Home root (training leaf). FormRuntime requires it; without one the home is blank. */
  renderHome?: (ctx: HomeSlotContext) => ReactNode;
  /**
   * Optional Context consumer: retain one initial capture promise per admitted entry across rerenders/effect reattachment.
   * Renderer cleanup must not dispose the controller or recapture a pending/unknown command.
   */
  renderContextConfirmation?: (ctx: ContextConfirmationSlotContext) => ReactNode;
  /** A supplied source-aware renderer is required before a saved source plan can be opened. */
  renderSourcePlanDetail?: (ctx: SourcePlanDetailSlotContext) => ReactNode;
  /** Source training actions require an explicitly supplied source-aware presentation. */
  renderSourceTraining?: SourceTrainingRenderer;
  /** Optional body-assessment seam; absent means no entry point is shown. */
  renderBody?: (ctx: FeatureSlotContext, entry?: 'scan') => ReactNode;
  offerBodyScan?: boolean;
  /** Community lane (groups/privacy). Navigation seam only; absent means no entry point. */
  renderCommunity?: (ctx: FeatureSlotContext) => ReactNode;
  /** Activity lane (logging/catalog/streaks). Navigation seam only; absent means no entry point. */
  renderActivity?: (ctx: FeatureSlotContext) => ReactNode;
  /**
   * Feature requests board (B5, Community-owned module and screens). Navigation seam only: when present, Settings shows
   * one "Feature requests" row in its grouped list. Absent means no entry point. No new tab.
   */
  renderFeatureRequests?: (ctx: FeatureSlotContext) => ReactNode;
  identity?: IdentityPorts;
  /** Standalone speech factory; the root shared factory takes precedence when supplied. */
  speech?: () => SpeechPort;
  scopedSpeech?: (scope: SharedVoiceScope | null) => SpeechPort;
  lifecycleSession?: (binding: LifecycleShellBinding) => LifecycleHostSession;
  commandOwnerForSession?: (session: CommandOwnerSession) => CommandOwner | null;
  /** Root/backend-owned first-plan generator. Absent or null means no plan is invented. */
  firstPlan?: (account: Account, exercises: Exercise[]) => PlanDraft | null;
  /** Shown only while purchases are configured and the account has no active entitlement. */
  onMemberships?: () => void;
  onOpenSystemSettings?: () => void;
  /** Notification permission port. Absent: the reminders toggle is hidden (server effect is preference-only). */
  notifications?: { request(): Promise<'granted' | 'denied'> };
  /**
   * Root-owned session revocation transport (paths from AccountSettings.capabilities). Must keep the Keychain session
   * when the result is unknown. After revokeAllSessions is saved the shell returns to sign-in.
   */
  onSessionAction?: (action: SessionAction) => Promise<SaveResult<null>>;
  onSnapshot?: (snapshot: FormAccountSnapshot) => void;
};

export type SessionAction = 'revokeOtherSessions' | 'revokeAllSessions';

/** Reminders seam for Settings. requestPermission shows the system prompt only when undetermined. */
export type SettingsReminders = {
  permission(): Promise<ReminderPermission>;
  requestPermission(): Promise<ReminderPermission>;
  openSettings(): Promise<void>;
  /** The days and time picked on this phone, or null when none are. */
  loadChoice(accountId: string): Promise<ReminderChoice | null>;
  /** Stores the choice and moves any scheduled reminders to it. Rejects when either step fails. */
  saveChoice(accountId: string, choice: ReminderChoice): Promise<void>;
};

export type PlanDraft = Pick<Plan, 'name' | 'minutes' | 'items'>;
export type FirstPlanCommand = FormResources['createFirstPlan'];

export type SessionPhase = 'restoring' | 'signed-out' | 'loading' | 'onboarding' | 'ready' | 'error';

export type FormAccountSnapshot = {
  phase: SessionPhase;
  account: Account | null;
  entitlements: Entitlements | null;
  capabilities: Capabilities | null;
};

export type SaveResult<T> =
  | { status: 'saved'; value: T }
  | { status: 'stale'; latest: T }
  | { status: 'unknown'; retry: () => Promise<SaveResult<T>> }
  | { status: 'failed'; error: ApiError };

export type SettingsSlotContext = {
  lifecycle?: LifecycleHostSession;
  presentation?: PresentationPolicy;
  account: Account;
  appMode: AppMode;
  resources: FormResources;
  /** GET /v1/me/settings; null while loading or unavailable. */
  settings: AccountSettings | null;
  /** Present only when root supplies onSessionAction. */
  sessionAction?: (action: SessionAction) => Promise<SaveResult<null>>;
  capabilities: Capabilities | null;
  entitlements: Entitlements | null;
  savePreferences(changes: Partial<Omit<Preferences, 'revision'>>): Promise<SaveResult<Preferences>>;
  saveProfile(changes: Partial<Omit<Profile, 'revision'>>): Promise<SaveResult<Profile>>;
  signOut(): Promise<SaveResult<null>>;
  openAccess(): void;
  openPlans(): void;
  openAccount(): void;
  close(): void;
  reload(): Promise<void>;
  openAccountSecurity?: () => void;
  openMembership?: () => void;
  openHealth?: () => void;
  /* Optional additive seams (settings-training v2 contracts.md#slot-adapter). Each is absent-safe: Settings draws the
     documented fallback (openEdit → Settings' own detail sheets;
     no system-settings link; no body or community row). */
  /** The shell's existing edit sheets/screens for one Profile or Training row. */
  openEdit?: (target: SettingsEditTarget) => void;
  /** Movement list for Settings → Training → Cues (DGR-016). */
  openCuesIndex?: () => void;
  /** The dated schedule for Settings → Training → Your week. */
  openWeek?: () => void;
  /** The starting check a person did in setup, or a new one. */
  openBaseline?: () => void;
  /** Forwarded FormAccountAppProps.onOpenSystemSettings. */
  openSystemSettings?: () => void;
  /** Present only when root supplies renderBody (DGR-015). */
  openBody?: () => void;
  /** Present only when root supplies renderCommunity; group privacy lives in that lane. */
  openCommunitySettings?: () => void;
  /** Present only when root supplies renderFeatureRequests (B5, Community-owned board). */
  openFeatureRequests?: () => void;
  /** Body lane privacy summary; absent → unavailable. Settings displays it and never interprets body data. */
  bodyPrivacy?: BodyPrivacySummary;
  /**
   * Local workout reminders. Absent: the reminders row stays a read-only preference fact. Settings asks for permission
   * and edits the choices; the runtime owns the device schedule.
   */
  reminders?: SettingsReminders;
  openBodyChoice?: (row: 'photos' | 'derived' | 'improvement') => void;
};

export type AccountSecuritySlotContext = SettingsSlotContext & {
  credentials: CredentialsPort;
  /** Fresh account settings; null when they could not be read. A rejected session signs the shell out. */
  readSettings(): Promise<AccountSettings | null>;
  /** Back to Settings. Re-reads the account when `refresh` is set or the session was replaced; false means that read failed. */
  leave(refresh: boolean): Promise<boolean>;
  sessionGeneration: string;
  isCurrentSession(): boolean;
  onSignedOut(): void;
};

export type SettingsEditTarget =
  | 'name' | 'age' | 'body' | 'experience' | 'goals' | 'workAround' | 'schedule' | 'equipment' | 'coach' | 'cues';

/** Three independent purpose-specific body choices; never combined into one row (compliance report 2026-10-09). */
export type BodyChoiceRow = { label: string; value: string };
export type BodyPrivacySummary =
  | { status: 'unavailable'; reason: string }
  | { status: 'loading' }
  | { status: 'error'; error: ApiError }
  | { status: 'ready'; photos: BodyChoiceRow; derived: BodyChoiceRow; improvement: BodyChoiceRow;
      /** True only when this build offers Body Scan, whose results a person can save and delete. */
      bodyScan?: boolean };

/** The plans are still being read, or could not be: then `error` says why. */
export type PlansUnread = { error: string | null; retry(): void };

export type HomeSlotContext = {
  presentation?: PresentationPolicy;
  sessionGeneration: string;
  voiceScope?: SharedVoiceScope;
  /** Present only in a build with a spoken-coaching transport. Shows `fallback` until the server has coaching limits on. */
  renderSpokenCoaching?: (fallback: ReactNode) => ReactNode;
  isCurrentSession(): boolean;
  account: Account;
  appMode: AppMode;
  resources: FormResources;
  plans: Plan[];
  activePlan: Plan | null;
  /** Present until the account's plans have been read. Until then an empty list does not mean there are none. */
  plansUnread?: PlansUnread;
  /** Non-archived plans omitted from this list because they require a newer app. */
  newerPlans?: number;
  readonly storedPlans: readonly StoredPlan[];
  renderSourceTraining?: SourceTrainingRenderer;
  /** Register the persistent Home owner for selection only; disposal must unregister this exact owner. */
  registerSourceTraining?: (selectExactPlan: (plan: SourcePlan) => boolean) => () => void;
  exercises: Exercise[];
  exerciseCatalogFailed?: boolean;
  entitlements: Entitlements | null;
  openAccount(): void;
  openPlans(): void;
  openPlan(planId: string): void;
  /** Only a confirmed saved receipt can create a guarded, read-only destination. */
  savedFirstPlanDestination(saved: ContextConfirmationResult): SavedFirstPlanDestination | null;
  openContextConfirmation?: () => void;
  openCues(exerciseId: string, backLabel: string): void;
  openCalendar?: () => void;
  /** While Calendar or Your week covers Home, share Today's rotation. Null means the order is still loading. */
  onRotation?(rotation: readonly Plan[] | null): void;
  openCuesIndex?: () => void;
  /** Rises after each cue save attempt, so a screen kept mounted underneath reads its cues again. */
  cueEdits?: number;
  openSettings(): void;
  openBody?: () => void;
  /** Only while Home is in front and the built-in guided photo flow is enabled. */
  openBodyScan?: () => void;
  openCommunity?: () => void;
  openActivity?: () => void;
  reload(): Promise<void>;
};

/** The verified source snapshot remains in its original account session; this port does not provide an editor. */
export type SourcePlanDetailSlotContext = Readonly<{
  account: Account;
  appMode: AppMode;
  resources: FormResources;
  sessionGeneration: string;
  isCurrentSession(): boolean;
  plan: SourcePlan;
  /** Select this exact plan in persistent Home. Starting a workout still requires its explicit user action. */
  start?: () => boolean;
  close(): void;
}>;

/** The shell retains the controller across presentation; only session teardown disposes it. */
export type ContextConfirmationSlotContext = Readonly<{
  sessionGeneration: string;
  isCurrentSession(): boolean;
  confirmation: ReturnType<typeof createContextConfirmation>;
  savedFirstPlanDestination: HomeSlotContext['savedFirstPlanDestination'];
  /** Leaves for Settings; the consumer reads the details again when it returns. */
  openSettings(): void;
  close(): void;
}>;

/** Context for external full-screen lanes (body, community, activity). appMode is the one account-wide mode. */
export type FeatureSlotContext = {
  commandOwner?: CommandOwner;
  presentation?: PresentationPolicy;
  account: Account; appMode: AppMode; resources: FormResources; close(): void;
  /** What the screen's back button names, when it was not opened from Settings. */
  backLabel?: string;
  /** Memory-only identity for this sign-in, including a fresh sign-in of the same account. */
  sessionGeneration: string;
  voiceScope?: SharedVoiceScope;
  createStandardCoaching?: (onManual: StandardVoiceConsumerOptions['onManual']) => StandardCoachingSession | null;
  createManualProgress?: () => ManualProgressController | null;
  /** Recheck before dispatch and after asynchronous work; never replay an old intent under a new session. */
  isCurrentSession(): boolean;
};
/** @deprecated alias kept for the published contract draft. */
export type BodySlotContext = FeatureSlotContext;

export type IdentityPorts = {
  [provider in IdentityProvider]?: (guard?: AuthAttemptGuard) => Promise<unknown>;
} & {
  /** Construct a disposable attempt that fences session issuance with the supplied auth guard. */
  phoneFactory?: (guard: AuthAttemptGuard) => PhoneAuthPort & { dispose(): void };
};

export type PhoneChallenge = { challengeId: string; phoneNumber: string; status: string; expiresAt: string; resendAfter: string };

export interface PhoneAuthPort {
  challenge(phoneNumber: string, key: string): Promise<PhoneChallenge>;
  resend(challenge: PhoneChallenge, key: string): Promise<PhoneChallenge>;
  verify(challenge: PhoneChallenge, code: string, key: string): Promise<unknown>;
}

export interface SpeechPort {
  availability(locale: string): Promise<SpeechAvailability>;
  requestPermissions(): Promise<SpeechPermissions>;
  start(locale: string): Promise<string>;
  stop(): Promise<void>;
  cancel(): Promise<void>;
  subscribe(observer: (draft: SpeechDraft | null) => void): { remove(): void };
  acceptReview(review: { sessionId: string; text: string; reviewed: true }): ReviewedSpeechText;
  dispose(): Promise<void>;
}
