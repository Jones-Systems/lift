// account + access (form-onboarding v1). Values come from the server; edits go through revision-guarded saves.
// Account deletion is unavailable (root direction): one static row, no action, no request path, no success state.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ApiError } from '../../api/client';
import type { Account, AppMode, Capabilities, Entitlements, Preferences, Profile } from '../../api/domain';
import type { FormResources } from '../../api/resources';
import type { AccountSettings, SignInMethod } from '../../api/settings';
import type { SaveResult } from '../contract';
import { useBusy, useCommandKey } from '../shared/commands';
import { COPY, errorCopy, shortDate } from '../shared/copy';
import {
  AREAS, CM_PER_IN, COACH_STYLES, KG_PER_LB, areasList, coachStyleOf, heightLabel, parseInjury, serializeInjury, weightLabel,
  type InjuryAnswer, type InjuryArea,
} from '../onboarding/model';
import { t } from '../shared/tokens';
import {
  AccountRow, ChipChoice, ChipSet, ChoiceRow, Choices, Fields, Footnote, Gutter, Highlight, InlineStatus, Nav, Notice, OutlineAction,
  PlainAction, PrimaryAction, RowGroup, Screen, Section, Segmented, Sheet, StepperField, Subtitle, TextAnswer, Title, Txt,
} from '../shared/ui';

type Banner = { kind: 'error' | 'info' | 'success' | 'warning'; text: string; retry?: () => void } | null;
type EditSheet = 'coach' | 'body' | 'injuries' | null;

// 'settings' is kept for source compatibility; DGR-001 (v2) removed the Account → Settings row.
export type AccountRowId = 'plans' | 'cues' | 'access' | 'settings' | 'body-assessment';

