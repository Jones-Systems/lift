import { useEffect, useLayoutEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { SettingsSlotContext } from '../features/contract';
import { activeGrant, sourceLabel } from '../features/account/AccountScreens';
import { EQUIPMENT, EXPERIENCE, GOALS, MAX_GOALS, areasList, coachStyleOf, heightLabel, parseInjury, weightLabel } from '../features/onboarding/model';
import { scheduleRowValue } from '../features/schedule/today';
import { useSchedule } from '../features/schedule/useSchedule';
import { shortDate } from '../features/shared/copy';
import { BuildInfo } from '../features/shared/BuildInfo';
import { ReturnAnchor, focusAccessibility } from '../features/shared/shellChrome';
import { L, t, variantTheme } from '../features/shared/tokens';
import {
  AccountRow, BusyIndicator, ChoiceRow, Choices, Footnote, Gutter, Highlight, Nav, Notice, PlainAction, PrimaryAction,
  Screen, Sheet, ShellStack, StatusLine, Subtitle, Title, Txt, selectionHaptic,
} from '../features/shared/ui';
import { LoadingSkeleton } from '../variants/a/components';
import { useTextScale } from '../variants/a/theme';
import {
  SESSION_COPY, SESSION_LIMITS, createSettingsController, preferenceSaving, reminderPreview,
  type CommandState, type SessionCommand, type SettingsScreenProps,
} from './model';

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

  return { ...ctx, ...controller.events(), snapshot, completedSession, retryCommand: controller.retry };
}

type SettingsViewModel = ReturnType<typeof useSettingsScreenModel>;
type SettingsPage = 'settings' | 'privacy';

export function SettingsSlot(ctx: SettingsSlotContext) {
  return <SettingsScreen {...ctx} />;
}

export function SettingsScreen(ctx: SettingsScreenProps) {
  return <SessionSettings key={ctx.account.accountId} ctx={ctx} />;
}

