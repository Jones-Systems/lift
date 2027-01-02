import { useEffect, useLayoutEffect, useState, type ReactNode } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { signInMethodLabel } from '../api/settings';
import type { SettingsSlotContext } from '../features/contract';
import { activeGrant, sourceLabel } from '../features/account/AccountScreens';
import { EQUIPMENT, EXPERIENCE, GOALS, MAX_GOALS, areasList, coachStyleOf, heightLabel, parseInjury, weightLabel } from '../features/onboarding/model';
import { shortDate } from '../features/shared/copy';
import { BuildInfo } from '../features/shared/BuildInfo';
import { freeRelease } from '../api/client';
import { PolicyRows, policyLinks } from '../features/shared/policyLinks';
import { L, t } from '../features/shared/tokens';
import {
  AccountRow, ChoiceRow, Choices, Footnote, Gutter, Nav, Notice, PlainAction, PrimaryAction,
  Screen, Segmented, Sheet, StatusLine, Subtitle, Title, ToggleRow, Txt,
} from '../features/shared/ui';
import { LoadingSkeleton } from '../variants/a/components';
import { useTextScale } from '../variants/a/theme';
import { securityActions } from '../features/credentials/model';
import { DetailSheets, type Detail } from './DetailSheets';
import { ReminderSheet } from './ReminderSheet';
import { createSettingsController, type CommandState, type SessionCommand, type SettingsRow, type SettingsScreenProps } from './model';

export function useSettingsScreenModel(ctx: SettingsSlotContext) {
  const [controller] = useState(() => createSettingsController(ctx));
  const [{ snapshot, completedSession }, setState] = useState(() => ({
    snapshot: controller.snapshot(), completedSession: null as SessionCommand | null,
  }));

  // The shell keys this subtree by sessionKey, including a fresh sign-in of the same account.
  // Reset on effect setup also makes React's development setup/cleanup replay safe.
  useLayoutEffect(() => {
    controller.reset(ctx);
    const unsubscribe = controller.subscribe(() => {
      const next = controller.snapshot();
      setState(previous => ({ snapshot: next,
        completedSession: previous.snapshot.session?.command === 'revokeOtherSessions' &&
          previous.snapshot.session.state.status === 'pending' && next.active &&
          next.command.status === 'idle' && next.session === null
          ? 'revokeOtherSessions' : next.command.status === 'pending' ? null : previous.completedSession,
      }));
    });
    setState({ snapshot: controller.snapshot(), completedSession: null });
    return () => { unsubscribe(); controller.dispose(); };
  }, [controller]);
  useLayoutEffect(() => { controller.update(ctx); }, [controller, ctx]);
  // Returning from the Settings app (Open Settings) can change notification permission.
  const hasReminders = !!ctx.reminders;
  useEffect(() => {
    if (!hasReminders) return;
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') void controller.refreshReminderPermission();
    });
    return () => subscription.remove();
  }, [controller, hasReminders]);

  return { ...ctx, ...controller.events(), snapshot, completedSession, retryCommand: controller.retry };
}

type SettingsViewModel = ReturnType<typeof useSettingsScreenModel>;

export function SettingsSlot(ctx: SettingsSlotContext) {
  return <SettingsScreen {...ctx} />;
}

export function SettingsScreen(ctx: SettingsScreenProps) {
  return <SessionSettings key={ctx.account.accountId} ctx={ctx} />;
}

