// account + access (form-onboarding v1). Values come from the server; edits go through revision-guarded saves.
// Account deletion is one static row here: it says whether deletion is available. Settings holds the action.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ApiError, freeRelease } from '../../api/client';
import type { Account, AppMode, Capabilities, Entitlements, Preferences, Profile } from '../../api/domain';
import type { FormResources } from '../../api/resources';
import type { AccountSettings, SignInMethod } from '../../api/settings';
import type { SaveResult } from '../contract';
import { useBusy, useCommandKey } from '../shared/commands';
import { errorCopy, shortDate } from '../shared/copy';
import { useEditSheet, useEdits, type CommitResult } from '../shared/edits';
import {
  AREAS, CM_PER_IN, COACH_STYLES, KG_PER_LB, areasList, coachStyleOf, heightLabel, parseInjury, serializeInjury, weightLabel,
  type InjuryArea,
} from '../onboarding/model';
import { t } from '../shared/tokens';
import {
  AccountRow, ChipChoice, ChipSet, ChoiceRow, Choices, Fields, Gutter, InlineStatus, Nav, Notice, OutlineAction, PlainAction, PrimaryAction,
  RowGroup, Screen, Section, Segmented, Sheet, StepperField, Subtitle, TextAnswer, Title, Txt,
} from '../shared/ui';

type Banner = { kind: 'error' | 'info' | 'success'; text: string; retry?: () => void } | null;
type EditSheet = 'coach' | 'body' | 'injuries' | null;

// 'settings' is kept for source compatibility; DGR-001 (v2) removed the Account → Settings row.
export type AccountRowId = 'plans' | 'cues' | 'access' | 'settings' | 'body-assessment';

export function AccountScreen({ account, settings, capabilities, entitlements, planCount, hasBodySeam, onBack, onRow,
  savePreferences, saveProfile, signOut }: {
  account: Account;
  settings: AccountSettings | null;
  capabilities: Capabilities | null;
  entitlements: Entitlements | null;
  planCount: number;
  hasBodySeam: boolean;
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
      <Screen testID="screen-account" nav={<Nav back="Settings" onBack={onBack} />}>
        <Gutter>
          <Title text="Account" testID="a-account-title" />
          <Subtitle text={[profile.name, email].filter(Boolean).join(', ')} />
        </Gutter>
        {banner ? <Section tight><Notice kind={banner.kind} text={banner.text} announce action={banner.retry ? { label: 'Try again', onPress: banner.retry } : null} /></Section> : null}
        <RowGroup heading="Your training">
          <AccountRow label="Plans" value={`${planCount} ${planCount === 1 ? 'plan' : 'plans'}`} testID="a-row-plans" onPress={() => onRow('plans')} />
          <AccountRow label="Coach style" value={style?.title ?? 'Not set'} testID="a-row-coach" onPress={() => setSheet('coach')} />
          <AccountRow label="Cues" value="By movement" testID="a-row-cues" onPress={() => onRow('cues')} />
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
            {settings.identity.signInMethods.includes('facebook') ? <AccountRow label="Facebook" value="Connected" /> : null}
            <AccountRow label="Phone" value={methodValue('phone', settings, capabilities)} />
            <AccountRow label="Account deletion" value={settings.capabilities?.accountDeletion?.supported === true ? 'In Settings' : 'Unavailable'} testID="a-delete-status" last />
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
      <InjurySheet visible={sheet === 'injuries'} profile={profile} onClose={() => setSheet(null)} save={saveProfile} />
    </>
  );
}

function methodValue(method: SignInMethod, settings: AccountSettings, capabilities: Capabilities | null): string {
  if (settings.identity.signInMethods.includes(method)) return 'Connected';
  const status = method === 'emailPassword' ? capabilities?.authentication.emailPassword.status
    : capabilities?.authentication[method]?.status;
  return status && status !== 'unconfigured' ? 'Not connected' : 'Not set up yet';
}

export function activeGrant(entitlements: Entitlements | null) {
  return entitlements?.grants.find((g) => g.active) ?? null;
}