function SessionSettings({ ctx }: { ctx: SettingsSlotContext }) {
  const model = useSettingsScreenModel(ctx);
  const scheduleSnapshot = useSchedule(ctx.schedule);
  const [page, setPage] = useState<SettingsPage>('settings');
  /** Counts returns from Privacy & data; the Privacy row takes VoiceOver focus on each return (never on first open). */
  const [privacyReturns, setPrivacyReturns] = useState(0);
  const [showClosure, setShowClosure] = useState(false);
  const [confirmation, setConfirmation] = useState<SessionCommand | null>(null);
  const [otherSessionsSaved, setOtherSessionsSaved] = useState(false);
  const { snapshot } = model;

  useLayoutEffect(() => {
    if (model.completedSession === 'revokeOtherSessions') {
      setConfirmation(null);
      setOtherSessionsSaved(true);
    }
  }, [model.completedSession]);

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
  const reminders = reminderPreview(facts);
  const savingLoad = preferenceSaving(snapshot, 'loadUnit');
  const savingHeight = preferenceSaving(snapshot, 'heightUnit');
  const openConfirmation = (command: SessionCommand) => {
    if (snapshot.session?.state.status === 'unknown') setConfirmation(snapshot.session.command);
    else if (!blocked) { setOtherSessionsSaved(false); setConfirmation(command); }
  };
  const sessionState = confirmation && snapshot.session?.command === confirmation ? snapshot.session.state : null;
  const sessionPending = sessionState?.status === 'pending';
  const closeConfirmation = () => setConfirmation(null);
  const copy = confirmation ? SESSION_COPY[confirmation] : null;
  const openPrivacy = () => setPage('privacy');
  const closePrivacy = () => { setPrivacyReturns(count => count + 1); setPage('settings'); };

  const closure = ctx.lifecycle?.accountClosureEnabled && ctx.lifecycle.context.isCurrent() ? ctx.lifecycle.context : null;
  if (showClosure && closure) {
    const { AccountLifecycleScreen } = require('../account-lifecycle/AccountLifecycleScreen') as typeof import('../account-lifecycle/AccountLifecycleScreen');
    return <AccountLifecycleScreen context={closure} backLabel={page === 'privacy' ? 'Privacy & data' : 'Settings'}
      onBack={() => setShowClosure(false)} />;
  }
  const deletion = closure ? <PlainAction label="Review account deletion" captureId="a-row-deletion" disabled={blocked}
    onPress={() => { if (!blocked && closure.isCurrent()) setShowClosure(true); }} />
    : <StatusLine text="Account deletion isn't available yet." testID="a-deletion-status" last />;

  return <>
    {/* Privacy & data is a pushed sub-page: it slides in (a short crossfade under Reduce Motion) and slides back. */}
    <ShellStack routeKey={page} depth={page === 'privacy' ? 1 : 0}>
      {page === 'privacy' ? <PrivacyScreen model={model} deletion={deletion} onBack={closePrivacy} /> : (
        <Screen testID="screen-settings" nav={<Nav back={ctx.backLabel ?? 'Today'} onBack={model.onBack} />}>
          <Gutter>
            <Title text="Settings" testID="a-settings-title" />
            <View testID="a-settings-identity"><Subtitle text={[facts.displayName, facts.email].filter(Boolean).join(' · ')} /></View>
          </Gutter>

          <SettingsGroup heading="App experience" first testID="a-mode-group">
            <Highlight trigger={appModeControl.value} style={s.choiceGroup}>
              <Choices>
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
            </Highlight>
            <CommandNotice state={appModeControl.state} onRetry={snapshot.canRetry ? model.onRetryAppMode : undefined}
              testID="a-mode-unknown" retryID="a-mode-retry" />
            <Footnote testID="a-mode-footnote" text="Applies everywhere you use Form with this account. Switching never deletes plans, workouts or history." />
          </SettingsGroup>

          <SettingsGroup heading="Profile & training" testID="a-group-profile">
            <SettingsCard>
              <ValueRow label="Name" value={profile.name} testID="a-row-name" onPress={() => model.onRow('profile.name')} />
              <ValueRow label="Age" value={profile.age === null ? 'Not shared' : String(profile.age)} testID="a-row-age" onPress={() => model.onRow('profile.age')} />
              <ValueRow label="Body details" value={body || 'Not shared'} testID="a-row-body" onPress={() => model.onRow('profile.body')} />
              <ValueRow label="Experience" value={EXPERIENCE.find(item => item.value === profile.trainingBackground)?.title ?? 'Not set'}
                testID="a-row-experience" onPress={() => model.onRow('profile.background')} />
              <ValueRow label="Goals" value={profile.goals.slice(0, MAX_GOALS).map(goal => GOALS.find(item => item.key === goal)?.title ?? goal).join(', ') || 'Not set'}
                testID="a-row-goals" onPress={() => model.onRow('profile.goals')} />
              <ValueRow label="Work around" value={injury.areas.length ? areasList(injury.areas) : injury.note ? 'Noted' : 'Nothing noted'}
                testID="a-row-injury" onPress={() => model.onRow('profile.injuries')} last />
            </SettingsCard>
            <SettingsCard>
              <CardRow><AccountRow label="Plans" testID="a-row-plans" onPress={() => model.onRow('training.plans')} /></CardRow>
              <ValueRow label="Equipment" value={preferences.equipment.map(key => EQUIPMENT.find(item => item.key === key)?.label ?? key).join(', ')}
                testID="a-row-equipment" onPress={() => model.onRow('training.equipment')} />
              <ValueRow label="Coach style" value={coachStyleOf(preferences)?.title ?? 'Not set'} testID="a-row-coach"
                onPress={() => model.onRow('training.coach')} last={!ctx.openCuesIndex} />
              {ctx.openCuesIndex ? <CardRow><AccountRow label="Movements" value="Demos and cues" testID="a-row-cues"
                onPress={() => model.onRow('training.cues')} last /></CardRow> : null}
            </SettingsCard>
          </SettingsGroup>

          <SettingsGroup heading="Schedule & reminders" testID="a-group-schedule">
            <SettingsCard>
              <ValueRow label="Schedule" value={scheduleRowValue(scheduleSnapshot.view, preferences)}
                testID="a-row-schedule" onPress={() => model.onRow('training.schedule')} />
              <CardRow><AccountRow label="Workout reminders" testID="a-reminders" detail={reminders.detail} value={reminders.value} last /></CardRow>
            </SettingsCard>
            <Footnote text={facts.reminders.description} testID="a-reminders-footnote" />
          </SettingsGroup>

          <SettingsGroup heading="Preferences & units" testID="a-group-units">
            <SettingsCard>
              <Highlight trigger={`${preferences.loadUnit}|${preferences.heightUnit}`} tone="success" style={s.inset}>
                <UnitRow label="Weight" saving={savingLoad} savingLabel="Saving weight unit" savingID="a-unit-load-saving">
                  <UnitChoice testID="a-unit-load" label="Weight unit" selected={preferences.loadUnit} disabled={blocked} busy={savingLoad}
                    items={[{ value: 'kg', label: 'kg' }, { value: 'lb', label: 'lb' }]}
                    onSelect={value => { if (!blocked) model.onSetPreference('loadUnit', value); }} />
                </UnitRow>
                <UnitRow label="Height" saving={savingHeight} savingLabel="Saving height unit" savingID="a-unit-height-saving" last>
                  <UnitChoice testID="a-unit-height" label="Height unit" selected={preferences.heightUnit} disabled={blocked} busy={savingHeight}
                    items={[{ value: 'cm', label: 'cm' }, { value: 'ft-in', label: 'ft in' }]}
                    onSelect={value => { if (!blocked) model.onSetPreference('heightUnit', value); }} />
                </UnitRow>
              </Highlight>
            </SettingsCard>
            {snapshot.preferenceWrite && snapshot.preferenceWrite.field !== 'appMode'
              ? <CommandNotice state={snapshot.preferenceWrite.state} testID="a-unit-notice" retryID="a-unit-retry"
                onRetry={snapshot.canRetry ? () => void model.retryCommand() : undefined} /> : null}
            <Footnote text="Form stores kilograms and centimetres and converts them for display." />
          </SettingsGroup>

          <SettingsGroup heading="Privacy & security" testID="a-group-privacy">
            <SettingsCard>
              <FocusAnchor focusKey={privacyReturns}>
                <CardRow><AccountRow label="Privacy & data" detail="Voice answers, body photos, your account" testID="a-row-privacy"
                  onPress={openPrivacy} last={!ctx.openBody} /></CardRow>
              </FocusAnchor>
              {ctx.openBody ? <CardRow><AccountRow label="Body assessment" testID="a-row-body-assessment" onPress={() => model.onRow('privacy')} last /></CardRow> : null}
            </SettingsCard>
            <Txt role="meta" tone="secondary" accessibilityRole="header" style={s.subheading}>Sign-in methods</Txt>
            {snapshot.settings.status === 'loading' ? <>
              <LoadingSkeleton />
              <PlainAction label="Try again" chevron={null} disabled={blocked} onPress={model.onRefresh} />
            </> : snapshot.settings.status === 'error' ? <Notice kind="error" text={snapshot.settings.error.message}
              action={{ label: 'Try again', onPress: model.onRefresh }} /> : <>
              {facts.signInMethods.length ? <SettingsCard>{facts.signInMethods.map((method, index) => <CardRow key={method}><AccountRow
                label={method === 'emailPassword' ? 'Email and password' : method === 'apple' ? 'Apple' : method === 'google' ? 'Google'
                  : facts.phoneSuffix ? `Phone · ending ${facts.phoneSuffix}` : 'Phone'}
                value={method === 'emailPassword' ? facts.email : method === 'phone' ? undefined : 'Connected'}
                last={index === facts.signInMethods.length - 1} /></CardRow>)}</SettingsCard> : null}
              {snapshot.settings.refreshError ? <Notice kind="error" text={snapshot.settings.refreshError.message}
                action={{ label: 'Try again', onPress: model.onRefresh }} /> : null}
            </>}
          </SettingsGroup>

          {ctx.openCommunitySettings || ctx.openFeatureRequests ? <SettingsGroup heading="Community" testID="a-group-community">
            <SettingsCard>
              {ctx.openCommunitySettings ? <CardRow><AccountRow label="Groups & sharing" testID="a-row-community"
                onPress={() => model.onRow('community.privacy')} last={!ctx.openFeatureRequests} /></CardRow> : null}
              {ctx.openFeatureRequests ? <CardRow><AccountRow label="Feature requests" testID="a-row-feature-requests"
                onPress={() => model.onRow('community.featureRequests')} last /></CardRow> : null}
            </SettingsCard>
          </SettingsGroup> : null}

          <SettingsGroup heading="Access & sessions" testID="a-group-access">
            <SettingsCard>
              <CardRow><AccountRow label="Form access" detail={access} testID="a-row-access" onPress={() => model.onRow('access')}
                last={!ctx.openMembership} /></CardRow>
              {ctx.openMembership ? <CardRow><AccountRow label="Redeem a code" testID="a-row-promo" onPress={() => model.onRow('promo')} last /></CardRow> : null}
            </SettingsCard>
            <View style={s.sessionActions}>
              {facts.sessionCommands.includes('revokeOtherSessions') ? <PlainAction label={SESSION_COPY.revokeOtherSessions.action} tone="ink" chevron={null}
                captureId="a-revoke-others" disabled={blocked && snapshot.session?.command !== 'revokeOtherSessions'}
                onPress={() => openConfirmation('revokeOtherSessions')} /> : null}
              {facts.sessionCommands.includes('revokeAllSessions') ? <PlainAction label={SESSION_COPY.revokeAllSessions.action} tone="ink" chevron={null}
                captureId="a-revoke-all" disabled={blocked && snapshot.session?.command !== 'revokeAllSessions'}
                onPress={() => openConfirmation('revokeAllSessions')} /> : null}
              <PlainAction label={SESSION_COPY.signOut.action} tone="ink" chevron={null} captureId="a-sign-out"
                disabled={blocked && snapshot.session?.command !== 'signOut'} onPress={() => openConfirmation('signOut')} />
            </View>
            {otherSessionsSaved ? <Notice kind="success" captureId="a-revoke-others-done" announce text="Signed out of your other devices. You’re still signed in here." /> : null}
            <Footnote text={SESSION_LIMITS} />
            {deletion}
            <BuildInfo key={ctx.resources.api.baseURL} apiBaseUrl={ctx.resources.api.baseURL} />
          </SettingsGroup>
        </Screen>
      )}
    </ShellStack>
    <Sheet visible={confirmation !== null} title={copy ? copy.title : ''}
      onClose={closeConfirmation} testID="a-signout-sheet" closeTestID="a-signout-close"
      actions={<>
        <PrimaryAction label={copy ? copy.action : SESSION_COPY.signOut.action} captureId="a-signout-confirm"
          accessibilityLabel={sessionPending && copy ? copy.pending : undefined}
          loading={sessionPending} disabled={blocked}
          onPress={() => { if (confirmation && !blocked) model.onSessionCommand(confirmation); }} />
        <PlainAction label="Cancel" chevron={null} placement="centered" captureId="a-signout-cancel" disabled={sessionPending}
          onPress={closeConfirmation} />
      </>}>
      <Txt tone="secondary" testID="a-signout-detail">{copy ? copy.detail : ''}</Txt>
      <Footnote text={SESSION_LIMITS} />
      {copy && sessionState && (sessionState.status === 'unknown' || sessionState.status === 'failed') ? <Notice
        kind={sessionState.status === 'unknown' ? 'warning' : 'error'} captureId="a-signout-notice" announce
        text={sessionState.status === 'unknown' ? copy.unknown : copy.failed}
        action={sessionState.status === 'unknown' ? snapshot.canRetry ? { label: 'Try again', captureId: 'a-signout-retry', onPress: model.onRetrySession } : null
          : { label: 'Try again', captureId: 'a-signout-retry', onPress: () => { if (confirmation) model.onSessionCommand(confirmation); } }} /> : null}
    </Sheet>
  </>;
}