export function AccountScreen({ account, settings, capabilities, entitlements, planCount, hasBodySeam, backLabel, onBack, onRow,
  savePreferences, saveProfile, signOut }: {
  account: Account;
  settings: AccountSettings | null;
  capabilities: Capabilities | null;
  entitlements: Entitlements | null;
  planCount: number;
  hasBodySeam: boolean;
  /** The screen this one returns to (the caller). */
  backLabel: string;
  onBack: () => void;
  onRow: (row: AccountRowId) => void;
  savePreferences: (changes: Partial<Omit<Preferences, 'revision'>>) => Promise<SaveResult<Preferences>>;
  saveProfile: (changes: Partial<Omit<Profile, 'revision'>>) => Promise<SaveResult<Profile>>;
  signOut: () => Promise<SaveResult<null>>;
}) {
  const [sheet, setSheet] = useState<EditSheet>(null);
  const [banner, setBanner] = useState<Banner>(null);
  const [signingOut, setSigningOut] = useState(false);
  const { profile, preferences } = account;
  const injury = parseInjury(profile.injuryHistory);
  const style = coachStyleOf(preferences);
  const body = [profile.heightCm ? heightLabel(profile.heightCm, preferences.heightUnit) : null,
    profile.weightKg ? weightLabel(profile.weightKg, preferences.loadUnit) : null].filter(Boolean).join(', ');
  const grant = activeGrant(entitlements);
  const email = settings?.identity.email ?? null;

  const doSignOut = async (attempt?: () => Promise<SaveResult<null>>) => {
    setSigningOut(true); setBanner(null);
    try {
      const result = await (attempt ?? signOut)();
      if (result.status === 'unknown') setBanner({ kind: 'error', text: 'Sign-out could not be confirmed. Try again.', retry: () => void doSignOut(result.retry) });
      else if (result.status === 'failed') setBanner({ kind: 'error', text: errorCopy(result.error), retry: () => void doSignOut() });
    } finally { setSigningOut(false); }
  };

  return (
    <>
      <Screen testID="screen-account" nav={<Nav back={backLabel} onBack={onBack} />}>
        <Gutter>
          <Title text="Account" testID="a-account-title" />
          <Subtitle text={[profile.name, email].filter(Boolean).join(', ')} />
        </Gutter>
        {banner ? <Section tight><Notice kind={banner.kind} text={banner.text} announce action={banner.retry ? { label: 'Try again', onPress: banner.retry } : null} /></Section> : null}
        <RowGroup heading="Your training">
          <AccountRow label="Plans" value={`${planCount} ${planCount === 1 ? 'plan' : 'plans'}`} testID="a-row-plans" onPress={() => onRow('plans')} />
          <AccountRow label="Coach style" value={style?.title ?? 'Not set'} testID="a-row-coach" onPress={() => setSheet('coach')} />
          <AccountRow label="Movements" value="Demos and cues" testID="a-row-cues" onPress={() => onRow('cues')} />
          <AccountRow label="Body details" value={body || 'Not shared'} testID="a-row-body" onPress={() => setSheet('body')} />
          <AccountRow label="Work around" value={injury.areas.length ? areasList(injury.areas) : injury.note ? 'Noted' : 'Nothing noted'}
            testID="a-row-injury" onPress={() => setSheet('injuries')} last={!hasBodySeam} />
          {hasBodySeam ? <AccountRow label="Body assessment" testID="a-row-body-assessment" onPress={() => onRow('body-assessment')} last /> : null}
        </RowGroup>
        <RowGroup heading="Access">
          <AccountRow label="Form access" testID="a-row-access" onPress={() => onRow('access')} last
            detail={grant ? `${sourceLabel(grant.source)}, ${grant.expiresAt ? `active until ${shortDate(grant.expiresAt)}` : 'active'}` : 'Not active'} />
        </RowGroup>
        {settings ? (
          <RowGroup heading="Sign-in methods">
            <AccountRow label="Email" value={methodValue('emailPassword', settings, capabilities)} />
            <AccountRow label="Apple" value={methodValue('apple', settings, capabilities)} />
            <AccountRow label="Google" value={methodValue('google', settings, capabilities)} />
            <AccountRow label="Phone" value={methodValue('phone', settings, capabilities)} />
            <AccountRow label="Account deletion" value="Unavailable" testID="a-delete-status" last />
          </RowGroup>
        ) : (
          <RowGroup heading="Sign-in methods">
            <AccountRow label="Account deletion" value="Unavailable" testID="a-delete-status" last />
          </RowGroup>
        )}
        <Section tight style={s.bottom}>
          <PlainAction label="Sign out" captureId="a-sign-out" chevron={null} disabled={signingOut} onPress={() => void doSignOut()} />
        </Section>
      </Screen>
      <CoachSheet visible={sheet === 'coach'} preferences={preferences} onClose={() => setSheet(null)} save={savePreferences} />
      <BodySheet visible={sheet === 'body'} profile={profile} preferences={preferences} onClose={() => setSheet(null)}
        saveProfile={saveProfile} savePreferences={savePreferences} />
      <InjurySheet visible={sheet === 'injuries'} answer={injury} onClose={() => setSheet(null)} save={saveProfile} />
    </>
  );
}

function methodValue(method: SignInMethod, settings: AccountSettings, capabilities: Capabilities | null): string {
  if (settings.identity.signInMethods.includes(method)) return 'Connected';
  const status = method === 'emailPassword' ? capabilities?.authentication.emailPassword.status
    : capabilities?.authentication[method].status;
  return status && status !== 'unconfigured' ? 'Not connected' : 'Not set up yet';
}

export function activeGrant(entitlements: Entitlements | null) {
  return entitlements?.grants.find((g) => g.active) ?? null;
}

export function sourceLabel(source: string): string {
  if (source === 'promo') return 'Promo code';
  if (source === 'apple') return 'App Store';
  return source;
}

/* ---------------- edit sheets (onboarding answers, edited in place) ---------------- */

type SavePreferencesPort = (changes: Partial<Omit<Preferences, 'revision'>>) => Promise<SaveResult<Preferences>>;
type SaveProfilePort = (changes: Partial<Omit<Profile, 'revision'>>) => Promise<SaveResult<Profile>>;

/**
 * Save handling for the account sheets: saved closes (after `onSaved`, e.g. a success haptic), stale reports the change
 * and calls `onStale` so the sheet can reload its fields, unknown keeps the SAME retry, failed shows the server's copy.
 */