export function sourceLabel(source: string): string {
  if (source === 'preview') return 'Form Plus preview';
  if (source === 'promo') return 'Promo code';
  if (source === 'apple') return 'App Store';
  return source;
}

/* ---------------- edit sheets (onboarding answers, edited in place) ---------------- */

export function CoachSheet({ visible, preferences, onClose, save }: {
  visible: boolean; preferences: Preferences; onClose: () => void; save: SavePreferencesPort;
}) {
  // One answer: the two fields behind a style are always saved together.
  const { value, change, busy, submit, close, notice } = useEditSheet({
    saved: preferences, view: ({ coachVoice, communication }: Preferences) => ({ style: { coachVoice, communication } }),
    save: ({ style }) => save({ ...style }), onClose,
  });
  const picked = coachStyleOf(value.style);
  return (
    <Sheet visible={visible} title={freeRelease ? 'How should Form talk to you?' : 'How should your coach talk to you?'} onClose={close} closeTestID="a-coach-close"
      actions={<PrimaryAction label="Save changes" disabled={!picked} loading={busy} onPress={submit} />}>
      {notice}
      <Choices>
        {COACH_STYLES.map((c) => <ChoiceRow key={c.id} title={c.title} detail={c.detail} selected={picked?.id === c.id} onPress={() => change({ style: { ...c.prefs } })} />)}
      </Choices>
    </Sheet>
  );
}

type SavePreferencesPort = (changes: Partial<Omit<Preferences, 'revision'>>) => Promise<SaveResult<Preferences>>;
type SaveProfilePort = (changes: Partial<Omit<Profile, 'revision'>>) => Promise<SaveResult<Profile>>;

/* ---------------- body details: units, then measurements ---------------- */

export type BodyUnits = Readonly<{ heightUnit: Preferences['heightUnit']; loadUnit: Preferences['loadUnit'] }>;
export type BodyMeasurements = Readonly<{ heightCm: number | null; weightKg: number | null }>;

/**
 * Why a body-details save stopped. Units are saved FIRST and the measurements only once the units are confirmed. Each
 * phase reports its own result, and saving again continues from the phase that stopped.
 */
export type BodySaveProblem = Extract<CommitResult, { status: 'stale' | 'unknown' | 'failed' }> & (
  | { phase: 'units'; units: BodyUnits; measurementsSaved: boolean }
  | { phase: 'measurements'; unitsSaved: BodyUnits | null });

type StatusTone = 'success' | 'warning' | 'error' | 'info';
export type BodyOutcomeReport = {
  /** One line per phase that ran (units only when they changed); `null` when there was no unit change. */
  units: { tone: StatusTone; message: string } | null;
  measurements: { tone: StatusTone | 'pending'; message: string };
  notice: { kind: StatusTone; text: string; action: string | null };
};

const unitsName = (units: BodyUnits) => (units.heightUnit === 'cm' ? 'cm and kg' : 'feet and pounds');

/** What the sheet says after a save that did not finish: each phase separately, then one recovery line. */
export function bodyOutcomeReport(problem: BodySaveProblem): BodyOutcomeReport {
  const newer = 'then saves anything you’ve changed since.';
  if (problem.phase === 'units') {
    const measurements = problem.measurementsSaved ? { tone: 'success' as const, message: 'Height and weight: saved' }
      : { tone: 'pending' as const, message: 'Height and weight: not sent yet' };
    if (problem.status === 'unknown') return {
      units: { tone: 'warning', message: `Units: change to ${unitsName(problem.units)} not confirmed` }, measurements,
      notice: { kind: 'warning', action: 'Try again',
        text: `We couldn’t confirm your unit change${problem.measurementsSaved ? '' : ', so your height and weight haven’t been sent'}. Try again checks it first, ${newer}` },
    };
    if (problem.status === 'stale') return {
      units: { tone: 'info', message: 'Units: changed on another device' }, measurements,
      notice: { kind: 'info', action: null, text: 'Your units changed on another device, so your change wasn’t saved. We’ve loaded the latest; check them and save again.' },
    };
    return {
      units: { tone: 'error', message: 'Units: didn’t save' }, measurements,
      notice: { kind: 'error', action: 'Try again', text: `Your unit change wasn’t saved. ${errorCopy(problem.error)}` },
    };
  }
  const units = problem.unitsSaved ? { tone: 'success' as const, message: `Units: saved as ${unitsName(problem.unitsSaved)}` } : null;
  const kept = problem.unitsSaved ? 'Your units are saved. ' : '';
  if (problem.status === 'unknown') return {
    units, measurements: { tone: 'warning', message: 'Height and weight: not confirmed' },
    notice: { kind: 'warning', action: 'Try again', text: `${kept}We couldn’t confirm your height and weight. Try again checks them first, ${newer}` },
  };
  if (problem.status === 'stale') return {
    units, measurements: { tone: 'info', message: 'Height and weight: changed on another device' },
    notice: { kind: 'info', action: null, text: `${kept}Your height and weight changed on another device. We’ve loaded the latest; check them and save again.` },
  };
  return {
    units, measurements: { tone: 'error', message: 'Height and weight: didn’t save' },
    notice: { kind: 'error', action: 'Try again', text: `${kept}${errorCopy(problem.error)}` },
  };
}

