// The Reschedule sheet (D2 §2.5, §4.4): day, time and repeat in one native sheet, a collision review in the same
// sheet, and honest in-sheet outcomes. The state machine is `reschedule.ts`; this file renders it and drives the
// controller. Closing never cancels a write: the result still reaches the parent (receipt toast or unconfirmed toast).
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions, type LayoutChangeEvent } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useTextScale, useEssentialOutline } from '../../variants/a/theme';
import { Icon, type IconName } from '../shared/icons';
import { fadeTiming, motionDistance, motionDuration, springConfig, timingConfig } from '../shared/motion';
import { useReduceMotion } from '../shared/motionProvider';
import { Entrance } from '../shared/motionPrimitives';
import { Choices, ChoiceRow, Notice, Panel, PlainAction, PressFeedback, PrimaryAction, Segmented, Sheet, Txt, selectionHaptic, useToast } from '../shared/ui';
import { focusAccessibility } from '../shared/shellChrome';
import { L, t } from '../shared/tokens';
import type { Schedule, ScheduleConflictChoice, ScheduleDay } from '../../api/domain';
import type { ServerError } from '../training/model';
import type { AcknowledgedChange, ScheduleController } from './controller';
import { SC } from './copy';
import { addDays, formatDay } from './dates';
import {
  bandOf, dayList, dayRows, exactDefault, failureNotice, keptTime, openReschedule, primaryLabel, reduceReschedule, reviewCompare, summaryLine,
  TIME_BANDS, weekdayChips, type DayChip, type RescheduleEvent, type RescheduleState, type WeekdayChip,
} from './reschedule';
import { TimeField } from './TimeField';
import { showScheduleOutcome } from './toasts';
import { weekdayLong } from './today';
import { useSchedule } from './useSchedule';

const MOVE_FALLBACK = 'Move';
const fallbackCopy = (_error: ServerError) => SC.genericFailure;

export type RescheduleSheetProps = {
  controller: ScheduleController;
  /** null → not visible. */
  source: ScheduleDay | null;
  onClose: () => void;
  /** The parent shows the Undo toast, after the sheet has dismissed. */
  onAcknowledged: (receipt: AcknowledgedChange) => void;
  /** Closed while the command was saving or unknown and it ended unknown. */
  onUnconfirmed: () => void;
  /** `schedule_change_limit` action. */
  onOpenWeekly: () => void;
  /** Fires after the native dismissal finishes (iOS). */
  onDismissed?: () => void;
  /** Where a result that arrives after the sheet was closed sends the person. */
  onOpenWeek?: () => void;
  errorCopy?: (error: ServerError) => string;
  testID?: string;
};