export function useSheetSave<T>(onClose: () => void, opts: { onSaved?: () => void; onStale?: () => void } = {}) {
  const { busy, run: single } = useBusy();
  const [banner, setBanner] = useState<Banner>(null);
  const run = (attempt: () => Promise<SaveResult<T>>): Promise<void> => single(async () => {
    setBanner(null);
    const result = await attempt();
    if (result.status === 'saved') { opts.onSaved?.(); onClose(); }
    else if (result.status === 'stale') { opts.onStale?.(); setBanner({ kind: 'info', text: COPY.stale }); }
    else if (result.status === 'unknown') setBanner({ kind: 'warning', text: 'The result could not be confirmed. Retry this same action without changing it.', retry: () => void run(result.retry) });
    else setBanner({ kind: 'error', text: errorCopy(result.error) });
  });
  const notice = banner ? <Notice kind={banner.kind} text={banner.text} announce action={banner.retry ? { label: 'Try again', onPress: banner.retry } : null} /> : null;
  return { busy, run, notice, reset: () => setBanner(null) };
}

export function CoachSheet({ visible, preferences, onClose, save, onSaved }: {
  visible: boolean; preferences: Preferences; onClose: () => void;
  save: SavePreferencesPort; onSaved?: () => void;
}) {
  const [choice, setChoice] = useState<string | null>(null);
  const close = () => { setChoice(null); onClose(); };
  const { busy, run, notice } = useSheetSave<Preferences>(close, { onSaved, onStale: () => setChoice(null) });
  const saved = coachStyleOf(preferences)?.id ?? null;
  const selected = choice ?? saved;
  const picked = COACH_STYLES.find((c) => c.id === selected);
  return (
    <Sheet visible={visible} title="How should your coach talk to you?" onClose={close} closeTestID="a-coach-close" testID="a-edit-coach-sheet"
      actions={<PrimaryAction label="Save changes" captureId="a-edit-coach-save" disabled={!picked || selected === saved} loading={busy}
        onPress={() => picked && void run(() => save({ ...picked.prefs }))} />}>
      {notice}
      <Choices>
        {COACH_STYLES.map((c) => <ChoiceRow key={c.id} testID={`a-edit-coach-${c.id}`} title={c.title} detail={c.detail}
          selected={selected === c.id} disabled={busy} onPress={() => setChoice(c.id)} />)}
      </Choices>
    </Sheet>
  );
}

/* ---------------- body details: units, then measurements ---------------- */

export type BodyUnits = Readonly<{ heightUnit: Preferences['heightUnit']; loadUnit: Preferences['loadUnit'] }>;
export type BodyMeasurements = Readonly<{ heightCm: number | null; weightKg: number | null }>;

/**
 * One body-details save. When the units change they commit FIRST; the measurements are sent only after the units are
 * confirmed. Each phase reports its own outcome: an unconfirmed unit change is never flattened into a failure, and
 * every unknown keeps the exact retry closure its writer returned.
 */
export type BodySaveOutcome =
  | { phase: 'complete'; unitsSaved: BodyUnits | null }
  | { phase: 'units'; status: 'unknown'; units: BodyUnits; measurements: BodyMeasurements; retry: () => Promise<SaveResult<Preferences>> }
  | { phase: 'units'; status: 'failed'; units: BodyUnits; measurements: BodyMeasurements; error: ApiError }
  | { phase: 'units'; status: 'stale'; units: BodyUnits; measurements: BodyMeasurements }
  | { phase: 'measurements'; status: 'unknown'; unitsSaved: BodyUnits | null; measurements: BodyMeasurements; retry: () => Promise<SaveResult<Profile>> }
  | { phase: 'measurements'; status: 'failed'; unitsSaved: BodyUnits | null; measurements: BodyMeasurements; error: ApiError }
  | { phase: 'measurements'; status: 'stale'; unitsSaved: BodyUnits | null; measurements: BodyMeasurements };
type BodyPorts = { savePreferences: SavePreferencesPort; saveProfile: SaveProfilePort };

function measurementsOutcome(result: SaveResult<Profile>, unitsSaved: BodyUnits | null, measurements: BodyMeasurements): BodySaveOutcome {
  if (result.status === 'saved') return { phase: 'complete', unitsSaved };
  if (result.status === 'unknown') return { phase: 'measurements', status: 'unknown', unitsSaved, measurements, retry: result.retry };
  if (result.status === 'stale') return { phase: 'measurements', status: 'stale', unitsSaved, measurements };
  return { phase: 'measurements', status: 'failed', unitsSaved, measurements, error: result.error };
}

