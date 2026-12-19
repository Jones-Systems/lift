// Activity calendar bound to one ActivityEntryConsumer (the view over the root-owned Activity session). It reads the
// calendar zone, derives today in that zone, loads Adherence and entries for the strip window, and maps banner and
// review intents to the consumer. Every read re-runs when the consumer marks it idle (after a save), so the streak
// and the day refresh from the server, never from local arithmetic. Root wiring (FormRuntime renderActivity) is not
// done here: it belongs to the root lane, which passes `new ActivityEntryConsumer({ isCurrentSession, activity })`.
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { AppMode } from '../../api/domain';
import type { ActivityEntryConsumer, ActivityEntryState } from '../entryConsumer';
import { addCivilDays, localDateAt } from '../drafts/dates';
import { BusyIndicator, InlineStatus } from '../../features/shared/inline';
import { t } from '../../features/shared/tokens';
import { ActivityCalendarSetup, ActivityCalendarView } from './ActivityCalendarView';
import { ACTIVITY_COPY } from './model';
import { ACTIVITY_UI_COPY, type DraftBannerAction } from './presentation';

export type ActivityCalendarPort = Pick<ActivityEntryConsumer,
  'getState' | 'subscribe' | 'loadCalendar' | 'loadAdherence' | 'loadEntries' | 'retryUnknown' | 'cancel' | 'stopSpeech' | 'confirmReview' | 'save'>;

/** Live ActivityEntryState for a consumer; the subscription follows the consumer identity. */
export function useActivityEntryState(consumer: Pick<ActivityEntryConsumer, 'getState' | 'subscribe'>): ActivityEntryState {
  const [state, setState] = useState<ActivityEntryState>(() => consumer.getState());
  useEffect(() => {
    const subscription = consumer.subscribe(setState);
    return () => subscription.remove();
  }, [consumer]);
  return state;
}

export function ActivityCalendarScreen({ consumer, appMode, now = Date.now, span = 7, onOpenEntry, onLog, onReviewTranscript, onEditDate, onSetUpCalendar, testID = 'activity-calendar' }: {
  consumer: ActivityCalendarPort;
  appMode: AppMode;
  /** Clock for "today" in the calendar zone (tests pass a fixed instant). */
  now?: () => number;
  span?: number;
  onOpenEntry?: (id: string) => void;
  onLog?: (date: string) => void;
  onReviewTranscript?: () => void;
  onEditDate?: (date: string | null) => void;
  onSetUpCalendar?: () => void;
  testID?: string;
}) {
  const state = useActivityEntryState(consumer);
  const zone = state.calendar.status === 'ready' ? state.calendar.value?.timeZone ?? null : null;
  const today = zone ? localDateAt(now(), zone) : null;
  const [selection, setSelection] = useState<{ date: string | null; previous: string | null }>({ date: null, previous: null });
  const [reviewOpen, setReviewOpen] = useState(false);
  const [actionFailed, setActionFailed] = useState(false);
  const mounted = useRef(true);
  useEffect(() => () => { mounted.current = false; }, []);
  const selected = selection.date ?? today;
  const from = today ? addCivilDays(today, -(Math.max(1, span) - 1)) : null;

  useEffect(() => {
    if (state.available && state.calendar.status === 'idle') void consumer.loadCalendar();
  }, [consumer, state.available, state.calendar.status]);
  useEffect(() => {
    if (!state.available || !today || !from) return;
    if (state.adherence.status === 'idle') void consumer.loadAdherence(from, today);
    if (state.entries.status === 'idle') void consumer.loadEntries({ from, to: today });
  }, [consumer, state.available, state.adherence.status, state.entries.status, today, from]);
  // A saved draft leaves review; a new structured review starts closed until the person opens it.
  useEffect(() => {
    if (state.draft.phase !== 'structuredReview' && state.draft.phase !== 'saving') setReviewOpen(false);
  }, [state.draft.phase]);

  const attempt = useCallback((task: () => void | Promise<unknown>) => {
    setActionFailed(false);
    let pending: void | Promise<unknown>;
    try {
      pending = task();
    } catch (error) {
      setActionFailed(true);
      return Promise.reject(error);
    }
    return Promise.resolve(pending).catch((error: unknown) => {
      if (mounted.current) setActionFailed(true);
      throw error;
    });
  }, []);

  const reload = useCallback(() => {
    if (!today || !from) return Promise.resolve();
    return Promise.all([consumer.loadAdherence(from, today), consumer.loadEntries({ from, to: today })]);
  }, [consumer, today, from]);

  const onDraftAction = (action: DraftBannerAction) => {
    switch (action) {
      case 'retry': return attempt(() => consumer.retryUnknown());
      case 'discard': return attempt(() => consumer.cancel());
      case 'stopListening': return attempt(() => consumer.stopSpeech());
      case 'reload': return attempt(reload);
      case 'editPlan': onEditDate?.(state.draft.result?.candidate.date?.localDate ?? null); return undefined;
      case 'review':
        if (state.draft.phase === 'transcriptReview') onReviewTranscript?.();
        else setReviewOpen(true);
        return undefined;
    }
  };

  if (!state.available) {
    return <ActivityCalendarView state={state} today="" zone="" appMode={appMode} selectedDate="" previousDate={null}
      onSelectDate={() => undefined} onDraftAction={onDraftAction} testID={testID} />;
  }
  if (state.calendar.status === 'unavailable') {
    return <View testID={testID}><InlineStatus tone="error" message={ACTIVITY_COPY.listError} onRetry={() => consumer.loadCalendar()} testID={`${testID}-calendar-error`} /></View>;
  }
  if (state.calendar.status === 'ready' && state.calendar.value === null) return <ActivityCalendarSetup onSetUp={onSetUpCalendar} testID={`${testID}-setup`} />;
  if (!zone || !today || !selected) {
    return <View testID={testID} style={s.pending}><BusyIndicator label="Loading your calendar" testID={`${testID}-loading`} /></View>;
  }
  return (
    <View style={s.stack}>
      {actionFailed ? <InlineStatus tone="error" message={ACTIVITY_UI_COPY.actionFailed} testID={`${testID}-action-error`} /> : null}
      <ActivityCalendarView state={state} today={today} zone={zone} appMode={appMode} selectedDate={selected} previousDate={selection.previous}
        span={span} reviewOpen={reviewOpen} testID={testID}
        onSelectDate={date => setSelection(current => ({ date, previous: current.date ?? today }))}
        onDraftAction={onDraftAction}
        onRetryAdherence={() => consumer.loadAdherence(from ?? today, today)}
        onRetryEntries={() => consumer.loadEntries({ from: from ?? today, to: today })}
        onOpenEntry={onOpenEntry} onLog={onLog}
        onConfirmReview={() => { void attempt(() => consumer.confirmReview()).catch(() => undefined); }}
        onSave={() => { void attempt(() => consumer.save()).catch(() => undefined); }} />
    </View>
  );
}

const s = StyleSheet.create({
  stack: { gap: t.space.s16 },
  pending: { alignItems: 'center', paddingVertical: t.space.s24 },
});