function PrivacyScreen({ model, onBack, deletion }: { model: SettingsViewModel; onBack: () => void; deletion: ReactNode }) {
  const body = model.bodyPrivacy;
  const title = useRef<View>(null);
  // VoiceOver moves to the sub-page title one frame after it mounts, without waiting for the push to settle.
  useEffect(() => {
    const frame = requestAnimationFrame(() => { focusAccessibility(title); });
    return () => cancelAnimationFrame(frame);
  }, []);
  return <Screen testID="screen-settings-privacy" nav={<Nav back="Settings" onBack={onBack} />}>
    <Gutter>
      <View ref={title} collapsable={false}><Title text="Privacy & data" testID="a-privacy-title" /></View>
      <Subtitle text="What Form keeps, and the choices you control." />
    </Gutter>
    <SettingsGroup heading="Voice answers" first>
      <SettingsCard><CardRow><StatusLine text="Voice answer availability hasn't been verified on this iPhone." testID="a-voice-status" last /></CardRow></SettingsCard>
    </SettingsGroup>
    <SettingsGroup heading="Body photos and measurements">
      {body?.status === 'ready' ? <>
        <SettingsCard>{(['photos', 'derived', 'improvement'] as const).map((row, index, rows) => {
          const choice = body[row];
          const available = !!model.openBodyChoice && !/not available|not offered|unavailable/i.test(choice.value);
          return <CardRow key={row}><AccountRow label={choice.label} value={choice.value} testID={`a-body-${row}`}
            onPress={available ? () => model.onBodyChoice(row) : undefined} last={index === rows.length - 1} /></CardRow>;
        })}</SettingsCard>
        <Footnote text="These are separate choices. Turning one on never turns on another." />
      </> : body?.status === 'loading' ? <LoadingSkeleton />
        : body?.status === 'error' ? <Notice kind="error" text={body.error.message} />
          : <SettingsCard><CardRow><StatusLine text={body?.reason ?? "Body assessment isn't available yet."} testID="a-body-status" last /></CardRow></SettingsCard>}
    </SettingsGroup>
    <SettingsGroup heading="Your account">
      <SettingsCard><CardRow>{deletion}</CardRow></SettingsCard>
    </SettingsGroup>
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
    {heading ? <Txt role="meta" tone="secondary" accessibilityRole="header" style={s.heading}>{heading}</Txt> : null}
    {children}
  </View></Gutter>;
}