const roundTenth = (value: number | null) => (value === null ? null : Math.round(value * 10) / 10);

export function BodySheet({ visible, profile, preferences, onClose, saveProfile, savePreferences }: {
  visible: boolean; profile: Profile; preferences: Preferences; onClose: () => void;
  saveProfile: SaveProfilePort; savePreferences: SavePreferencesPort;
}) {
  const unitEdits = useEdits({
    saved: preferences, view: ({ heightUnit, loadUnit }: Preferences): { units: BodyUnits } => ({ units: { heightUnit, loadUnit } }),
    save: ({ units }) => savePreferences({ ...units }), staleShowsLatest: true,
  });
  const measurementEdits = useEdits({
    saved: profile, view: ({ heightCm, weightKg }: Profile): BodyMeasurements => ({ heightCm, weightKg }),
    clean: ({ heightCm, weightKg }) => ({ heightCm: roundTenth(heightCm), weightKg: roundTenth(weightKg) }),
    save: (changes) => saveProfile(changes), staleShowsLatest: true,
  });
  /** The last save that did not finish; its report and recovery action stay until a new attempt. */
  const [problem, setProblem] = useState<BodySaveProblem | null>(null);
  const { busy, run } = useBusy();
  const close = () => { unitEdits.reset(); measurementEdits.reset(); setProblem(null); onClose(); };

  const { heightCm: height, weightKg: weight } = measurementEdits.value;
  const units = unitEdits.value.units;
  const isMetric = units.heightUnit === 'cm';
  const dirty = unitEdits.hasUnsaved() || measurementEdits.hasUnsaved();
  const unresolved = unitEdits.pending() !== null || measurementEdits.pending() !== null;
  const inches = height === null ? null : Math.round(height / CM_PER_IN);

  /** Save and Try again are the same action: each phase first settles its own unconfirmed save. */
  const save = () => run(async () => {
    let unitsSaved = problem?.phase === 'measurements' ? problem.unitsSaved : null;
    let measurementsSaved = false;
    setProblem(null);
    const saveMeasurements = async () => {
      const result = await measurementEdits.commit();
      if (result.status !== 'saved' && result.status !== 'closed') setProblem({ phase: 'measurements', ...result, unitsSaved });
      return result.status === 'saved';
    };
    if (measurementEdits.pending()) {
      if (!await saveMeasurements()) return;
      measurementsSaved = true;
    }
    if (unitEdits.pending() || unitEdits.hasUnsaved()) {
      const result = await unitEdits.commit();
      if (result.status === 'closed') return;
      if (result.status !== 'saved') {
        setProblem({ phase: 'units', ...result, units: unitEdits.pending()?.units ?? units, measurementsSaved });
        return;
      }
      unitsSaved = units;
    }
    if (!await saveMeasurements()) return;
    if (!unitEdits.hasUnsaved() && !measurementEdits.hasUnsaved()) close();
  });
  const report = problem ? bodyOutcomeReport(problem) : null;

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
            action={report.notice.action ? { label: report.notice.action, captureId: 'a-edit-body-retry', onPress: () => void save() } : null} />
        </View>
      ) : null}
      <Segmented testID="a-edit-body-units" label="Units" selected={isMetric ? 'metric' : 'imperial'}
        items={[{ value: 'metric', label: 'cm, kg' }, { value: 'imperial', label: 'ft, lb' }]}
        onSelect={(v) => unitEdits.change({ units: v === 'metric' ? { heightUnit: 'cm', loadUnit: 'kg' } : { heightUnit: 'ft-in', loadUnit: 'lb' } })} />
      <Fields>
        <StepperField label={isMetric ? 'Height, cm' : 'Height, ft in'} testID="a-edit-body-height"
          value={height === null || inches === null ? '—' : isMetric ? String(Math.round(height)) : `${Math.floor(inches / 12)}′ ${inches % 12}″`}
          onStep={(d) => measurementEdits.change({ heightCm: height === null || inches === null ? 170 : Math.min(260, Math.max(50, isMetric ? Math.round(height) + d : (inches + d) * CM_PER_IN)) })} />
        <StepperField label={isMetric ? 'Weight, kg' : 'Weight, lb'} testID="a-edit-body-weight"
          value={weight === null ? '—' : isMetric ? String(Math.round(weight * 2) / 2) : String(Math.round(weight / KG_PER_LB))}
          onStep={(d) => measurementEdits.change({ weightKg: weight === null ? 70 : Math.min(500, Math.max(15, isMetric ? Math.round(weight * 2) / 2 + d * 0.5 : (Math.round(weight / KG_PER_LB) + d) * KG_PER_LB)) })} />
      </Fields>
      {height !== null || weight !== null ? (
        <PlainAction label="Clear body details" captureId="a-edit-body-clear" chevron={null} onPress={() => measurementEdits.change({ heightCm: null, weightKg: null })} />
      ) : null}
    </Sheet>
  );
}

