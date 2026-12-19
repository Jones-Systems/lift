// Activity calendar, presentational: draft banner, streak header, day strip, the selected day and (when asked)
// the structured review. It renders one ActivityEntryState snapshot and reports intents; it owns no requests,
// timers or storage. A read that failed shows Try again and is never shown as "not set up" or "nothing logged".
import { StyleSheet, View } from 'react-native';
import type { AppMode } from '../../api/domain';
import type { ActivityEntryState } from '../entryConsumer';
import { BusyIndicator, InlineStatus } from '../../features/shared/inline';
import { t } from '../../features/shared/tokens';
import { ActivityAction } from './controls';
import { DayDetail, type EntriesLoad } from './DayDetail';
import { DayStrip } from './DayStrip';
import { DraftBanner } from './DraftBanner';
import { DraftReviewCard } from './EntryReview';
import { ACTIVITY_COPY } from './model';
import {
  ACTIVITY_UI_COPY, dayDetail, draftBanner, draftReview, selectionDirection, stripDays, type DraftBannerAction,
} from './presentation';
import { StreakHeader } from './StreakHeader';

export type ActivityCalendarViewProps = {
  state: ActivityEntryState;
  today: string;
  zone: string;
  appMode: AppMode;
  selectedDate: string;
  /** The day selected before this one, for the direction of the day change (null on first render). */
  previousDate: string | null;
  /** Last day of the strip (defaults to today) and its length in days. */
  endDate?: string;
  span?: number;
  /** Shows the structured review card for a draft in structured review. */
  reviewOpen?: boolean;
  onSelectDate: (date: string) => void;
  onDraftAction: (action: DraftBannerAction) => void | Promise<unknown>;
  onRetryAdherence?: () => void | Promise<unknown>;
  onRetryEntries?: () => void | Promise<unknown>;
  onOpenEntry?: (id: string) => void;
  onLog?: (date: string) => void;
  onConfirmReview?: () => void;
  onSave?: () => void;
  testID?: string;
};

export function ActivityCalendarView(props: ActivityCalendarViewProps) {
  const { state, today, zone, appMode, selectedDate, previousDate, testID = 'activity-calendar' } = props;
  if (!state.available) {
    return <View testID={testID}><InlineStatus tone="info" message={ACTIVITY_UI_COPY.viewClosed} testID={`${testID}-closed`} /></View>;
  }
  const adherence = state.adherence.status === 'ready' ? state.adherence.value : null;
  const entries = state.entries.status === 'ready' ? state.entries.value.items : null;
  const entriesLoad: EntriesLoad = state.entries.status === 'ready' ? 'ready' : state.entries.status === 'unavailable' ? 'unavailable' : 'loading';
  const banner = draftBanner(state.draft, today);
  const result = state.draft.result;
  const reviewing = !!result && props.reviewOpen && (state.draft.phase === 'structuredReview' || state.draft.phase === 'saving');
  const days = stripDays({ endDate: props.endDate ?? today, span: props.span, adherence, today, zone, selected: selectedDate });
  const detail = dayDetail({ date: selectedDate, today, zone, adherence, entries });
  return (
    <View testID={testID} style={s.stack}>
      {banner && !reviewing ? <DraftBanner banner={banner} onAction={props.onDraftAction} testID={`${testID}-banner`} /> : null}
      {reviewing && result ? (
        <DraftReviewCard review={draftReview(result, today)} saving={state.draft.phase === 'saving'}
          onConfirm={() => props.onConfirmReview?.()} onSave={() => props.onSave?.()} testID={`${testID}-review`} />
      ) : null}
      {state.adherence.status === 'unavailable' ? (
        <InlineStatus tone="error" message={ACTIVITY_COPY.listError} onRetry={props.onRetryAdherence} testID={`${testID}-adherence-error`} />
      ) : adherence ? (
        <StreakHeader adherence={adherence} today={today} appMode={appMode} testID={`${testID}-streak`} />
      ) : (
        <View style={s.pending}><BusyIndicator label="Loading your streak" size="inline" testID={`${testID}-streak-loading`} /></View>
      )}
      <DayStrip days={days} onSelect={props.onSelectDate} testID={`${testID}-strip`} />
      <DayDetail detail={detail} direction={selectionDirection(previousDate, selectedDate)} entriesLoad={entriesLoad}
        onRetryEntries={props.onRetryEntries} onOpenEntry={props.onOpenEntry} onLog={props.onLog} testID={`${testID}-day`} />
    </View>
  );
}

/** Calendar not set up yet: the explicit not-configured state, with the one way forward. */
export function ActivityCalendarSetup({ onSetUp, testID = 'activity-calendar-setup' }: { onSetUp?: () => void; testID?: string }) {
  return (
    <View testID={testID} style={s.stack}>
      <InlineStatus tone="info" message={ACTIVITY_COPY.noSchedule} />
      {onSetUp ? <ActivityAction label={ACTIVITY_UI_COPY.setUpCalendar} icon="calendar-plus" kind="primary" haptic="light" onPress={onSetUp} testID={`${testID}-start`} /> : null}
    </View>
  );
}

const s = StyleSheet.create({
  stack: { gap: t.space.s20 },
  pending: { alignItems: 'flex-start', paddingVertical: t.space.s8 },
});