function SessionSettings({ ctx }: { ctx: SettingsSlotContext }) {
  const model = useSettingsScreenModel(ctx);
  const [page, setPage] = useState<'settings' | 'privacy' | 'body-choices'>('settings');
  const [showClosure, setShowClosure] = useState(false);
  const [showExport, setShowExport] = useState(false);
  const [confirmation, setConfirmation] = useState<SessionCommand | null>(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [otherSessionsSaved, setOtherSessionsSaved] = useState(false);
  const { snapshot } = model;

  useLayoutEffect(() => {
    if (model.completedSession === 'revokeOtherSessions') {
      setConfirmation(null);
      setOtherSessionsSaved(true);
    }
  }, [model.completedSession]);
  // Closing the sheet keeps the person signed in, including when the answer only fails to arrive afterwards.
  const dropSession = confirmation === null && snapshot.session !== null && !snapshot.busy;
  useLayoutEffect(() => { if (dropSession) model.onDropSession(); }, [dropSession]);

  if (!snapshot.active || !snapshot.account || !snapshot.facts) return null;
  const { account, facts, appModeControl } = snapshot;
  const { profile, preferences } = account;
  const blocked = snapshot.busy || snapshot.command.status === 'unknown' ||
    (snapshot.settings.status === 'ready' && snapshot.settings.refreshing);
  const injury = parseInjury(profile.injuryHistory);
  const body = [profile.heightCm !== null ? heightLabel(profile.heightCm, preferences.heightUnit) : null,
    profile.weightKg !== null ? weightLabel(profile.weightKg, preferences.loadUnit) : null].filter(Boolean).join(', ');
  const entitlements = ctx.entitlements?.accountId === account.accountId ? ctx.entitlements : null;
  const grant = activeGrant(entitlements);
  const access = grant
    ? grant.environment === 'Sandbox' ? 'Test access · no charge'
      : `${sourceLabel(grant.source)} · ${grant.expiresAt ? `active until ${shortDate(grant.expiresAt)}` : 'No end date'}`
    : entitlements ? 'Not active' : undefined;
  const openConfirmation = (command: SessionCommand) => {
    if (snapshot.session?.state.status === 'unknown') setConfirmation(snapshot.session.command);
    else if (!blocked) { setOtherSessionsSaved(false); setConfirmation(command); }
  };
  const credentialActions = securityActions(ctx.settings, account.accountId);
  const openSecurity = ctx.openAccountSecurity && (credentialActions.changePassword || credentialActions.changeEmail)
    ? () => { if (!blocked) ctx.openAccountSecurity?.(); } : undefined;
  // A host edit port keeps priority; without one these answers are edited here, on the screen that shows them.
  const openDetail = (row: SettingsRow, target: Detail) => { if (ctx.openEdit) model.onRow(row); else setDetail(target); };
  const sessionState = confirmation && snapshot.session?.command === confirmation ? snapshot.session.state : null;
  const reminderBlocked = blocked || snapshot.reminderAccess.requesting || snapshot.reminderAccess.sheet !== null;
  const reminderIntent = snapshot.intent && 'remindersEnabled' in snapshot.intent ? snapshot.intent.remindersEnabled : undefined;
  const reminderValue = typeof reminderIntent === 'boolean' ? reminderIntent : facts.reminders.value === true;
  const closeConfirmation = () => setConfirmation(null);
  const closure = ctx.lifecycle?.accountClosureEnabled && ctx.lifecycle.context.isCurrent() ? ctx.lifecycle.context : null;
  if (showClosure && closure) {
    const { AccountLifecycleScreen } = require('../account-lifecycle/AccountLifecycleScreen') as typeof import('../account-lifecycle/AccountLifecycleScreen');
    return <AccountLifecycleScreen context={closure} backLabel={page === 'privacy' ? 'Privacy & data' : 'Settings'}
      onBack={() => setShowClosure(false)} />;
  }
  if (page === 'body-choices') {
    const { BodyFlow } = require('../body/BodyFlow') as typeof import('../body/BodyFlow');
    return <BodyFlow accountId={account.accountId} appMode={ctx.appMode} entry="choices" onClose={() => setPage('privacy')} />;
  }
  const exporter = facts.accountExport && ctx.lifecycle?.accountExport?.isCurrent() ? ctx.lifecycle.accountExport : null;
  if (showExport && exporter) {
    const { AccountExportScreen } = require('../account-lifecycle/AccountExportScreen') as typeof import('../account-lifecycle/AccountExportScreen');
    return <AccountExportScreen source={exporter} backLabel="Privacy & data" onBack={() => setShowExport(false)} />;
  }
  const deletion = closure && facts.accountDeletion.available ? <PlainAction label="Delete account" captureId="a-row-deletion" disabled={blocked}
    onPress={() => { if (!blocked && closure.isCurrent()) setShowClosure(true); }} />
    : <StatusLine text={facts.accountDeletion.description} testID="a-deletion-status" />;

  return <>
    {page === 'privacy' ? <PrivacyScreen model={model} deletion={<>
      {exporter ? <PlainAction label="Export your data" captureId="a-row-export" disabled={blocked}
        onPress={() => { if (!blocked && exporter.isCurrent()) setShowExport(true); }} /> : null}
      {deletion}
    </>} onBack={() => setPage('settings')}
      onBodyChoices={ctx.openBody ? () => setPage('body-choices') : undefined} /> : (
      <Screen testID="screen-settings" nav={<Nav back="Today" onBack={model.onBack} />}>
        <Gutter>
          <Title text="Settings" testID="a-settings-title" />
          <View testID="a-settings-identity"><Subtitle text={[profile.name.trim(), facts.email].filter(Boolean).join(' · ')} /></View>
        </Gutter>
        <SettingsGroup heading="App experience" first testID="a-mode-group">
          <View style={s.choiceGroup}>
            <Choices label="App experience">
              {(['basic', 'advanced'] as const).map(mode => {
                const state = appModeControl.requested === mode &&
                  (appModeControl.state.status === 'pending' || appModeControl.state.status === 'unknown')
                  ? appModeControl.state.status : undefined;
                // Additive shared ChoiceRow state props are owned by the shell integration lane.
                const stateProps: { state?: 'pending' | 'unknown'; disabled: boolean } = { state, disabled: blocked };
                return <ChoiceRow key={mode} {...stateProps} testID={`a-mode-${mode}`}
                  title={mode === 'basic' ? 'Basic' : 'Advanced'}
                  detail={mode === 'basic' ? 'Your next workout, one movement at a time, simple totals.'
                    : 'Set-by-set targets, cue controls and detailed stats.'}
                  selected={facts.appModeKnown && appModeControl.value === mode}
                  onPress={() => { if (!blocked && (!facts.appModeKnown || appModeControl.value !== mode)) model.onSelectAppMode(mode); }} />;
              })}
            </Choices>
          </View>
          <CommandNotice state={appModeControl.state} onRetry={snapshot.canRetry ? model.onRetryAppMode : undefined}
            testID="a-mode-unknown" retryID="a-mode-retry" />
          <Footnote testID="a-mode-footnote" text="Applies everywhere you use Form with this account. Switching never deletes plans, workouts or history." />
        </SettingsGroup>
        <SettingsGroup heading="Profile">
          <View>
            <AccountRow label="Name" value={profile.name.trim() || 'Not set'} testID="a-row-name" onPress={() => openDetail('profile.name', 'name')} />
            <AccountRow label="Age" value={profile.age === null ? 'Not shared' : String(profile.age)} testID="a-row-age" onPress={() => openDetail('profile.age', 'age')} />
            <AccountRow label="Body details" value={body || 'Not shared'} testID="a-row-body" onPress={() => openDetail('profile.body', 'body')} />
            <AccountRow label="Experience" value={EXPERIENCE.find(item => item.value === profile.trainingBackground)?.title ?? 'Not set'}
              testID="a-row-experience" onPress={() => openDetail('profile.background', 'experience')} />
            <AccountRow label="Goals" value={profile.goals.slice(0, MAX_GOALS).map(goal => GOALS.find(item => item.key === goal)?.title ?? goal).join(', ') || 'Not set'}
              testID="a-row-goals" onPress={() => openDetail('profile.goals', 'goals')} />
            <AccountRow label="Work around" value={injury.areas.length ? areasList(injury.areas) : injury.note ? 'Noted' : 'Nothing noted'}
              testID="a-row-injury" onPress={() => openDetail('profile.injuries', 'injuries')} last />
          </View>
        </SettingsGroup>
        <SettingsGroup heading="Training">
          <View>
            <AccountRow label="Plans" testID="a-row-plans" onPress={() => model.onRow('training.plans')} />
            {ctx.openWeek ? <AccountRow label="Your week" testID="a-row-week" onPress={ctx.openWeek} /> : null}
            <AccountRow label="How often and how long" value={`${preferences.trainingDaysPerWeek} days · ${preferences.sessionMinutes} min`}
              testID="a-row-schedule" onPress={() => openDetail('training.schedule', 'schedule')} />
            <AccountRow label="Equipment" value={preferences.equipment.map(key => EQUIPMENT.find(item => item.key === key)?.label ?? key).join(', ') || 'Not set'}
              testID="a-row-equipment" onPress={() => openDetail('training.equipment', 'equipment')} />
            <AccountRow label={freeRelease ? 'Communication style' : 'Coach style'} value={coachStyleOf(preferences)?.title ?? 'Not set'} testID="a-row-coach"
              onPress={() => openDetail('training.coach', 'coach')} last={!ctx.openCuesIndex && !ctx.openBaseline} />
            {ctx.openBaseline ? <AccountRow label="Starting check" testID="a-row-baseline" onPress={ctx.openBaseline} last={!ctx.openCuesIndex} /> : null}
            {ctx.openCuesIndex ? <AccountRow label="Cues" value="By movement" testID="a-row-cues" onPress={() => model.onRow('training.cues')} last /> : null}
          </View>
        </SettingsGroup>
        <SettingsGroup heading="Units">
          <View pointerEvents={blocked ? 'none' : 'auto'} accessibilityState={{ disabled: blocked }}>
            <UnitRow label="Weight"><Segmented testID="a-unit-load" label="Weight" disabled={blocked} selected={preferences.loadUnit}
              items={[{ value: 'kg', label: 'kg' }, { value: 'lb', label: 'lb' }]}
              onSelect={value => { if (!blocked) model.onSetPreference('loadUnit', value); }} /></UnitRow>
            <UnitRow label="Height" last><Segmented testID="a-unit-height" label="Height" disabled={blocked} selected={preferences.heightUnit}
              items={[{ value: 'cm', label: 'cm' }, { value: 'ft-in', label: 'ft in' }]}
              onSelect={value => { if (!blocked) model.onSetPreference('heightUnit', value); }} /></UnitRow>
          </View>
          {snapshot.preferenceWrite && snapshot.preferenceWrite.field !== 'appMode' && snapshot.preferenceWrite.field !== 'remindersEnabled'
            ? <CommandNotice state={snapshot.preferenceWrite.state} onRetry={snapshot.canRetry ? () => void model.retryCommand() : undefined} /> : null}
          <Footnote text="Form stores kilograms and centimetres and converts them for display." />
        </SettingsGroup>
        <SettingsGroup heading="Notifications">
          {facts.reminders.interactive ? <View pointerEvents={reminderBlocked ? 'none' : 'auto'}
            accessibilityState={{ disabled: reminderBlocked }}>
            <ToggleRow label="Workout reminders" testID="a-reminders" waiting={reminderBlocked} value={reminderValue}
              onValueChange={value => { if (!reminderBlocked) model.onSetReminders(value); }} />
            {facts.reminders.value ? <AccountRow label="Days and time" detail={facts.reminders.when} testID="a-reminders-times" last disabled={reminderBlocked}
              onPress={() => { if (!reminderBlocked) model.onEditReminders(); }} /> : null}
          </View> : <AccountRow label="Workout reminders" testID="a-reminders" last
            value={facts.reminders.value === null ? 'Not available' : facts.reminders.value ? 'On' : 'Off'} />}
          {facts.reminders.blocked || snapshot.reminderAccess.deniedAttempt ? <Notice kind="warning"
            captureId="a-reminders-denied" announce={snapshot.reminderAccess.deniedAttempt}
            text="Notifications for Form are turned off. Open Settings, tap Notifications, then allow notifications."
            action={{ label: 'Open Settings', captureId: 'a-reminders-open-settings', onPress: model.onOpenNotificationSettings }} />
            : <Footnote text={facts.reminders.description} testID="a-reminders-footnote" />}
          {snapshot.preferenceWrite?.field === 'remindersEnabled'
            ? <CommandNotice state={snapshot.preferenceWrite.state} onRetry={snapshot.canRetry ? () => void model.retryCommand() : undefined}
              testID="a-reminders-unknown" retryID="a-reminders-retry" /> : null}
        </SettingsGroup>
        <SettingsGroup heading="Privacy & data">
          <View>
            {ctx.openHealth ? <AccountRow label="Apple Health" testID="a-row-health" onPress={ctx.openHealth} /> : null}
            <AccountRow label="Privacy & data" detail="Voice answers, form checks, body data, your account" testID="a-row-privacy"
              onPress={() => setPage('privacy')} last={!ctx.openBody} />
            {ctx.openBody ? <AccountRow label="Body assessment" testID="a-row-body-assessment" onPress={() => model.onRow('privacy')} last /> : null}
          </View>
        </SettingsGroup>
        {!freeRelease ? <SettingsGroup heading="Form access">
          <AccountRow label="Form access" detail={access} testID="a-row-access" onPress={() => model.onRow('access')} last={!ctx.openMembership} />
          {ctx.openMembership ? <AccountRow label="Redeem a code" testID="a-row-promo" onPress={() => model.onRow('promo')} last /> : null}
        </SettingsGroup> : null}
        <SettingsGroup heading="Sign-in & security">
          {snapshot.settings.status === 'loading' ? <>
            <LoadingSkeleton />
            <PlainAction label="Try again" chevron={null} disabled={blocked} onPress={model.onRefresh} />
          </> : snapshot.settings.status === 'error' ? <Notice kind="error" announce text={snapshot.settings.error.message}
            action={{ label: 'Try again', onPress: model.onRefresh }} /> : <>
            <View>{facts.signInMethods.map((method, index) => <AccountRow key={method}
              label={signInMethodLabel(method, facts.phoneSuffix)}
              value={method === 'emailPassword' ? facts.email : method === 'phone' ? undefined : 'Connected'}
              testID={`a-row-sign-in-${method}`} onPress={method === 'emailPassword' ? openSecurity : undefined}
              last={index === facts.signInMethods.length - 1} />)}</View>
            {snapshot.settings.refreshError ? <Notice kind="error" announce text={snapshot.settings.refreshError.message}
              action={{ label: 'Try again', onPress: model.onRefresh }} /> : null}
          </>}
          {facts.sessionCommands.includes('revokeOtherSessions') ? <PlainAction label="Sign out of other devices" tone="ink" chevron={null}
            captureId="a-revoke-others" disabled={blocked && snapshot.session?.command !== 'revokeOtherSessions'}
            onPress={() => openConfirmation('revokeOtherSessions')} /> : null}
          {facts.sessionCommands.includes('revokeAllSessions') ? <PlainAction label="Sign out everywhere" tone="ink" chevron={null}
            captureId="a-revoke-all" disabled={blocked && snapshot.session?.command !== 'revokeAllSessions'}
            onPress={() => openConfirmation('revokeAllSessions')} /> : null}
          {otherSessionsSaved ? <Notice kind="success" announce text="Signed out of your other devices." /> : null}
          {!freeRelease ? <Footnote text="Signing out of Form doesn't sign you out of Apple or Google, and it doesn't cancel a membership." /> : null}
        </SettingsGroup>
        {ctx.openCommunitySettings || ctx.openFeatureRequests ? <SettingsGroup>
          <View>
            {ctx.openCommunitySettings ? <AccountRow label="Groups & sharing" testID="a-row-community"
              onPress={() => model.onRow('community.privacy')} last={!ctx.openFeatureRequests} /> : null}
            {ctx.openFeatureRequests ? <AccountRow label="Feature requests" testID="a-row-feature-requests"
              onPress={() => model.onRow('community.featureRequests')} last /> : null}
          </View>
        </SettingsGroup> : null}
        <SettingsGroup>
          <PlainAction label="Sign out" tone="ink" chevron={null} captureId="a-sign-out"
            disabled={blocked && snapshot.session?.command !== 'signOut'} onPress={() => openConfirmation('signOut')} />
          {deletion}
          {!freeRelease ? <BuildInfo key={ctx.resources.api.baseURL} apiBaseUrl={ctx.resources.api.baseURL} /> : null}
        </SettingsGroup>
      </Screen>
    )}
    <DetailSheets open={detail} profile={profile} preferences={preferences} onClose={() => setDetail(null)}
      saveProfile={ctx.saveProfile} savePreferences={ctx.savePreferences} reload={ctx.reload} />
    <ReminderSheet access={snapshot.reminderAccess} trainingDaysPerWeek={preferences.trainingDaysPerWeek}
      onConfirm={model.onConfirmReminders} onClose={model.onDismissReminders} />
    <Sheet visible={confirmation !== null} title={confirmation ? sessionTitles[confirmation] : ''}
      onClose={closeConfirmation} testID="a-signout-sheet" closeTestID="a-signout-close"
      actions={<>
        <PrimaryAction label={confirmation ? sessionLabels[confirmation] : 'Sign out'} captureId="a-signout-confirm"
          loading={sessionState?.status === 'pending'} disabled={blocked}
          onPress={() => { if (confirmation && !blocked) model.onSessionCommand(confirmation); }} />
        <PlainAction label="Cancel" chevron={null} placement="centered" captureId="a-signout-cancel" onPress={closeConfirmation} />
      </>}>
      <Txt tone="secondary">Your plans, workouts and settings stay in your account. Sign in again to see them.</Txt>
      {sessionState && (sessionState.status === 'unknown' || sessionState.status === 'failed') ? <Notice announce
        kind={sessionState.status === 'unknown' ? 'warning' : 'error'}
        text={confirmation === 'revokeOtherSessions' ? "We couldn't confirm your other devices were signed out."
          : confirmation === 'revokeAllSessions' ? 'You may still be signed in. Check your connection and try again.'
            : "You're still signed in. Check your connection and try again."}
        action={sessionState.status === 'unknown' ? snapshot.canRetry ? { label: 'Try again', onPress: model.onRetrySession } : null
          : { label: 'Try again', onPress: () => { if (confirmation) model.onSessionCommand(confirmation); } }} /> : null}
    </Sheet>
  </>;
}

const sessionLabels: Record<SessionCommand, string> = {
  signOut: 'Sign out', revokeOtherSessions: 'Sign out of other devices', revokeAllSessions: 'Sign out everywhere',
};
const sessionTitles: Record<SessionCommand, string> = {
  signOut: 'Sign out of Form on this iPhone?',
  revokeOtherSessions: "Sign out of Form on your other devices? You'll stay signed in here.",
  revokeAllSessions: 'Sign out of Form everywhere, including this iPhone?',
};

type PrivacyFact = Readonly<{ label: string; detail: string }>;
/** What the app does today. Button names must match Form Check and Body Scan; tests/renderer/settings-privacy checks them. */
const PRIVACY = {
  voice: 'When you answer by voice, Apple’s speech recognition on this iPhone turns it into text. Form doesn’t record an audio file or upload your voice. The text is saved to your account as part of your answer.',
  formCheck: [
    { label: 'What’s saved', detail: 'Nothing, unless you tap Save to Progress. Then your account keeps the lift, the numbers for each rep, the bar path, scores and tips, and the workout set if you started from one.' },
    { label: 'Your video', detail: 'Form reviews it on this iPhone and doesn’t upload it. Form deletes its own copy after the review. A video you chose from Photos stays in Photos.' },
    { label: 'Delete a saved check', detail: 'Open it from Progress or from its workout, then tap Delete. Progress shows the newest three for each lift.' },
  ],
  bodyScan: [
    { label: 'What’s saved', detail: 'Nothing, unless you tap Save to profile. Then your account keeps the proportion results and details about the capture, such as camera tilt. Form Check can use a saved scan to adjust what it expects.' },
    { label: 'Your photos', detail: 'Form measures them on this iPhone and doesn’t save or upload them.' },
    { label: 'Delete a saved scan', detail: 'Open Body assessment in Settings, then tap Delete saved scan. It shows your newest scan first.' },
  ],
  body: 'Lengths you enter in Body assessment clear when you leave it. Height and weight in your profile are saved to your account.',
} as const satisfies Record<string, string | readonly PrivacyFact[]>;

function PrivacyFacts({ facts }: { facts: readonly PrivacyFact[] }) {
  return <View>{facts.map((fact, index) =>
    <AccountRow key={fact.label} label={fact.label} detail={fact.detail} last={index === facts.length - 1} />)}</View>;
}

function PrivacyScreen({ model, onBack, onBodyChoices, deletion }: {
  model: SettingsViewModel; onBack: () => void; onBodyChoices?: () => void; deletion: ReactNode;
}) {
  const body = model.bodyPrivacy, links = policyLinks();
  return <Screen testID="screen-settings-privacy" nav={<Nav back="Settings" onBack={onBack} />}>
    <Gutter><Title text="Privacy & data" testID="a-privacy-title" /></Gutter>
    <SettingsGroup heading="Voice answers" first>
      <Txt role="body" tone="secondary" testID="a-voice-status">{PRIVACY.voice}</Txt>
    </SettingsGroup>
    <SettingsGroup heading="Form Check" testID="a-form-check-privacy">
      <PrivacyFacts facts={PRIVACY.formCheck} />
    </SettingsGroup>
    {body?.status === 'ready' && body.bodyScan ? <SettingsGroup heading="Body Scan" testID="a-body-scan-privacy">
      <PrivacyFacts facts={PRIVACY.bodyScan} />
    </SettingsGroup> : null}
    {freeRelease ? <SettingsGroup heading="Body measurements">
      <Footnote text="Lengths you enter stay on this phone for this visit. They clear when you leave Body assessment or the app." />
    </SettingsGroup> : <SettingsGroup heading="Body photos and measurements">
      {body?.status === 'ready' ? <>
        <View>{(['photos', 'derived', 'improvement'] as const).map((row, index, rows) => {
          const choice = body[row];
          const available = !!model.openBodyChoice && !/not available|not offered|unavailable/i.test(choice.value);
          return <AccountRow key={row} label={choice.label} value={choice.value} testID={`a-body-${row}`}
            onPress={available ? () => model.onBodyChoice(row) : undefined} last={!onBodyChoices && index === rows.length - 1} />;
        })}
          {onBodyChoices ? <AccountRow label="About these choices" testID="a-body-choices-page" onPress={onBodyChoices} last /> : null}
        </View>
        <Footnote text={PRIVACY.body} />
      </> : body?.status === 'loading' ? <LoadingSkeleton />
        : body?.status === 'error' ? <Notice kind="error" announce text={body.error.message} />
          : <StatusLine text={body?.reason ?? "Body assessment isn't available yet."} testID="a-body-status" />}
    </SettingsGroup>}
    <SettingsGroup heading="Your account">
      {deletion}
    </SettingsGroup>
    {links ? <SettingsGroup heading="Policies and help"><PolicyRows links={links} /></SettingsGroup> : null}
  </Screen>;
}

function CommandNotice({ state, onRetry, testID, retryID }: {
  state: CommandState; onRetry?: () => void; testID?: string; retryID?: string;
}) {
  if (state.status === 'idle' || state.status === 'pending') return null;
  return <Notice kind={state.status === 'unknown' ? 'warning' : state.status === 'conflict' ? 'info' : 'error'}
    text={state.status === 'unknown' ? "We couldn't confirm the change."
      : state.status === 'conflict' ? "Your settings changed on another device. We've loaded the latest." : state.error.message}
    captureId={testID} announce action={onRetry ? { label: 'Try again', captureId: retryID, onPress: onRetry } : null} />;
}

function SettingsGroup({ heading, first, children, testID }: {
  heading?: string; first?: boolean; children: ReactNode; testID?: string;
}) {
  return <Gutter style={[s.group, first && s.firstGroup]}><View testID={testID} style={s.groupContents}>
    {heading ? <Txt role="meta" tone="secondary" accessibilityRole="header">{heading}</Txt> : null}
    {children}
  </View></Gutter>;
}

function UnitRow({ label, children, last }: { label: string; children: ReactNode; last?: boolean }) {
  const { large } = useTextScale();
  return <View style={[s.unitRow, last && s.lastRow, large && s.unitRowLarge]}>
    <Txt role="bodyStrong">{label}</Txt>{children}
  </View>;
}

// Screen-only group/unit geometry comes from v2 app/settings-training.css and the shared token source.
const s = StyleSheet.create({
  group: { marginTop: L.settings.groupGap },
  firstGroup: { marginTop: t.space.s24 },
  groupContents: { gap: t.space.s8 },
  choiceGroup: { marginTop: t.space.s4 },
  unitRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: t.space.s12,
    minHeight: L.choice.minHeight, borderBottomWidth: t.stroke.divider, borderBottomColor: t.color.line },
  lastRow: { borderBottomWidth: t.space.s0 },
  unitRowLarge: { flexDirection: 'column', alignItems: 'flex-start', paddingVertical: t.space.s8 },
});