/** Continues after the unit write answered: only a confirmed unit change lets the measurements go out. */
async function afterUnits(result: SaveResult<Preferences>, units: BodyUnits, measurements: BodyMeasurements,
  saveProfile: SaveProfilePort): Promise<BodySaveOutcome> {
  if (result.status === 'saved') return measurementsOutcome(await saveProfile(measurements), units, measurements);
  if (result.status === 'unknown') return { phase: 'units', status: 'unknown', units, measurements, retry: result.retry };
  if (result.status === 'stale') return { phase: 'units', status: 'stale', units, measurements };
  return { phase: 'units', status: 'failed', units, measurements, error: result.error };
}

export async function saveBodyDetails(units: BodyUnits | null, measurements: BodyMeasurements, ports: BodyPorts): Promise<BodySaveOutcome> {
  if (!units) return measurementsOutcome(await ports.saveProfile(measurements), null, measurements);
  return afterUnits(await ports.savePreferences(units), units, measurements, ports.saveProfile);
}

/**
 * The recovery action for an outcome. Unknown replays the EXACT retry of the phase that was not confirmed (a confirmed
 * unit change is never resent); a failed phase resends that phase's captured payload; anything else is final.
 */
export async function recoverBodyDetails(outcome: BodySaveOutcome, ports: BodyPorts): Promise<BodySaveOutcome> {
  if (outcome.phase === 'units') {
    if (outcome.status === 'unknown') return afterUnits(await outcome.retry(), outcome.units, outcome.measurements, ports.saveProfile);
    if (outcome.status === 'failed') return saveBodyDetails(outcome.units, outcome.measurements, ports);
  } else if (outcome.phase === 'measurements') {
    if (outcome.status === 'unknown') return measurementsOutcome(await outcome.retry(), outcome.unitsSaved, outcome.measurements);
    if (outcome.status === 'failed') return measurementsOutcome(await ports.saveProfile(outcome.measurements), outcome.unitsSaved, outcome.measurements);
  }
  return outcome;
}

type StatusTone = 'success' | 'warning' | 'error' | 'info';
export type BodyOutcomeReport = {
  /** One line per phase that ran (units only when they changed); `null` when there was no unit change. */
  units: { tone: StatusTone; message: string } | null;
  measurements: { tone: StatusTone | 'pending'; message: string };
  notice: { kind: StatusTone; text: string; action: string | null };
};

const unitsName = (units: BodyUnits) => (units.heightUnit === 'cm' ? 'cm and kg' : 'feet and pounds');

/** What the sheet says after a save that did not finish: each phase separately, then one recovery line. */
export function bodyOutcomeReport(outcome: Exclude<BodySaveOutcome, { phase: 'complete' }>): BodyOutcomeReport {
  if (outcome.phase === 'units') {
    const notSent = { tone: 'pending' as const, message: 'Height and weight: not sent yet' };
    if (outcome.status === 'unknown') return {
      units: { tone: 'warning', message: `Units: change to ${unitsName(outcome.units)} not confirmed` }, measurements: notSent,
      notice: { kind: 'warning', action: 'Try again',
        text: 'We couldn’t confirm your unit change, so your height and weight haven’t been sent. Try again sends the same change.' },
    };
    if (outcome.status === 'stale') return {
      units: { tone: 'info', message: 'Units: changed on another device' }, measurements: notSent,
      notice: { kind: 'info', action: null, text: 'Your units changed on another device, so nothing was saved. We’ve loaded the latest; check them and save again.' },
    };
    return {
      units: { tone: 'error', message: 'Units: didn’t save' }, measurements: notSent,
      notice: { kind: 'error', action: 'Try again', text: `Nothing was saved. ${errorCopy(outcome.error)}` },
    };
  }
  const units = outcome.unitsSaved ? { tone: 'success' as const, message: `Units: saved as ${unitsName(outcome.unitsSaved)}` } : null;
  const kept = outcome.unitsSaved ? 'Your units are saved. ' : '';
  if (outcome.status === 'unknown') return {
    units, measurements: { tone: 'warning', message: 'Height and weight: not confirmed' },
    notice: { kind: 'warning', action: 'Try again', text: `${kept}We couldn’t confirm your height and weight. Try again sends the same values.` },
  };
  if (outcome.status === 'stale') return {
    units, measurements: { tone: 'info', message: 'Height and weight: changed on another device' },
    notice: { kind: 'info', action: null, text: `${kept}Your height and weight changed on another device. We’ve loaded the latest; check them and save again.` },
  };
  return {
    units, measurements: { tone: 'error', message: 'Height and weight: didn’t save' },
    notice: { kind: 'error', action: 'Try again', text: `${kept}${errorCopy(outcome.error)}` },
  };
}