export function RescheduleSheet({ controller, source, onClose, onAcknowledged, onUnconfirmed, onOpenWeekly, onDismissed, onOpenWeek,
  errorCopy = fallbackCopy, testID = 'a-reschedule-sheet' }: RescheduleSheetProps) {
  const snapshot = useSchedule(controller);
  const toast = useToast();
  const { large } = useTextScale();
  const week = snapshot.view.status === 'ready' ? snapshot.view.value : null;
  const lastWeek = useRef<Schedule | null>(null);
  if (week) lastWeek.current = week;
  const view = week ?? lastWeek.current;

  // Callbacks are read through a ref: a write started in this sheet can finish after the sheet was closed.
  const latest = useRef({ source, onClose, onAcknowledged, onUnconfirmed, onOpenWeek, errorCopy, toast });
  latest.current = { source, onClose, onAcknowledged, onUnconfirmed, onOpenWeek, errorCopy, toast };

  const [state, setState] = useState<RescheduleState | null>(null);
  const stateRef = useRef<RescheduleState | null>(null);
  const attempt = useRef(0);
  const [openedFor, setOpenedFor] = useState<ScheduleDay | null>(null);
  if (source !== openedFor) {
    setOpenedFor(source);
    if (source && lastWeek.current) {
      const next = openReschedule(lastWeek.current, source);
      stateRef.current = next;
      attempt.current += 1;
      setState(next);
    }
  }

  const dispatch = useCallback((event: RescheduleEvent) => {
    const previous = stateRef.current;
    if (!previous) return;
    const next = reduceReschedule(previous, event);
    if (next === previous) return;
    stateRef.current = next;
    setState(next);
    const l = latest.current;
    if (next.step === 'saving' && previous.step !== 'saving') {
      const mine = ++attempt.current;
      const retrying = previous.step === 'unknown';
      void (retrying ? controller.retry() : controller.submit(next.intent, next.draft.source)).then(result => {
        if (mine !== attempt.current) return;
        const current = latest.current;
        const snap = controller.snapshot().view;
        const fresh = snap.status === 'ready' ? snap.value : lastWeek.current;
        if (!fresh) return;
        // Nobody is looking at the sheet any more: anything but a receipt or an unconfirmed write goes to a toast.
        if (!current.source && result.status !== 'saved' && result.status !== 'unknown') {
          showScheduleOutcome(current.toast, controller, result, current.onOpenWeek ?? (() => undefined), undefined, current.errorCopy);
        }
        dispatch({ type: 'result', result, view: fresh });
      });
    } else if (next.step === 'saved') {
      l.onAcknowledged(next.receipt);
      if (l.source) l.onClose();
    } else if (next.step === 'unknown' && !l.source) {
      l.onUnconfirmed();
    }
  }, [controller]);

  const handleClose = () => {
    if (stateRef.current?.step === 'unknown') latest.current.onUnconfirmed();
    latest.current.onClose();
  };

  // A conflict resolution that is saving keeps the review on screen (its confirm button busy) instead of swapping back
  // to the edit body; an unconfirmed or failed result returns to the edit body, where its notice and Try again live.
  const lastReview = useRef<ReviewState | null>(null);
  if (state?.step === 'review') lastReview.current = state;
  else if (state?.step !== 'saving') lastReview.current = null;
  const held = state?.step === 'saving' && state.choice !== null ? lastReview.current : null;
  const review = state?.step === 'review' ? state : held;

  // VoiceOver: after a step swap or a new notice, focus the review heading, the Day header or the notice.
  const dayHeader = useRef<View>(null), reviewHeading = useRef<View>(null), noticeRef = useRef<View>(null);
  const notice = state && (state.step === 'edit' ? state.notice?.text : state.step === 'unknown' ? SC.unknown
    : state.step === 'failed' ? failureNotice(state.error, errorCopy).text : undefined);
  const focusKey = `${review ? 'review' : state?.step ?? ''}|${notice ?? ''}`;
  const focusTarget = review ? reviewHeading : notice ? noticeRef : dayHeader;
  useMoveFocus(focusKey, focusTarget);

  const title = SC.sheetTitle(state && 'draft' in state ? state.draft.source.planName : source?.planName ?? '');
  const visible = source !== null && state !== null && view !== null && state.step !== 'saved';
  const body = !state || !view || state.step === 'saved' ? null
    : review ? <ReviewBody state={review} view={view} dispatch={dispatch} headingRef={reviewHeading} locked={held !== null} />
      : state.step === 'review' ? null
        : <EditBody state={state} view={view} large={large} dispatch={dispatch} dayHeaderRef={dayHeader} noticeRef={noticeRef}
          errorCopy={errorCopy} onOpenWeekly={() => { handleClose(); onOpenWeekly(); }} />;
  return (
    <Sheet visible={visible} large title={title} onClose={handleClose} closeTestID="a-reschedule-close" testID={testID}
      onDismissed={onDismissed} actions={state && view ? <Actions state={state} held={held} view={view} dispatch={dispatch} onClose={handleClose} /> : null}>
      {body ? <StepSwap key={openedFor ? `${openedFor.date}|${openedFor.planId}` : 'none'} step={review ? 'review' : 'edit'}>{body}</StepSwap> : null}
    </Sheet>
  );
}

/**
 * The edit ⇄ review step change inside the sheet: the incoming body slides in from a quarter of the sheet's width
 * (from the right into the review, from the left back to the edit) with the `page` spring and a quick fade.
 * Reduce Motion: a short crossfade. Only the incoming body animates; nothing blocks input.
 */
function StepSwap({ step, children }: { step: 'edit' | 'review'; children: ReactNode }) {
  const reduce = useReduceMotion();
  const window = useWindowDimensions();
  const width = useRef(0);
  const offset = useSharedValue(0);
  const opacity = useSharedValue<number>(t.opacity.visible);
  const previous = useRef(step);
  useLayoutEffect(() => {
    if (previous.current === step) return;
    previous.current = step;
    opacity.value = t.opacity.hidden;
    if (reduce) {
      offset.value = 0;
      opacity.value = withTiming(t.opacity.visible, fadeTiming(reduce));
      return;
    }
    const span = (width.current || window.width) * motionDistance.pushUnder;
    offset.value = step === 'review' ? span : -span;
    offset.value = withSpring(0, springConfig('page', reduce));
    opacity.value = withTiming(t.opacity.visible, timingConfig(motionDuration.quick, reduce));
  }, [step]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value, transform: [{ translateX: offset.value }] }));
  const onLayout = (event: LayoutChangeEvent) => { width.current = event.nativeEvent.layout.width; };
  return <Reanimated.View testID="a-reschedule-step" onLayout={onLayout} style={style}>{children}</Reanimated.View>;
}