/**
 * An inset grouped card: the active theme's card surface with clipped corners. Every child is a full-width row that
 * insets its own content (CardRow, ValueRow, an inset Highlight), so a change wash reaches the card edges.
 */
function SettingsCard({ children, testID }: { children: ReactNode; testID?: string }) {
  return <View testID={testID} style={s.card}>{children}</View>;
}

/** A plain row inside a card, inset like every other card row. */
function CardRow({ children }: { children: ReactNode }) {
  return <View style={s.inset}>{children}</View>;
}

/** A settings row whose displayed value washes briefly when it changes (a saved edit), never on first render. */
function ValueRow({ value, onPress, ...row }: ComponentProps<typeof AccountRow> & { value: string }) {
  return (
    <ReturnAnchor>{mark => (
      <Highlight trigger={value} tone="success" style={s.inset}>
        <AccountRow {...row} value={value} onPress={onPress ? () => { mark(); onPress(); } : undefined} />
      </Highlight>
    )}</ReturnAnchor>
  );
}

/**
 * Takes VoiceOver focus each time `focusKey` is set (or changes) while mounted. Used to hand focus back to the row
 * that opened a sub-page; a zero key (the first visit) never steals focus.
 */
function FocusAnchor({ focusKey, children }: { focusKey: number; children: ReactNode }) {
  const ref = useRef<View>(null);
  useEffect(() => {
    if (!focusKey) return undefined;
    const frame = requestAnimationFrame(() => { focusAccessibility(ref); });
    return () => cancelAnimationFrame(frame);
  }, [focusKey]);
  return <View ref={ref} collapsable={false}>{children}</View>;
}