const roundTenth = (value: number | null) => (value === null ? null : Math.round(value * 10) / 10);
const sameUnits = (a: BodyUnits, b: BodyUnits) => a.heightUnit === b.heightUnit && a.loadUnit === b.loadUnit;

export function BodySheet({ visible, profile, preferences, onClose, saveProfile, savePreferences, onSaved }: {
  visible: boolean; profile: Profile; preferences: Preferences; onClose: () => void;
  saveProfile: SaveProfilePort; savePreferences: SavePreferencesPort; onSaved?: () => void;
}) {
  const [cm, setCm] = useState<number | null | undefined>(undefined);
  const [kg, setKg] = useState<number | null | undefined>(undefined);
  const [metric, setMetric] = useState<boolean | undefined>(undefined);
  /** The last save that did not complete; its report and recovery action stay until a new attempt. */
  const [outcome, setOutcome] = useState<Exclude<BodySaveOutcome, { phase: 'complete' }> | null>(null);
  /** Units this sheet has seen confirmed, so a later attempt never resends them before the shell catches up. */
  const [committed, setCommitted] = useState<BodyUnits | null>(null);
  const { busy, run } = useBusy();
  const reset = () => { setCm(undefined); setKg(undefined); setMetric(undefined); setOutcome(null); setCommitted(null); };
  const close = () => { reset(); onClose(); };
  const ports = { savePreferences, saveProfile };

  const height = cm === undefined ? profile.heightCm : cm;
  const weight = kg === undefined ? profile.weightKg : kg;
  const savedUnits: BodyUnits = committed ?? { heightUnit: preferences.heightUnit, loadUnit: preferences.loadUnit };
  const isMetric = metric ?? savedUnits.heightUnit === 'cm';
  const draftUnits: BodyUnits = { heightUnit: isMetric ? 'cm' : 'ft-in', loadUnit: isMetric ? 'kg' : 'lb' };
  const unitChanged = metric !== undefined && !sameUnits(draftUnits, savedUnits);
  const measurements: BodyMeasurements = { heightCm: roundTenth(height), weightKg: roundTenth(weight) };
  const measurementsChanged = measurements.heightCm !== roundTenth(profile.heightCm) || measurements.weightKg !== roundTenth(profile.weightKg);
  const dirty = unitChanged || measurementsChanged;
  const unresolved = outcome?.status === 'unknown';
  const inches = height === null ? null : Math.round(height / CM_PER_IN);

  const settle = (next: BodySaveOutcome) => {
    if (next.phase === 'complete') { onSaved?.(); close(); return; }
    const confirmed = next.phase === 'measurements' ? next.unitsSaved : null;
    if (confirmed) setCommitted(confirmed);
    if (next.status === 'stale') {
      // The writer has loaded the latest: drop the draft of the phase that went stale so the fields show it.
      if (next.phase === 'units') setMetric(undefined); else { setCm(undefined); setKg(undefined); }
    }
    setOutcome(next);
  };
  const save = () => run(async () => {
    if (!dirty || unresolved) return;
    setOutcome(null);
    settle(await saveBodyDetails(unitChanged ? draftUnits : null, measurements, ports));
  });
  const recover = () => run(async () => { if (outcome) settle(await recoverBodyDetails(outcome, ports)); });
  const report = outcome ? bodyOutcomeReport(outcome) : null;

  return (
    <Sheet visible={visible} title="Body details" onClose={close} closeTestID="a-body-close" testID="a-edit-body-sheet"
      actions={<PrimaryAction label="Save changes" captureId="a-edit-body-save" loading={busy} disabled={!dirty || unresolved}
        onPress={() => void save()} />}>
      {report ? (
        <View testID="a-edit-body-report" style={s.report}>
          {report.units ? <InlineStatus tone={report.units.tone} message={report.units.message} testID="a-edit-body-units-status" /> : null}
          <InlineStatus tone={report.measurements.tone === 'pending' ? 'info' : report.measurements.tone} message={report.measurements.message}
            testID="a-edit-body-measurements-status" />
          <Notice kind={report.notice.kind} text={report.notice.text} captureId="a-edit-body-notice" announce
            action={report.notice.action ? { label: report.notice.action, captureId: 'a-edit-body-retry', onPress: () => void recover() } : null} />
        </View>
      ) : null}
      <Segmented testID="a-edit-body-units" selected={isMetric ? 'metric' : 'imperial'}
        items={[{ value: 'metric', label: 'cm, kg' }, { value: 'imperial', label: 'ft, lb' }]}
        onSelect={(v) => setMetric(v === 'metric')} />
      {/* Switching units re-expresses both values; a brief wash shows they changed without changing what is saved. */}
      <Highlight trigger={isMetric} tone="action">
      <Fields>
        <StepperField label={isMetric ? 'Height, cm' : 'Height, ft in'} testID="a-edit-body-height"
          value={height === null || inches === null ? '—' : isMetric ? String(Math.round(height)) : `${Math.floor(inches / 12)}′ ${inches % 12}″`}
          onStep={(d) => setCm(height === null || inches === null ? 170 : Math.min(260, Math.max(50, isMetric ? Math.round(height) + d : (inches + d) * CM_PER_IN)))} />
        <StepperField label={isMetric ? 'Weight, kg' : 'Weight, lb'} testID="a-edit-body-weight"
          value={weight === null ? '—' : isMetric ? String(Math.round(weight * 2) / 2) : String(Math.round(weight / KG_PER_LB))}
          onStep={(d) => setKg(weight === null ? 70 : Math.min(500, Math.max(15, isMetric ? Math.round(weight * 2) / 2 + d * 0.5 : (Math.round(weight / KG_PER_LB) + d) * KG_PER_LB)))} />
      </Fields>
      </Highlight>
      {height !== null || weight !== null ? (
        <PlainAction label="Clear body details" captureId="a-edit-body-clear" chevron={null} onPress={() => { setCm(null); setKg(null); }} />
      ) : null}
    </Sheet>
  );
}