const areasInOrder = (areas: readonly InjuryArea[]) => AREAS.filter((a) => areas.includes(a.key)).map((a) => a.key);

export function InjurySheet({ visible, profile, onClose, save }: {
  visible: boolean; profile: Profile; onClose: () => void; save: SaveProfilePort;
}) {
  const { value: { injury: value }, saved, change, busy, submit, close, notice } = useEditSheet({
    saved: profile, view: ({ injuryHistory }: Profile) => ({ injury: parseInjury(injuryHistory) }),
    clean: ({ injury }) => ({ injury: { areas: areasInOrder(injury.areas), worsening: injury.worsening, note: injury.note.trim(), skipped: false } }),
    save: ({ injury }) => save(injury ? { injuryHistory: serializeInjury(injury) } : {}), onClose,
  });
  const setAreas = (areas: InjuryArea[]) => {
    // An answer about other areas says nothing about these.
    const unchanged = areasInOrder(areas).join() === areasInOrder(saved.injury.areas).join();
    change({ injury: { ...value, areas, worsening: unchanged ? saved.injury.worsening : null } });
  };
  return (
    <Sheet visible={visible} large title="Anything we should work around?" onClose={close} closeTestID="a-injury-close"
      actions={<PrimaryAction label="Save changes" loading={busy} onPress={submit} />}>
      {notice}
      <Txt role="body" tone="secondary">Old injuries, sore spots or surgeries. This isn’t a diagnosis.</Txt>
      <ChipSet>
        {AREAS.map((a) => {
          const on = value.areas.includes(a.key);
          return <ChipChoice key={a.key} label={a.label} selected={on}
            onPress={() => setAreas(on ? value.areas.filter((k) => k !== a.key) : [...value.areas, a.key])} />;
        })}
      </ChipSet>
      <TextAnswer label="Anything to add?" value={value.note} onChangeText={(note) => change({ injury: { ...value, note } })} placeholder="Type it" multiline maxLength={3000} />
    </Sheet>
  );
}

/* ---------------- access ---------------- */