function useMoveFocus(key: string, targetRef: RefObject<View | null>) {
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    focusAccessibility(targetRef);
    // The key encodes the step and notice; the ref is read when it fires.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}

type Dispatch = (event: RescheduleEvent) => void;
type ReviewState = Extract<RescheduleState, { step: 'review' }>;

/* ---------------- edit step ---------------- */

type EditLike = Exclude<RescheduleState, { step: 'review' } | { step: 'saved' }>;

function EditBody({ state, view, large, dispatch, dayHeaderRef, noticeRef, errorCopy, onOpenWeekly }: {
  state: EditLike; view: Schedule; large: boolean; dispatch: Dispatch; dayHeaderRef: RefObject<View | null>;
  noticeRef: RefObject<View | null>; errorCopy: (error: ServerError) => string; onOpenWeekly: () => void;
}) {
  const { draft } = state;
  const locked = state.step === 'saving' || state.step === 'unknown' || (state.step === 'edit' && state.blocked)
    || (state.step === 'failed' && state.terminal);
  const exact = draft.time.kind === 'exact';
  const bandBefore = useRef(draft.time);
  const notice = state.step === 'edit' ? state.notice
    : state.step === 'failed' ? failureNotice(state.error, errorCopy)
      : state.step === 'unknown' ? { tone: 'warning' as const, text: SC.unknown } : null;
  return (
    <View style={s.stack}>
      {notice ? (
        <View ref={noticeRef} collapsable={false}>
          <Notice kind={notice.tone} text={notice.text} captureId="a-reschedule-notice" announce
            action={notice.action === 'weekly' ? { label: SC.weeklyAction, captureId: 'a-reschedule-weekly', onPress: onOpenWeekly }
              : notice.action === 'keepTime' ? { label: SC.keepTime, captureId: 'a-reschedule-keep-time',
                onPress: () => dispatch({ type: 'pickTime', time: keptTime(draft) }) } : null} />
        </View>
      ) : null}
      {state.step === 'unknown' ? <PlainAction label={SC.tryAgain} captureId="a-reschedule-retry" chevron={null} onPress={() => dispatch({ type: 'retry' })} /> : null}

      <View ref={dayHeaderRef} collapsable={false}>
        <Txt role="sectionTitle" accessibilityRole="header">{SC.sectionDay}</Txt>
      </View>
      {draft.scope === 'weekly'
        ? <WeekdayRow chips={weekdayChips(view, draft)} locked={locked} onPick={weekday => dispatch({ type: 'pickWeekday', weekday })} />
        : large
          ? (
            <Choices>
              {dayList(view, draft).map(item => (
                <ChoiceRow key={item.date} testID={`a-reschedule-day-${item.date}`} title={item.title} detail={item.detail ?? null}
                  selected={item.selected} disabled={locked} onPress={() => dispatch({ type: 'pickDate', date: item.date })} />
              ))}
            </Choices>
          )
          : dayRows(view, draft).map(row => (
            <View key={row.title} style={s.weekRow}>
              <Txt role="meta" tone="secondary" style={s.weekTitle}>{row.title}</Txt>
              <View style={s.chips}>
                {row.cells.map(chip => <DayCell key={chip.date} chip={chip} locked={locked} onPick={date => dispatch({ type: 'pickDate', date })} />)}
              </View>
            </View>
          ))}

      <Txt role="sectionTitle" accessibilityRole="header">{SC.sectionTime}</Txt>
      <Segmented testID="a-reschedule-time" selected={bandOf(draft.time)} items={TIME_BANDS.map(band => ({ value: band.kind, label: band.label }))}
        onSelect={kind => { if (!locked) dispatch({ type: 'pickTime', time: { kind } }); }} />
      {exact ? (
        <>
          <TimeField value={draft.time.kind === 'exact' ? draft.time.at : exactDefault(draft.time)}
            onChange={at => { if (!locked) dispatch({ type: 'pickTime', time: { kind: 'exact', at } }); }} />
          <PlainAction label={SC.usePartOfDay} captureId="a-reschedule-band" chevron={null} disabled={locked}
            onPress={() => dispatch({ type: 'pickTime', time: bandBefore.current.kind === 'exact' ? { kind: 'any' } : bandBefore.current })} />
        </>
      ) : (
        <PlainAction label={SC.setExactTime} captureId="a-reschedule-exact" chevron={null} disabled={locked}
          onPress={() => { bandBefore.current = draft.time; dispatch({ type: 'pickTime', time: { kind: 'exact', at: exactDefault(draft.time) } }); }} />
      )}

      <Txt role="sectionTitle" accessibilityRole="header">{SC.sectionRepeat}</Txt>
      <Choices>
        <ChoiceRow testID="a-reschedule-scope-once" title={SC.repeatOnce(formatDay(draft.source.date, 'short'))}
          selected={draft.scope === 'once'} disabled={locked} onPress={() => dispatch({ type: 'setScope', scope: 'once' })} />
        <ChoiceRow testID="a-reschedule-scope-weekly" title={SC.repeatWeekly(weekdayLong(draft.sourceWeekday))}
          detail={draft.templateEntry ? null : SC.repeatWeeklyUnavailable} selected={draft.scope === 'weekly'}
          disabled={locked || !draft.templateEntry} onPress={() => dispatch({ type: 'setScope', scope: 'weekly' })} />
      </Choices>
      <Txt role="meta" tone="secondary" testID="a-reschedule-summary">{summaryLine(draft)}</Txt>
    </View>
  );
}

function DayCell({ chip, locked, onPick }: { chip: DayChip; locked: boolean; onPick: (date: string) => void }) {
  const outline = useEssentialOutline();
  const disabled = chip.isPast || locked;
  const ink = chip.selected ? 'onAction' : chip.isPast ? 'secondary' : 'ink';
  return (
    <Pressable testID={`a-reschedule-day-${chip.date}`} accessibilityRole="radio" accessibilityLabel={chip.label}
      accessibilityState={{ selected: chip.selected, disabled }} disabled={disabled} onPress={() => onPick(chip.date)}
      style={({ pressed }) => [s.cell, outline, chip.isPast && s.cellPast, chip.isCurrent && !chip.selected && s.cellCurrent,
        chip.selected && s.cellSelected, pressed && !chip.selected && s.cellPressed]}>
      <Txt role="caption" tone={ink}>{chip.narrow}</Txt>
      <Txt role="bodyStrong" tone={ink}>{chip.dayNumber}</Txt>
      <View style={[s.dot, chip.occupant && (chip.selected ? s.dotOnAction : s.dotOccupied)]} />
    </Pressable>
  );
}

function WeekdayRow({ chips, locked, onPick }: { chips: WeekdayChip[]; locked: boolean; onPick: (weekday: WeekdayChip['weekday']) => void }) {
  const outline = useEssentialOutline();
  return (
    <View style={s.chips}>
      {chips.map(chip => {
        const ink = chip.selected ? 'onAction' : 'ink';
        return (
          <Pressable key={chip.weekday} testID={`a-reschedule-weekday-${chip.weekday}`} accessibilityRole="radio" accessibilityLabel={chip.label}
            accessibilityState={{ selected: chip.selected, disabled: locked }} disabled={locked} onPress={() => onPick(chip.weekday)}
            style={({ pressed }) => [s.cell, outline, chip.isCurrent && !chip.selected && s.cellCurrent, chip.selected && s.cellSelected,
              pressed && !chip.selected && s.cellPressed]}>
            <Txt role="bodyStrong" tone={ink}>{chip.narrow}</Txt>
            <View style={[s.dot, chip.occupied && (chip.selected ? s.dotOnAction : s.dotOccupied)]} />
          </Pressable>
        );
      })}
    </View>
  );
}

/* ---------------- review step ---------------- */

function ReviewBody({ state, view, dispatch, headingRef, locked }: {
  state: ReviewState; view: Schedule; dispatch: Dispatch; headingRef: RefObject<View | null>;
  /** The chosen resolution is being saved: the cards hold still. */
  locked: boolean;
}) {
  const { draft, occupant } = state;
  const weekly = draft.scope === 'weekly';
  const compare = reviewCompare(draft, view, state.choice);
  const heading = weekly ? SC.reviewHeadingWeekly(weekdayLong(draft.weekday), occupant.planName) : SC.reviewHeading(formatDay(draft.date, 'short'), occupant.planName);
  const sourceLabel = weekly ? weekdayLong(draft.sourceWeekday) : formatDay(draft.source.date, 'short');
  const choose = (choice: ScheduleConflictChoice) => dispatch({ type: 'choose', choice });
  return (
    <View testID="a-reschedule-review" style={s.stack}>
      <View ref={headingRef} collapsable={false}>
        <Txt role="sectionTitle" accessibilityRole="header">{heading}</Txt>
      </View>
      <View accessibilityRole="radiogroup" style={s.options}>
        <ConflictCard testID="a-reschedule-choice-swap" icon="chevrons-left-right" title={SC.swapDays}
          detail={SC.swapDetail(occupant.planName, sourceLabel)} selected={state.choice === 'swap'} disabled={locked}
          onPress={() => choose('swap')} />
        {state.choices.includes('shift') ? (
          <ConflictCard testID="a-reschedule-choice-shift" icon="arrow-right" title={SC.pushBack}
            detail={SC.pushBackDetail(occupant.planName, formatDay(addDays(draft.date, 1), 'short'))}
            selected={state.choice === 'shift'} disabled={locked} onPress={() => choose('shift')} />
        ) : null}
      </View>
      {state.choice ? (
        // A new choice re-plays the comparison's entrance so the change of plan is seen, not just swapped.
        <Entrance key={state.choice} from="up">
          <Panel testID="a-reschedule-compare" style={s.compare}>
            <CompareColumn title={SC.before} rows={compare.before} />
            <Icon name="arrow-right" size={L.icon.inline} color={t.color.secondary} />
            <CompareColumn title={SC.after} rows={compare.after} note={compare.more ? SC.andEveryLater : undefined} />
          </Panel>
          {/* Undo is only offered once the server has the change: the receipt toast carries it. */}
          <Txt role="meta" tone="secondary" style={s.undoHint} testID="a-reschedule-undo-hint">{SC.undoHint}</Txt>
        </Entrance>
      ) : null}
    </View>
  );
}

/** One way to resolve the collision, as a card: what happens in a line, with a radio mark. One selection tick per change. */
function ConflictCard({ testID, icon, title, detail, selected, disabled, onPress }: {
  testID: string; icon: IconName; title: string; detail: string; selected: boolean; disabled: boolean; onPress: () => void;
}) {
  const outline = useEssentialOutline();
  return (
    <PressFeedback kind="card" testID={testID} accessibilityRole="radio" accessibilityLabel={`${title}. ${detail}`}
      accessibilityState={{ checked: selected }} disabled={disabled}
      onPress={() => { if (selected) return; selectionHaptic(); onPress(); }}
      style={[s.option, outline, selected && s.optionSelected]}>
      <View style={[s.optionIcon, selected && s.optionIconSelected]}>
        <Icon name={icon} size={L.icon.inline} color={selected ? t.color.onAction : t.color.action} />
      </View>
      <View style={s.optionText}>
        <Txt role="bodyStrong">{title}</Txt>
        <Txt role="meta" tone="secondary">{detail}</Txt>
      </View>
      <View style={[s.radio, selected && s.radioOn]}>
        {selected ? <Icon name="check" size={L.icon.status} color={t.color.onAction} /> : null}
      </View>
    </PressFeedback>
  );
}

function CompareColumn({ title, rows, note }: { title: string; rows: { label: string; planName: string }[]; note?: string }) {
  return (
    <View style={s.compareColumn}>
      <Txt role="meta" tone="secondary" accessibilityRole="header">{title}</Txt>
      {rows.map(row => (
        <View key={`${row.label}|${row.planName}`} accessible accessibilityLabel={`${row.label}, ${row.planName}`}>
          <Txt role="meta" tone="secondary">{row.label}</Txt>
          <Txt role="bodyStrong">{row.planName}</Txt>
        </View>
      ))}
      {note ? <Txt role="meta" tone="secondary">{note}</Txt> : null}
    </View>
  );
}

/* ---------------- actions ---------------- */

function Actions({ state, held, view, dispatch, onClose }: {
  state: RescheduleState; held: ReviewState | null; view: Schedule; dispatch: Dispatch; onClose: () => void;
}) {
  if (state.step === 'saved') return null;
  if (held) {
    return (
      <>
        <PrimaryAction label={held.choice === 'shift' ? SC.pushAndMove : SC.swapAndMove} captureId="a-reschedule-confirm" loading
          onPress={() => undefined} />
        <PlainAction label={SC.back} captureId="a-reschedule-back" placement="centered" chevron={null} disabled onPress={() => undefined} />
      </>
    );
  }
  if (state.step === 'review') {
    return (
      <>
        <PrimaryAction label={state.choice === 'shift' ? SC.pushAndMove : SC.swapAndMove} captureId="a-reschedule-confirm"
          disabled={state.choice === null} onPress={() => dispatch({ type: 'confirm', view })} />
        <PlainAction label={SC.back} captureId="a-reschedule-back" placement="centered" chevron={null} onPress={() => dispatch({ type: 'back' })} />
      </>
    );
  }
  if (state.step === 'failed' && state.terminal) {
    return <PlainAction label={SC.close} captureId="a-reschedule-dismiss" placement="centered" chevron={null} onPress={onClose} />;
  }
  if (state.step === 'edit' && state.blocked) {
    return <PlainAction label={SC.close} captureId="a-reschedule-dismiss" placement="centered" chevron={null} onPress={onClose} />;
  }
  const saving = state.step === 'saving';
  const locked = saving || state.step === 'unknown';
  const label = primaryLabel(state.draft);
  return (
    <>
      <PrimaryAction label={label ?? MOVE_FALLBACK} captureId="a-reschedule-primary" loading={saving}
        disabled={label === null || locked} onPress={() => dispatch({ type: 'submit', view })} />
      {state.draft.scope === 'once'
        ? <PlainAction label={SC.skip} captureId="a-reschedule-skip" placement="centered" chevron={null} disabled={locked}
          onPress={() => dispatch({ type: 'skip' })} />
        : null}
    </>
  );
}

const s = StyleSheet.create({
  stack: { gap: t.space.s16 },
  weekRow: { gap: t.space.s8 },
  weekTitle: { paddingLeft: t.space.s4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: L.dayPicker.gap },
  cell: {
    width: L.dayPicker.targetWidth, minHeight: L.dayPicker.minHeight, alignItems: 'center', justifyContent: 'center',
    gap: L.dayPicker.innerGap, paddingVertical: L.dayPicker.padY, borderRadius: t.radius.day, borderCurve: 'continuous',
    backgroundColor: t.color.surface, borderWidth: t.stroke.control, borderColor: t.color.controlBorder,
  },
  cellPast: { backgroundColor: t.color.disabledSurface, borderColor: t.color.line },
  cellCurrent: { borderWidth: t.stroke.selection, borderColor: t.color.action },
  cellSelected: { backgroundColor: t.color.action, borderColor: t.color.action },
  cellPressed: { backgroundColor: t.color.selection },
  dot: { width: t.space.s8, height: t.space.s8, borderRadius: t.radius.capsule, backgroundColor: t.color.transparent },
  dotOccupied: { backgroundColor: t.color.secondary },
  dotOnAction: { backgroundColor: t.color.onAction },
  options: { gap: t.space.s12 },
  option: { flexDirection: 'row', alignItems: 'center', gap: t.space.s12, minHeight: L.choice.minHeight, paddingVertical: L.choice.paddingY,
    paddingHorizontal: t.space.s16, borderRadius: t.radius.field, borderCurve: 'continuous', backgroundColor: t.color.surface,
    borderWidth: t.stroke.control, borderColor: t.color.controlBorder },
  optionSelected: { backgroundColor: t.color.selection, borderWidth: t.stroke.selection, borderColor: t.color.action },
  optionIcon: { width: L.dayPicker.targetWidth, height: L.dayPicker.targetWidth, borderRadius: t.radius.capsule, alignItems: 'center',
    justifyContent: 'center', backgroundColor: t.color.selection },
  optionIconSelected: { backgroundColor: t.color.action },
  optionText: { flex: 1, gap: t.space.s4 },
  radio: { width: L.choice.indicator, height: L.choice.indicator, borderRadius: t.radius.capsule, alignItems: 'center', justifyContent: 'center',
    borderWidth: t.stroke.control, borderColor: t.color.controlBorder },
  radioOn: { backgroundColor: t.color.action, borderColor: t.color.action },
  compare: { flexDirection: 'row', alignItems: 'center', gap: t.space.s16 },
  undoHint: { paddingTop: t.space.s8 },
  compareColumn: { flex: 1, gap: t.space.s8 },
});