export function InjurySheet({ visible, answer, onClose, save, onSaved }: {
  visible: boolean; answer: InjuryAnswer; onClose: () => void;
  save: SaveProfilePort; onSaved?: () => void;
}) {
  const [draft, setDraft] = useState<InjuryAnswer | null>(null);
  const close = () => { setDraft(null); onClose(); };
  const { busy, run, notice } = useSheetSave<Profile>(close, { onSaved });
  const value = draft ?? answer;
  const changedAreas = JSON.stringify([...value.areas].sort()) !== JSON.stringify([...answer.areas].sort());
  const dirty = changedAreas || value.note.trim() !== answer.note.trim();
  return (
    <Sheet visible={visible} large title="Anything we should work around?" onClose={close} closeTestID="a-injury-close" testID="a-edit-injury-sheet"
      actions={(
        <PrimaryAction label="Save changes" captureId="a-edit-injury-save" loading={busy} disabled={!dirty}
          onPress={() => void run(() => save({ injuryHistory: serializeInjury({ ...value, skipped: false, worsening: changedAreas ? null : value.worsening }) }))} />
      )}>
      {notice}
      <Txt role="body" tone="secondary">Old injuries, sore spots or surgeries. This isn’t a diagnosis.</Txt>
      <ChipSet>
        {AREAS.map((a) => {
          const on = value.areas.includes(a.key);
          return <ChipChoice key={a.key} testID={`a-edit-injury-${a.key}`} label={a.label} selected={on}
            onPress={() => setDraft({ ...value, areas: on ? value.areas.filter((k) => k !== a.key) : [...value.areas, a.key as InjuryArea] })} />;
        })}
      </ChipSet>
      <TextAnswer label="Anything to add?" value={value.note} onChangeText={(note) => setDraft({ ...value, note })} placeholder="Type it"
        multiline maxLength={3000} testID="a-edit-injury-note" />
      <Footnote text={`${value.note.length} of 3000 characters`} testID="a-edit-injury-count" />
    </Sheet>
  );
}