function UnitRow({ label, children, last, saving, savingLabel, savingID }: {
  label: string; children: ReactNode; last?: boolean; saving?: boolean; savingLabel: string; savingID: string;
}) {
  const { large } = useTextScale();
  return <View style={[s.unitRow, last && s.lastRow, large && s.unitRowLarge]}>
    <View style={s.unitLabel}>
      <Txt role="bodyStrong">{label}</Txt>
      {saving ? <BusyIndicator size="inline" color={t.color.secondary} label={savingLabel} testID={savingID} /> : null}
    </View>
    {children}
  </View>;
}

/**
 * The unit segmented control. Unlike a pointer-blocked wrapper, a held control LOOKS held: muted segments, no press
 * feedback, and every segment reports `disabled` (and `busy` while its own write is in flight) to assistive tech.
 * Choosing the value already shown is a no-op, so a stray tap never sends a write.
 */
function UnitChoice<T extends string>({ items, selected, onSelect, testID, label, disabled, busy }: {
  items: readonly { value: T; label: string }[]; selected: T; onSelect: (value: T) => void; testID: string; label: string;
  disabled: boolean; busy: boolean;
}) {
  return (
    <View testID={testID} accessibilityRole="radiogroup" accessibilityLabel={label} accessibilityState={{ disabled, busy }}
      style={[s.segmented, disabled && s.segmentedHeld]}>
      {items.map(item => {
        const on = item.value === selected;
        return (
          <Pressable key={item.value} testID={`${testID}-${item.value}`} accessibilityRole="radio"
            accessibilityState={{ checked: on, disabled, busy }} disabled={disabled}
            onPress={() => { if (disabled || on) return; selectionHaptic(); onSelect(item.value); }}
            style={({ pressed }) => [s.segment, on && s.segmentSelected, on && disabled && s.segmentSelectedHeld, pressed && !on && s.segmentPressed]}>
            <Txt role="bodyStrong" tone={disabled ? 'secondary' : 'ink'}>{item.label}</Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

// Screen-only group/unit geometry comes from v2 app/settings-training.css and the shared token source. Cards take the
// active variant theme's card surface (fill, edge, radius, shadow), so all ten builds keep their own material.
const cardSurface = variantTheme?.surfaces.card;
const CARD_INSET = t.space.s16;
const s = StyleSheet.create({
  group: { marginTop: L.settings.groupGap },
  firstGroup: { marginTop: t.space.s24 },
  groupContents: { gap: t.space.s8 },
  heading: { marginLeft: t.space.s4 },
  subheading: { marginTop: t.space.s8, marginLeft: t.space.s4 },
  choiceGroup: { marginTop: t.space.s4 },
  card: {
    backgroundColor: cardSurface?.fill ?? t.color.surface,
    borderColor: cardSurface?.borderColor ?? t.color.line,
    borderWidth: cardSurface?.borderWidth ?? t.stroke.divider,
    borderRadius: cardSurface?.radius ?? t.radius.notice,
    ...(cardSurface ? { boxShadow: cardSurface.boxShadow } : null),
    borderCurve: 'continuous', overflow: 'hidden',
  },
  inset: { paddingHorizontal: CARD_INSET },
  sessionActions: { gap: t.space.s4 },
  unitRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: t.space.s12,
    minHeight: L.choice.minHeight, borderBottomWidth: t.stroke.divider, borderBottomColor: t.color.line },
  unitLabel: { flexDirection: 'row', alignItems: 'center', gap: t.space.s8, flexShrink: 1 },
  lastRow: { borderBottomWidth: t.space.s0 },
  unitRowLarge: { flexDirection: 'column', alignItems: 'flex-start', paddingVertical: t.space.s8 },
  segmented: {
    height: L.segmented.height, borderRadius: t.radius.capsule, backgroundColor: t.color.selection,
    padding: L.segmented.padding, flexDirection: 'row', alignSelf: 'flex-start',
  },
  segmentedHeld: { backgroundColor: t.color.disabledSurface },
  segment: {
    minWidth: L.segmented.segmentMinWidth, borderRadius: t.radius.capsule, alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: t.space.s16,
  },
  segmentSelected: { backgroundColor: t.color.surface, borderWidth: t.stroke.selection, borderColor: t.color.ink },
  segmentSelectedHeld: { borderColor: t.color.controlBorder },
  segmentPressed: { backgroundColor: t.color.line },
});