export function AccessScreen({ resources, entitlements, backLabel, onBack, onChanged, onMemberships, onUnauthenticated, plusPreview }: {
  resources: FormResources; entitlements: Entitlements | null; backLabel: string; onBack: () => void;
  onChanged: (entitlements: Entitlements) => void; onMemberships?: () => void; onUnauthenticated: () => void;
  plusPreview?: boolean;
}) {
  const [code, setCode] = useState('');
  const { busy, run: single } = useBusy();
  const [banner, setBanner] = useState<Banner>(null);
  const redeem = useCommandKey();
  const grants = entitlements?.grants.filter((g) => g.active) ?? [];
  // Another grant may still charge, even alongside a code or preview.
  const noCharge = grants.every((g) => g.source === 'promo' || (g.source === 'preview' && g.environment === 'zero_charge'));
  const apple = grants.some((g) => g.source === 'apple');
  const expiries = grants.map((g) => g.expiresAt);
  const until = expiries.reduce((last, next) => (last && next ? (Date.parse(next) > Date.parse(last) ? next : last) : null), expiries[0] ?? null);
  const purchasesConfigured = !!entitlements && entitlements.purchases.status !== 'unconfigured';
  const normalized = code.trim();
  const valid = /^[A-Za-z0-9_-]{3,64}$/.test(normalized);

  const submit = (): Promise<void> => single(async () => {
    if (!valid) return;
    setBanner(null);
    const key = redeem.keyFor({ op: 'redeem', code: normalized });
    try { await resources.redeem(normalized, key); }
    catch (error) {
      if (error instanceof ApiError && error.effectUnknown) {
        setBanner({ kind: 'error', text: error.message, retry: () => void submit() }); // same key and code
        return;
      }
      redeem.settle();
      if (error instanceof ApiError && error.status === 401) return onUnauthenticated();
      setBanner({ kind: 'error', text: errorCopy(error) });
      // An earlier use may have given access this screen doesn't show yet.
      if (!(error instanceof ApiError && error.code === 'promo_already_redeemed')) return;
    }
    redeem.settle();
    await readAccess();
  });

  /** The code is spent by now, so trying again must only read the access it gave. */
  const readAccess = async (): Promise<void> => {
    try {
      onChanged(await resources.entitlements());
      setCode('');
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) onUnauthenticated();
      else setBanner({ kind: 'error', text: 'This code is on your account, but we couldn’t load your access. Try again.',
        retry: () => void single(async () => { setBanner(null); await readAccess(); }) });
    }
  };

  return (
    <Screen testID="screen-access" nav={<Nav back={backLabel} onBack={onBack} />}>
      <Gutter><Title text="Form access" testID="a-access-title" /></Gutter>
      {grants.length ? (
        <Section>
          <Notice kind="success" captureId="a-access-active"
            text={`Form access is active${until ? ` until ${shortDate(until)}` : ''}.${noCharge ? ' You won’t be charged.' : ''}`} />
          <View>
            <AccountRow label="Granted by" value={[...new Set(grants.map((g) => sourceLabel(g.source)))].join(', ')} last={!noCharge && !apple} />
            {noCharge ? <>
              <AccountRow label="Charges" value="None" />
              <AccountRow label="Renews" value={until ? `No, ends ${shortDate(until)}` : 'No end date'} last />
            </> : apple ? <AccountRow label="Billing" value="Through the App Store" last /> : null}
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
          </Section>
        </>
      )}
      {onMemberships && (plusPreview || (!grants.length && purchasesConfigured)) ? (
        <Section style={s.memberships}>
          <Txt role="bodyStrong">Memberships</Txt>
          <Txt role="meta" tone="secondary">{plusPreview ? 'You can skip payment for Form Plus on this account.'
            : 'Purchases go through the App Store. In test builds they use Apple’s sandbox and nothing is charged.'}</Txt>
          <OutlineAction label="See membership options" testID="a-see-memberships" onPress={onMemberships} />
        </Section>
      ) : null}
    </Screen>
  );
}

const s = StyleSheet.create({
  report: { gap: t.space.s8 },
  bottom: { marginBottom: t.space.s24 },
  gap16: { gap: t.space.s16 },
  memberships: { marginTop: t.space.s48, gap: t.space.s12 },
});