/* ---------------- access ---------------- */

export function AccessScreen({ resources, entitlements, backLabel, onBack, onChanged, onMemberships, onUnauthenticated }: {
  resources: FormResources; entitlements: Entitlements | null; backLabel: string; onBack: () => void;
  onChanged: (entitlements: Entitlements) => void; onMemberships?: () => void; onUnauthenticated: () => void;
}) {
  const [code, setCode] = useState('');
  const { busy, run: single } = useBusy();
  const [banner, setBanner] = useState<Banner>(null);
  const redeem = useCommandKey();
  const grant = activeGrant(entitlements);
  const purchasesConfigured = !!entitlements && entitlements.purchases.status !== 'unconfigured';
  const normalized = code.trim();
  const valid = /^[A-Za-z0-9_-]{3,64}$/.test(normalized);

  const submit = (): Promise<void> => single(async () => {
    if (!valid) return;
    setBanner(null);
    const key = redeem.keyFor({ op: 'redeem', code: normalized });
    try {
      await resources.redeem(normalized, key);
      redeem.settle();
      onChanged(await resources.entitlements());
      setCode('');
    } catch (error) {
      if (error instanceof ApiError && error.effectUnknown) {
        setBanner({ kind: 'error', text: error.message, retry: () => void submit() }); // same key and code
      } else {
        redeem.settle();
        if (error instanceof ApiError && error.status === 401) onUnauthenticated();
        else setBanner({ kind: 'error', text: errorCopy(error) });
      }
    }
  });

  return (
    <Screen testID="screen-access" nav={<Nav back={backLabel} onBack={onBack} />}>
      <Gutter><Title text="Form access" testID="a-access-title" /></Gutter>
      {grant ? (
        <Section>
          <Notice kind="success" captureId="a-access-active"
            text={grant.expiresAt ? `Form access is active until ${shortDate(grant.expiresAt)}. You won’t be charged.` : 'Form access is active. You won’t be charged.'} />
          <View>
            <AccountRow label="Granted by" value={sourceLabel(grant.source)} />
            <AccountRow label="Charges" value="None" />
            <AccountRow label="Renews" value={grant.source === 'apple' ? 'Through the App Store' : grant.expiresAt ? `No, ends ${shortDate(grant.expiresAt)}` : 'No end date'} last />
          </View>
        </Section>
      ) : (
        <>
          <Gutter><Subtitle text="Have a family or promo code? Redeem it here. Codes never charge you." /></Gutter>
          <Section style={s.gap16}>
            {banner ? <Notice kind={banner.kind === 'success' ? 'success' : banner.kind} text={banner.text} captureId="a-access-error" announce
              action={banner.retry ? { label: 'Try again', onPress: banner.retry } : null} /> : null}
            <TextAnswer label="Code" value={code} onChangeText={setCode} placeholder="Enter your code" testID="a-code-field"
              autoCapitalize="characters" maxLength={64} error={!!banner && !banner.retry} onSubmitEditing={() => void submit()} />
            <PrimaryAction label="Redeem code" captureId="a-redeem" disabled={!valid} loading={busy} onPress={() => void submit()} />
            {purchasesConfigured && onMemberships ? (
              <View style={s.memberships}>
                <Txt role="bodyStrong">Memberships</Txt>
                <Txt role="meta" tone="secondary">Purchases go through the App Store. In test builds they use Apple’s sandbox and nothing is charged.</Txt>
                <OutlineAction label="See membership options" testID="a-see-memberships" onPress={onMemberships} />
              </View>
            ) : null}
          </Section>
        </>
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  bottom: { marginBottom: t.space.s24 },
  report: { gap: t.space.s8 },
  gap16: { gap: t.space.s16 },
  memberships: { marginTop: t.space.s48, gap: t.space.s12 },
});
