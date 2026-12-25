import { useEffect, useState, type ReactNode } from 'react';
import { AppState, View } from 'react-native';
import { AccountRow, Gutter, Nav, Notice, PlainAction, PrimaryAction, Screen, Subtitle, TextAnswer, Title, Txt } from '../../features/shared/ui';
import { useAnnounce } from '../../features/shared/announce';
import { t } from '../../features/shared/tokens';
import type { ActivityEntry, ActivityItemInput } from '../contracts';
import type { ActivityDraft, DraftItem, DraftLoad } from '../drafts/model';
import { ACTIVITY_COPY, distanceText, durationText, formatCivilDate, loadText, paceText, relativeDayLabel, speedText, streakPresentation, thisYear, zoneName } from '../screens/model';
import { addCivilDays, localDateAt, parseCivilDate, validTimeZone } from '../drafts/dates';
import { failureText, pendingChannels, type ActivityActions, type ActivitySnapshot } from './presentation';

export function ActivityAction({ label, about, onPress, reason, busy, secondary, id, expanded }: {
  label: string; onPress: () => void; reason?: string | null; busy?: boolean; secondary?: boolean; id?: string; expanded?: boolean;
  /** What the button acts on, spoken after its label where the same label repeats on one screen. */
  about?: string;
}) {
  const disabled = !!reason || !!busy, name = about ? `${label}, ${about}` : label;
  return <View accessible={disabled} accessibilityRole={disabled ? 'button' : undefined} accessibilityLabel={disabled ? name : undefined}
    accessibilityHint={disabled ? reason ?? 'Wait a moment.' : undefined}
    accessibilityState={{ disabled, busy: !!busy }} style={{ gap: t.space.s4 }}>
    {secondary ? <PlainAction label={label} accessibilityLabel={about ? name : undefined} captureId={id} disabled={disabled} expanded={expanded} onPress={() => { if (!disabled) onPress(); }} chevron={null} />
      : <PrimaryAction label={label} accessibilityLabel={about ? name : undefined} captureId={id} disabled={disabled} loading={busy} onPress={() => { if (!disabled) onPress(); }} />}
    {reason ? <Txt role="meta" tone="secondary">{reason}</Txt> : null}
  </View>;
}
/** A wait that has just started, shown and said aloud. */
function Waiting({ text }: { text: string }) {
  useAnnounce(text);
  return <Txt role="body" tone="secondary">{text}</Txt>;
}
export function ActivityFrame({ title, back, onBack, children }: { title: string; back?: string; onBack?: () => void; children: ReactNode }) {
  return <Screen testID="screen-activity" page={title} nav={<Nav back={back} onBack={onBack} />}>
    <Gutter style={{ gap: t.space.s16 }}><Title text={title} />{children}</Gutter>
  </Screen>;
}
const UNCONFIRMED: Record<string, string> = {
  entry: ACTIVITY_COPY.unknownSave,
  void: 'We couldn’t confirm this was removed. Try again.',
  calendar: 'We couldn’t confirm your time zone was saved. Try again.',
};
export function ActivityStatus({ snapshot, actions }: { snapshot: ActivitySnapshot; actions: ActivityActions }) {
  const state = snapshot.consumer;
  if (!snapshot.available || !state) return <Notice announce kind="warning" text={snapshot.notice ?? 'You’ve been signed out. Sign in again to see your activity.'} />;
  const channels = pendingChannels(state);
  const lost = snapshot.integrityUnavailable || snapshot.custodyUnavailable;
  const unresolved = lost || channels.some(channel => !channelSaving(state, channel));
  return <>
    {snapshot.notice ? <Notice announce kind={lost ? 'warning' : 'info'} text={snapshot.notice} /> : null}
    {snapshot.busy && channels.length === 0 ? <Waiting text="Loading…" /> : null}
    {(state.draft.phase === 'saved' || state.voidIntent.phase === 'voided') && snapshot.receipt && snapshot.route !== 'detail' && !snapshot.integrityUnavailable
      ? <ActivityAction label="Show saved activity" busy={snapshot.busy} onPress={() => { void actions.showReceipt(); }} /> : null}
    {channels.map(channel => <View key={channel} style={{ gap: t.space.s8 }}>
      {channelSaving(state, channel) ? <Waiting text="Saving…" /> : <>
        <Notice announce kind="warning" text={UNCONFIRMED[channel] ?? 'We couldn’t confirm your last change. Try again.'} />
        {!lost ? <ActivityAction label="Try again" id={`activity-retry-${channel}`} onPress={() => { void actions.retry(channel); }}
          busy={snapshot.busy} reason={channels.length !== 1 ? 'More than one change is waiting. Go back and open Activity again.' : null} /> : null}
      </>}
    </View>)}
    {unresolved ? <View style={{ gap: t.space.s4 }}>
      <ActivityAction secondary label="Leave without confirming" id="activity-leave" busy={snapshot.busy} onPress={() => { actions.leaveUnconfirmed(); }} />
      <Txt role="meta" tone="secondary">If you leave, check that day’s activity before you log it again.</Txt>
    </View> : null}
    {!snapshot.notice && (state.draft.phase === 'rejected' || state.draft.phase === 'stale')
      ? <Notice announce kind="warning" text={state.draft.phase === 'stale' && state.draft.editTarget === null
        ? ACTIVITY_COPY.duplicateDraft : failureText(state.draft.error?.code, state.draft.error?.status)} /> : null}
    {(state.draft.phase === 'stale' && state.draft.editTarget !== null) || state.voidIntent.phase === 'stale'
      ? <ActivityAction secondary label="Load the latest version" onPress={() => { void actions.freshReview(); }} /> : null}
  </>;
}
function channelSaving(state: NonNullable<ActivitySnapshot['consumer']>, channel: string): boolean {
  const phase = channel === 'entry' ? state.draft.phase : channel === 'void' ? state.voidIntent.phase
    : channel === 'calendar' ? state.calendarIntent.phase : channel === 'schedule' ? state.scheduleIntent.phase
      : channel === 'personal-create' ? state.personalCreateIntent.phase : state.personalChangeIntent.phase;
  return phase === 'saving';
}
export const kindText = (kind: ActivityEntry['kind']) => kind === 'workout' ? 'Workout' : 'Exercise snack';
type Metrics = Pick<ActivityItemInput, 'durationSeconds' | 'distance' | 'pace' | 'speed'>;
/** An empty or unreadable number stays in a draft as NaN. It is left out here; the page says what to check. */
const entered = (value: number | undefined): value is number => Number.isFinite(value);
function metricsText(item: Metrics): string[] {
  return [durationText(item.durationSeconds), item.distance && entered(item.distance.value) ? distanceText(item.distance) : null,
    item.pace && entered(item.pace.secondsPerUnit) ? paceText(item.pace) : null, item.speed && entered(item.speed.value) ? speedText(item.speed) : null].filter((part): part is string => !!part);
}
const weightText = (load: DraftLoad) => (load.state === 'knownValue' && !entered(load.value) ? null : loadText(load)) ?? 'Weight not chosen yet';
export function exerciseName(item: ActivityEntry['items'][number] | DraftItem): string {
  if ('snapshot' in item) return item.snapshot.name;
  if (!('state' in item.exercise)) return 'Exercise';
  return item.exercise.state === 'selected' ? item.exercise.snapshot.name : item.exercise.mention || 'No exercise chosen';
}
/** ActivityFrame already sets the page margin, so rows here must not use RowGroup, which adds it again. */
function ActivityRows({ heading, children }: { heading?: string; children: ReactNode }) {
  return <View>
    {heading ? <Txt role="meta" tone="secondary" accessibilityRole="header">{heading}</Txt> : null}
    {children}
  </View>;
}
export function ActivityValues({ value }: { value: ActivityDraft | ActivityEntry }) {
  return <>
    <ActivityRows>
      <AccountRow label="Day" value={value.date ? formatCivilDate(value.date.localDate, { long: true, currentYear: thisYear() }) : 'Not chosen'} />
      <AccountRow label="Type" value={kindText(value.kind)} last />
    </ActivityRows>
    {value.items.map(item => <View key={item.id} style={{ gap: t.space.s4 }}>
      <Txt role="sectionTitle" accessibilityRole="header">{exerciseName(item)}</Txt>
      <Txt role="body">{[entered(item.reportedSetCount) ? `${item.reportedSetCount} ${item.reportedSetCount === 1 ? 'set' : 'sets'}` : null,
        weightText(item.load), ...metricsText(item)].filter(Boolean).join(' · ')}</Txt>
      {(item.sets ?? []).map((set, index) => <Txt role="body" key={set.id}>{[`Set ${index + 1}`,
        entered(set.repetitions) ? `${set.repetitions} ${set.repetitions === 1 ? 'rep' : 'reps'}` : null,
        durationText(set.durationSeconds), weightText(set.load)].filter(Boolean).join(' · ')}</Txt>)}
      {(item.splits ?? []).map(split => <Txt role="body" key={split.id}>{[`Split ${split.sequence}`, ...metricsText(split)].join(' · ')}</Txt>)}
    </View>)}
  </>;
}
const NOTHING_LOGGED = 'Nothing logged for this day.';
const DAY_CHECK_MS = 60_000;
/** Today in the saved time zone, read again every minute and when the app comes back to the front. */
function useToday(timeZone: string | null): string | null {
  const read = () => timeZone ? localDateAt(new Date().toISOString(), timeZone) : null;
  const [, setSeen] = useState(read);
  useEffect(() => {
    const check = () => setSeen(read());
    const listener = AppState.addEventListener('change', state => { if (state === 'active') check(); });
    const timer = setInterval(check, DAY_CHECK_MS);
    return () => { listener.remove(); clearInterval(timer); };
  }, [timeZone]);
  return read();
}
export function ActivityList({ snapshot, actions }: { snapshot: ActivitySnapshot; actions: ActivityActions }) {
  const [choosing, setChoosing] = useState(false);
  const [date, setDate] = useState(snapshot.selectedDate);
  const state = snapshot.consumer!;
  const calendar = state.calendar.status === 'ready' ? state.calendar.value : null;
  const today = useToday(calendar?.timeZone ?? null);
  const selected = snapshot.selectedDate;
  // Open on today, and on the new day once that one is over; a past day someone picked stays. Nothing is read until the
  // day boundary is known from the saved time zone.
  const openToday = today && (!selected || (snapshot.openedAsToday && selected !== today)) ? today : null;
  useEffect(() => { if (openToday) void actions.loadDay(openToday); }, [openToday]);
  // Cancelling a draft or leaving speech clears what was read, so read it again on the way back.
  const unread = state.calendar.status === 'idle';
  useEffect(() => { if (unread) void actions.initialize(); }, [unread]);
  const dayLabel = selected && today ? relativeDayLabel(selected, today) : selected ? formatCivilDate(selected, { currentYear: thisYear() }) : null;
  const count = snapshot.rows.length;
  useAnnounce(calendar && dayLabel && snapshot.listStatus === 'ready'
    ? `${dayLabel}. ${count ? `${count} ${count === 1 ? 'activity' : 'activities'} shown.` : NOTHING_LOGGED}` : null);
  if (state.calendar.status === 'unavailable') return <Notice announce kind="warning" text={state.calendar.error.code === 'activity_persistability_unavailable'
    ? failureText(state.calendar.error.code) : ACTIVITY_COPY.listError}
    action={{ label: 'Try again', onPress: () => { void actions.reloadCalendar(); } }} />;
  if (state.calendar.status !== 'ready') return <Txt role="body" tone="secondary">Loading…</Txt>;
  if (!calendar) return <>
    <Subtitle text="Log workouts and short bursts of exercise you did outside a Form session." />
    <Txt role="body">First, choose the time zone your days are counted in.</Txt>
    <ActivityAction label="Set up Activity" onPress={() => { void actions.setupCalendar(); }} id="activity-setup" />
  </>;
  const loading = snapshot.listStatus === 'loading';
  const open = (next: string) => { setChoosing(false); void actions.loadDay(next); };
  const typed = parseCivilDate(date) ? !today || date <= today ? null : ACTIVITY_COPY.futureDate : 'Use the form 2026-01-31.';
  const streak = state.adherence.status === 'ready' && state.adherence.value.coverageStart !== null && today
    ? streakPresentation(state.adherence.value, today) : null;
  return <>
    <Subtitle text={dayLabel ?? 'Your activity'} />
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: t.space.s24 }}>
      {selected ? <ActivityAction secondary label="Previous day" busy={loading} onPress={() => open(addCivilDays(selected, -1))} /> : null}
      {selected && today && selected < today ? <ActivityAction secondary label="Next day" busy={loading} onPress={() => open(addCivilDays(selected, 1))} /> : null}
      <ActivityAction secondary label="Pick a date" id="activity-pick-date" expanded={choosing} onPress={() => { setDate(selected); setChoosing(value => !value); }} />
    </View>
    {choosing ? <>
      <TextAnswer label="Date (YYYY-MM-DD)" value={date} onChangeText={setDate} testID="activity-list-date" autoCapitalize="none" />
      <ActivityAction secondary label="Show this day" reason={typed} onPress={() => open(date)} />
    </> : null}
    <ActivityAction label="Log activity" busy={loading} onPress={() => { void actions.beginManual(); }} id="activity-log" />
    <ActivityAction secondary label="Log by voice" busy={loading} onPress={() => { void actions.beginSpeech(); }} />
    {snapshot.rows.length ? <ActivityRows heading="Logged">
      {snapshot.rows.map((entry, index) => <AccountRow key={entry.id} label={entry.items.map(exerciseName).join(', ')}
        detail={kindText(entry.kind)} value={entry.status === 'voided' ? 'Removed' : null} last={index === snapshot.rows.length - 1}
        testID={`activity-entry-${entry.id}`} onPress={() => { void actions.openEntry(entry.id); }} />)}
    </ActivityRows> : null}
    {loading ? <Txt role="body" tone="secondary">Loading…</Txt> : null}
    {snapshot.listStatus === 'ready' && !snapshot.rows.length ? <Txt role="body" tone="secondary">{NOTHING_LOGGED}</Txt> : null}
    {snapshot.listError ? <Notice announce kind="warning" text={snapshot.listError}
      action={selected ? { label: 'Try again', onPress: () => {
        // A failed next page is asked for again; reloading the day would clear the rows already shown.
        void (snapshot.rows.length && snapshot.nextCursor ? actions.loadMore() : actions.loadDay(selected));
      } } : null} /> : null}
    {snapshot.nextCursor ? <ActivityAction secondary label="Show more" busy={snapshot.more} onPress={() => { void actions.loadMore(); }} /> : null}
    {streak ? <Txt role="body">{streak.kind === 'counting' ? `${streak.count} ${streak.unit}. ${streak.through}` : streak.text}</Txt> : null}
    {state.adherence.status === 'unavailable' && !snapshot.listError ? <Notice announce kind="warning" text={ACTIVITY_COPY.streakError}
      action={{ label: 'Try again', onPress: () => { void actions.reloadAdherence(); } }} /> : null}
    <Txt role="meta" tone="secondary">{ACTIVITY_COPY.privacy}</Txt>
  </>;
}
export function ActivityCalendarScreen({ snapshot, actions }: { snapshot: ActivitySnapshot; actions: ActivityActions }) {
  const [zone, setZone] = useState(() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone ?? ''; } catch { return ''; } });
  const intent = snapshot.consumer!.calendarIntent;
  const calendar = snapshot.consumer!.calendar;
  const [reviewed, setReviewed] = useState<string | null>(null);
  const question = intent.phase === 'review' && reviewed === zone && intent.timeZone === zone ? `Count your days in ${zoneName(intent.timeZone)} time?` : null;
  useAnnounce(question);
  return <>
    {intent.phase === 'configured' ? <>
      <Notice announce kind="success" text={`Your days are counted in ${zoneName(intent.calendar.timeZone)} time.`} />
      <ActivityAction label="Continue" onPress={() => { void actions.calendarDone(); }} />
    </> : null}
    <Subtitle text={ACTIVITY_COPY.zoneFixed} />
    <TextAnswer label="Time zone" value={zone} onChangeText={value => { setZone(value); setReviewed(null); void actions.invalidateCalendarReview(); }} autoCapitalize="none" testID="activity-calendar-zone" />
    {calendar.status !== 'ready' ? <Notice announce kind="warning" text={ACTIVITY_COPY.network}
      action={{ label: 'Try again', onPress: () => { void actions.reloadCalendar(); } }} /> : null}
    {question ? <>
      <Txt role="bodyStrong">{question}</Txt>
      <ActivityAction label="Confirm time zone" id="activity-confirm-zone" onPress={() => { void actions.confirmCalendar(); }} />
    </> : <ActivityAction label="Use this time zone" id="activity-use-zone" reason={calendar.status !== 'ready' || calendar.value !== null ? 'This can only be set once.'
      : !validTimeZone(zone) ? 'Enter a time zone such as America/New_York.' : null}
      onPress={() => { setReviewed(zone); void actions.reviewCalendar(zone); }} />}
    {intent.phase === 'rejected' ? <Notice announce kind="warning" text={failureText(intent.error.code, intent.error.status)} /> : null}
  </>;
}
export function ActivityDetail({ snapshot, actions }: { snapshot: ActivitySnapshot; actions: ActivityActions }) {
  const entry = snapshot.detail.status === 'ready' ? snapshot.detail.value : snapshot.receipt;
  return <>
    {snapshot.receipt ? <Notice announce kind="success" text={snapshot.receipt.status === 'voided' ? 'Removed.'
      : `Saved to ${formatCivilDate(snapshot.receipt.date.localDate, { currentYear: thisYear() })}.`} /> : null}
    {snapshot.detail.status === 'unavailable' && !snapshot.notice ? <Notice announce={!snapshot.receipt} kind="warning" text={ACTIVITY_COPY.network} /> : null}
    {entry ? <>
      <ActivityValues value={entry} />
      {entry.status === 'recorded' ? <>
        <ActivityAction secondary label="Edit" id="activity-edit" busy={snapshot.busy} onPress={() => { void actions.correction(); }} />
        <ActivityAction secondary label="Remove" id="activity-remove" busy={snapshot.busy} onPress={() => { void actions.beginVoid(); }} />
      </> : <Notice kind="info" text="You removed this activity. It no longer counts." />}
    </> : null}
    {snapshot.detail.status === 'unavailable' ? <ActivityAction secondary label="Load again" busy={snapshot.busy}
      reason={!entry ? 'Go back and choose the activity again.' : null} onPress={() => { void actions.refreshDetail(); }} /> : null}
  </>;
}
export function ActivityVoidReview({ snapshot, actions }: { snapshot: ActivitySnapshot; actions: ActivityActions }) {
  const intent = snapshot.consumer!.voidIntent;
  return <>
    {intent.phase === 'review' ? <>
      <Subtitle text="It will stop counting, but it stays in your list marked Removed. You can’t undo this." />
      <ActivityValues value={intent.entry} />
      <ActivityAction label="Remove activity" onPress={() => { void actions.confirmVoid(); }} id="activity-confirm-void" />
    </> : null}
    {intent.phase === 'rejected' ? <Notice announce kind="warning" text={failureText(intent.error.code, intent.error.status)} /> : null}
  </>;
}
export function ActivitySpeech({ snapshot, actions }: { snapshot: ActivitySnapshot; actions: ActivityActions }) {
  const draft = snapshot.consumer!.draft;
  const [text, setText] = useState<string | null>(null);
  return <>
    <Subtitle text={`${ACTIVITY_COPY.voiceNothingSaved} ${ACTIVITY_COPY.voiceTranscriptLocal}`} />
    {draft.phase === 'capture' ? <>
      <Txt role="body">{draft.transcript || 'Listening…'}</Txt>
      <ActivityAction label="Stop" onPress={() => { void actions.stopSpeech(); }} />
    </> : null}
    {draft.phase === 'transcriptReview' ? <>
      <Transcript key={draft.sessionId} initial={draft.transcript} onChange={setText} />
      <ActivityAction label="Continue" onPress={() => { void actions.acceptTranscript(text ?? draft.transcript); }} />
    </> : null}
  </>;
}
function Transcript({ initial, onChange }: { initial: string; onChange: (text: string) => void }) {
  const [text, setText] = useState(initial);
  return <TextAnswer label="What we heard" value={text} multiline onChangeText={value => { setText(value); onChange(value); }} testID="activity-transcript" />;
}
