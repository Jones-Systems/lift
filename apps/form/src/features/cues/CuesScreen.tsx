// cues (form-onboarding v1): required constraints are read-only; personal cues can be kept, rejected, reordered
// and marked for new wording. No wording generator or voice-command interpreter exists (cues.voice-review deferred).
//
// Advanced presentation: every cue can be reordered three ways (drag its handle, the visible up and down arrows, or the
// screen reader's actions) and removed two ways (swipe left, or the visible Remove). A drag measures each row's real slot,
// so wrapped and large-text cues land where they are dropped; the other rows open a gap as it moves. Releases settle with
// a spring that a new touch catches mid-flight, and settle at once under Reduce Motion. The first cue wears a star: it is
// the one a workout shows first.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Reanimated, {
  cancelAnimation, LinearTransition, useAnimatedStyle, useSharedValue, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import type { AppMode, Cue, CuePreferences } from '../../api/domain';
import type { FormResources } from '../../api/resources';
import type { SaveResult } from '../contract';
import { guardedSave, useBusy } from '../shared/commands';
import { COPY, errorCopy } from '../shared/copy';
import { Icon, type IconName } from '../shared/icons';
import { fadeTiming, haptic, motionDuration, motionEasing, motionScale, springConfig, timingConfig } from '../shared/motion';
import { useReduceMotion } from '../shared/motionProvider';
import { actionText, L, t } from '../shared/tokens';
import { Gutter, Nav, Notice, PlainAction, Screen, Section, Spinner, Subtitle, Title, Txt } from '../shared/ui';
import { useTextScale } from '../../variants/a/theme';
import { CC } from './copy';
import { dropIndex, moveItem, shiftFor, type Slot } from './reorder';

type Fields = Pick<CuePreferences, 'kept' | 'rejected' | 'order' | 'replacementRequested'>;
type Banner = { kind: 'error' | 'info'; text: string; retry?: () => void } | null;

/** Unclassified available cues join "Your cues" locally; nothing is saved until Done. */
export function normalizeCues(prefs: CuePreferences): Fields {
  const rejected = prefs.rejected.filter((id) => !prefs.kept.includes(id));
  const order = prefs.order.filter((id) => prefs.kept.includes(id));
  for (const id of prefs.kept) if (!order.includes(id)) order.push(id);
  for (const cue of prefs.availableCues) if (!order.includes(cue.id) && !rejected.includes(cue.id)) order.push(cue.id);
  return { kept: [...order], order, rejected, replacementRequested: prefs.replacementRequested.filter((id) => order.includes(id)) };
}

export function CuesScreen({ resources, exerciseId, exerciseName, backLabel, appMode, onBack, onUnauthenticated }: {
  resources: FormResources; exerciseId: string; exerciseName: string; backLabel: string; appMode: AppMode;
  onBack: () => void; onUnauthenticated: () => void;
}) {
  const [current, setCurrent] = useState<CuePreferences | null>(null);
  const [fields, setFields] = useState<Fields | null>(null);
  const { busy, run: single } = useBusy();
  const [banner, setBanner] = useState<Banner>(null);
  const advanced = appMode === 'advanced';

  const load = async () => {
    setBanner(null);
    try {
      const prefs = await resources.cues(exerciseId);
      setCurrent(prefs); setFields(normalizeCues(prefs));
    } catch (error) {
      if ((error as { status?: number }).status === 401) onUnauthenticated();
      else setBanner({ kind: 'error', text: errorCopy(error), retry: () => void load() });
    }
  };
  useEffect(() => { void load(); /* once per movement */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exerciseId]);

  const byId = useMemo(() => new Map<string, Cue>((current?.availableCues ?? []).map((c) => [c.id, c])), [current]);
  const dirty = !!current && !!fields && JSON.stringify(normalizeCues(current)) !== JSON.stringify(fields);

  const settle = (result: SaveResult<CuePreferences>) => {
    switch (result.status) {
      case 'saved': setCurrent(result.value); setFields(normalizeCues(result.value)); onBack(); return;
      case 'stale': setCurrent(result.latest); setBanner({ kind: 'info', text: COPY.stale }); return; // local edits kept
      case 'unknown':
        setBanner({ kind: 'error', text: CC.unconfirmed, retry: () => void save(result.retry) });
        return;
      default:
        if (result.error.status === 401) onUnauthenticated();
        else setBanner({ kind: 'error', text: errorCopy(result.error) });
    }
  };
  const save = (attempt?: () => Promise<SaveResult<CuePreferences>>) => single(async () => {
    if (!current || !fields) return;
    setBanner(null);
    const base = current;
    const body: Fields = { ...fields, kept: [...fields.order] };
    settle(await (attempt ?? (() => guardedSave(() => resources.saveCues(base, body), () => resources.cues(exerciseId))))());
  });

  const edit = (fn: (f: Fields) => Fields) => setFields((f) => (f ? fn(f) : f));
  const reject = (id: string) => edit((f) => ({
    order: f.order.filter((x) => x !== id), kept: f.kept.filter((x) => x !== id),
    rejected: [...f.rejected, id], replacementRequested: f.replacementRequested.filter((x) => x !== id),
  }));
  const restore = (id: string) => edit((f) => ({ ...f, rejected: f.rejected.filter((x) => x !== id), order: [...f.order, id], kept: [...f.kept, id] }));
  const requestNew = (id: string) => edit((f) => (f.replacementRequested.includes(id) ? f : { ...f, replacementRequested: [...f.replacementRequested, id] }));
  const cancelNew = (id: string) => edit((f) => ({ ...f, replacementRequested: f.replacementRequested.filter((x) => x !== id) }));
  // Pure state change: the caller owns any haptic, so a re-run updater never fires one twice.
  const move = (from: number, to: number) => edit((f) => {
    const next = moveItem(f.order, from, to);
    return next === f.order ? f : { ...f, order: [...next], kept: [...next] };
  });

  return (
    <Screen testID="screen-cues"
      nav={<Nav back={backLabel} onBack={onBack} trailing={dirty
        ? <PlainAction label={CC.done} captureId="a-cues-done" chevron={null} placement="trailing" disabled={busy} onPress={() => void save()} />
        : <PlainAction label={CC.done} captureId="a-cues-done" chevron={null} placement="trailing" onPress={onBack} />} />}>
      <Gutter>
        <Title text={CC.title(exerciseName)} testID="a-cues-title" />
        <Subtitle text={CC.subtitle} />
      </Gutter>
      {banner ? (
        <Section tight><Notice kind={banner.kind} text={banner.text} announce action={banner.retry ? { label: CC.tryAgain, onPress: banner.retry } : null} /></Section>
      ) : null}
      {!current || !fields ? <Section><Spinner /></Section> : (
        <>
          <Section style={s.first}>
            <View style={s.label}>
              <Txt role="bodyStrong" accessibilityRole="header">{CC.alwaysShown}</Txt>
              <Txt role="meta" tone="secondary">{CC.alwaysShownHint}</Txt>
            </View>
            <View testID="a-cues-locked" accessibilityRole="list">
              {current.requiredConstraints.map((c, i, list) => (
                <View key={c.id} style={[s.row, i === list.length - 1 && s.rowLast]}>
                  <View style={s.lock} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                    <Icon name="lock" size={L.icon.notice} color={t.color.ink} />
                  </View>
                  <Txt role="body" style={s.text}>{c.text}</Txt>
                </View>
              ))}
            </View>
          </Section>
          <Section>
            <Txt role="bodyStrong" accessibilityRole="header">{CC.yourCues}</Txt>
            <MyCues order={fields.order} byId={byId} requested={fields.replacementRequested} advanced={advanced}
              onMove={move} onReject={reject} onReplace={requestNew} onCancelReplace={cancelNew} />
            {advanced ? <Txt role="meta" tone="secondary" testID="a-cues-advanced-footnote">{CC.advancedFootnote}</Txt>
              : <Txt role="meta" tone="secondary" testID="a-cues-basic-footnote">{CC.basicFootnote}</Txt>}
          </Section>
          {advanced && fields.rejected.length ? (
            <Section style={s.bottom}>
              <Txt role="bodyStrong" accessibilityRole="header">{CC.notForMe}</Txt>
              {fields.rejected.map((id, i) => {
                const cue = byId.get(id);
                if (!cue) return null;
                return (
                  <View key={id} style={[s.row, i === fields.rejected.length - 1 && s.rowLast]}>
                    <RemovedRow text={cue.text} onRestore={() => restore(id)} />
                  </View>
                );
              })}
            </Section>
          ) : null}
        </>
      )}
    </Screen>
  );
}

/** The drag in progress, shared with the UI thread: the row lifted (-1 when none), the slot it points at, and its offset. */
type Drag = { from: SharedValue<number>; to: SharedValue<number>; dy: SharedValue<number>; slots: SharedValue<Slot[]> };

const UNMEASURED: Slot = { y: 0, height: 0 };

function MyCues({ order, byId, requested, advanced, onMove, onReject, onReplace, onCancelReplace }: {
  order: readonly string[]; byId: ReadonlyMap<string, Cue>; requested: readonly string[]; advanced: boolean;
  onMove: (from: number, to: number) => void; onReject: (id: string) => void; onReplace: (id: string) => void;
  onCancelReplace: (id: string) => void;
}) {
  const reduce = useReduceMotion();
  const from = useSharedValue(-1);
  const to = useSharedValue(-1);
  const dy = useSharedValue(0);
  const slotsShared = useSharedValue<Slot[]>([]);
  const drag: Drag = { from, to, dy, slots: slotsShared };
  // Measured slots by cue id (row plus any request note under it), and the order they are read in.
  const slots = useRef(new Map<string, Slot>());
  const latestOrder = useRef(order);
  latestOrder.current = order;
  // The primary star pops in only when the person changed which cue is first, never on arrival.
  const reordered = useRef(false);

  const syncSlots = useCallback(() => {
    slotsShared.value = latestOrder.current.map((id) => slots.current.get(id) ?? UNMEASURED);
  }, [slotsShared]);
  const idle = useCallback(() => { from.value = -1; to.value = -1; }, [from, to]);

  // A new order has been committed: the rows' layouts now carry the move, so the drag hands over (the gap and the
  // lifted row settle from where they are) and the UI thread reads the new slot order.
  useLayoutEffect(() => {
    idle();
    syncSlots();
  }, [order, idle, syncSlots]);

  const onSlotLayout = useCallback((id: string, event: LayoutChangeEvent) => {
    const { y, height } = event.nativeEvent.layout;
    const known = slots.current.get(id);
    if (known && Math.abs(known.y - y) < 1 && Math.abs(known.height - height) < 1) return;
    slots.current.set(id, { y, height });
    syncSlots();
  }, [syncSlots]);

  const rejectCue = useCallback((id: string) => {
    if (latestOrder.current[0] === id) reordered.current = true;
    onReject(id);
  }, [onReject]);
  const moveTo = useCallback((index: number, target: number) => {
    if (target < 0 || target >= latestOrder.current.length || target === index) return;
    reordered.current = true;
    haptic('selection');
    onMove(index, target);
  }, [onMove]);
  /** A drag let go `offset` points from where it started: land by the measured slots, or settle back. */
  const drop = useCallback((index: number, offset: number) => {
    const measured = latestOrder.current.map((id) => slots.current.get(id) ?? UNMEASURED);
    const target = dropIndex(measured, index, offset);
    if (target === index) { idle(); return; }
    reordered.current = true;
    onMove(index, target);
  }, [idle, onMove]);

  return (
    <View testID="a-cues-mine" accessibilityRole="list">
      {order.map((id, i) => {
        const cue = byId.get(id);
        if (!cue) return null;
        const isRequested = requested.includes(id);
        const last = i === order.length - 1;
        return (
          <CueSlot key={id} id={id} index={i} drag={drag} reduce={reduce} onLayout={onSlotLayout}>
            <CueRow cue={cue} index={i} count={order.length} advanced={advanced} requested={isRequested} last={last && !isRequested}
              drag={drag} reduce={reduce} playStar={reordered.current}
              onMove={moveTo} onDrop={drop} onReject={rejectCue} onReplace={onReplace} />
            {isRequested ? (
              <View testID="a-cue-proposal" style={s.proposal}>
                <Txt role="bodyStrong">{CC.newRequested}</Txt>
                <Txt role="meta" tone="secondary">{CC.newRequestedDetail}</Txt>
                {advanced ? <PlainAction label={CC.cancelRequest} captureId="a-cue-cancel-request" chevron={null} lead="undo-2" onPress={() => onCancelReplace(id)} /> : null}
              </View>
            ) : null}
          </CueSlot>
        );
      })}
    </View>
  );
}

/**
 * One cue's slot in the list (the row and any request note under it). It measures itself; while another row is dragged
 * over it, it steps aside to open the gap; the lifted row follows the finger on a layer above its neighbours. When the
 * order changes, the slot rides a layout transition while the step-aside and the lift settle back to zero, and the two
 * cancel out, so no row jumps. Under Reduce Motion everything lands at once.
 */
function CueSlot({ id, index, drag, reduce, onLayout, children }: {
  id: string; index: number; drag: Drag; reduce: boolean; onLayout: (id: string, event: LayoutChangeEvent) => void;
  children: ReactNode;
}) {
  const { from, to, dy, slots } = drag;
  const quick = timingConfig(motionDuration.quick, reduce, motionEasing.standard);
  // Reads the hover target, never the finger, so a gap animates once per slot change rather than once per frame.
  const gapStyle = useAnimatedStyle(() => {
    const lifted = from.value;
    const shift = lifted >= 0 ? shiftFor(index, lifted, to.value, slots.value[lifted]?.height ?? 0) : 0;
    return {
      zIndex: lifted === index ? 2 : 0,
      transform: [{ translateY: reduce ? shift : withTiming(shift, quick) }],
    };
  });
  const liftStyle = useAnimatedStyle(() => {
    const lifted = from.value;
    if (lifted === index) return { transform: [{ translateY: dy.value }] };
    // Let go (or never lifted): settle onto the slot; under Reduce Motion, at once.
    if (lifted < 0 && !reduce) return { transform: [{ translateY: withTiming(0, quick) }] };
    return { transform: [{ translateY: 0 }] };
  });
  return (
    <Reanimated.View testID={`a-cue-slot-${id}`} onLayout={(event) => onLayout(id, event)} style={gapStyle}
      layout={reduce ? undefined : LinearTransition.duration(motionDuration.quick).easing(motionEasing.standard)}>
      <Reanimated.View style={liftStyle}>{children}</Reanimated.View>
    </Reanimated.View>
  );
}

/** OB-09 CueRow (mine): grip + order + text + visible actions. Basic presentation shows the text only (DGR-002). */
function CueRow({ cue, index, count, advanced, requested, last, drag, reduce, playStar, onMove, onDrop, onReject, onReplace }: {
  cue: Cue; index: number; count: number; advanced: boolean; requested: boolean; last: boolean; drag: Drag; reduce: boolean;
  playStar: boolean;
  onMove: (index: number, to: number) => void; onDrop: (index: number, offset: number) => void;
  onReject: (id: string) => void; onReplace: (id: string) => void;
}) {
  const { large } = useTextScale();
  const { width } = useWindowDimensions();
  const swipeX = useSharedValue(0);
  const swipeStart = useSharedValue(0);
  const armed = useSharedValue(0);
  const { from, to, dy, slots } = drag;
  const position = index + 1;
  const first = index === 0;
  const canReplace = !requested;
  const swipeThreshold = L.cue.minHeight + t.space.s16;

  const reject = useCallback(() => onReject(cue.id), [onReject, cue.id]);
  const replace = useCallback(() => onReplace(cue.id), [onReplace, cue.id]);
  const tick = useCallback(() => haptic('selection'), []);
  const lift = useCallback(() => haptic('light'), []);

  const dragGesture = useMemo(() => Gesture.Pan()
    .withTestId(`a-cue-drag-${cue.id}`)
    .activateAfterLongPress(t.motion.sheet)
    .onStart(() => {
      to.value = index;
      dy.value = 0;
      from.value = index;
      scheduleOnRN(lift);
    })
    .onUpdate((e) => {
      dy.value = e.translationY;
      const target = dropIndex(slots.value, index, e.translationY);
      if (target !== to.value) {
        to.value = target;
        scheduleOnRN(tick);
      }
    })
    .onEnd((e, success) => {
      if (success) scheduleOnRN(onDrop, index, e.translationY);
      else { from.value = -1; to.value = -1; }
    }),
  [cue.id, index, from, to, dy, slots, lift, tick, onDrop]);

  const swipeGesture = useMemo(() => Gesture.Pan()
    .withTestId(`a-cue-swipe-${cue.id}`)
    .activeOffsetX([-t.space.s20, t.space.s20]).failOffsetY([-t.space.s12, t.space.s12])
    .onBegin(() => {
      // A touch catches a row that is still settling: it carries on from where it is.
      cancelAnimation(swipeX);
      swipeStart.value = swipeX.value;
    })
    .onUpdate((e) => {
      const x = swipeStart.value + e.translationX;
      swipeX.value = x;
      const next = x <= -swipeThreshold ? -1 : x >= swipeThreshold && canReplace ? 1 : 0;
      if (next !== armed.value) {
        armed.value = next;
        if (next !== 0) scheduleOnRN(tick);
      }
    })
    .onEnd((e, success) => {
      const x = swipeStart.value + e.translationX;
      if (success && x <= -swipeThreshold) {
        if (reduce) {
          swipeX.value = 0;
          scheduleOnRN(reject);
        } else {
          // Out of the way, then removed; a touch that catches it on the way out keeps the cue.
          swipeX.value = withTiming(-width, timingConfig(motionDuration.quick, false), (finished) => {
            if (finished) scheduleOnRN(reject);
          });
        }
        return;
      }
      if (success && x >= swipeThreshold && canReplace) scheduleOnRN(replace);
      if (reduce) swipeX.value = 0;
      else swipeX.value = withSpring(0, springConfig('snappy', false, e.velocityX));
    })
    .onFinalize(() => { armed.value = 0; }),
  [cue.id, swipeX, swipeStart, armed, swipeThreshold, canReplace, reduce, width, tick, reject, replace]);

  const contentStyle = useAnimatedStyle(() => ({
    backgroundColor: from.value === index ? t.color.selection : t.color.canvas,
    transform: [{ translateX: swipeX.value }],
  }));
  const removeHint = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, -swipeX.value / swipeThreshold)) }));
  const replaceHint = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, swipeX.value / swipeThreshold)) }));

  const actions = [
    ...(index > 0 ? [{ name: 'moveUp', label: CC.moveUp }] : []),
    ...(index < count - 1 ? [{ name: 'moveDown', label: CC.moveDown }] : []),
    { name: 'remove', label: CC.remove },
    ...(requested ? [] : [{ name: 'replace', label: CC.askNew }]),
  ];

  const content = (
    <Reanimated.View testID={`a-cue-${position}`} accessible
      accessibilityLabel={advanced ? CC.rowLabel(position, cue.text, first) : cue.text}
      accessibilityActions={advanced ? actions : []}
      onAccessibilityAction={(e) => {
        switch (e.nativeEvent.actionName) {
          case 'moveUp': onMove(index, index - 1); break;
          case 'moveDown': onMove(index, index + 1); break;
          case 'remove': onReject(cue.id); break;
          case 'replace': onReplace(cue.id); break;
        }
      }}
      style={[s.row, s.rowSurface, (last || requested) && s.rowLast, advanced && contentStyle]}>
      {advanced ? (
        <GestureDetector gesture={dragGesture}>
          <View style={[s.grip, large && s.topAligned]} accessibilityLabel={CC.reorderLabel(cue.text)} accessibilityRole="button">
            <Icon name="grip-vertical" size={L.icon.standard} color={t.color.secondary} />
          </View>
        </GestureDetector>
      ) : null}
      {advanced ? <Txt role="sectionTitle" style={[s.ord, s.ordTop]} accessibilityElementsHidden importantForAccessibility="no">{String(position)}</Txt> : null}
      <View style={[s.main, advanced && s.mainAdvanced]}>
        <Txt role="body" style={[s.text, advanced && s.textAdvanced]}>{cue.text}</Txt>
        {advanced && first ? <PrimaryBadge play={playStar} reduce={reduce} /> : null}
        {advanced ? (
          <View style={s.actions}>
            <IconAction icon="chevron-up" testID={`a-cue-up-${position}`} label={CC.moveUpLabel(cue.text)} disabled={index === 0}
              onPress={() => onMove(index, index - 1)} />
            <IconAction icon="chevron-down" testID={`a-cue-down-${position}`} label={CC.moveDownLabel(cue.text)} disabled={index === count - 1}
              onPress={() => onMove(index, index + 1)} />
            {!requested ? (
              <PlainAction label={CC.replace} captureId={`a-cue-replace-${position}`} chevron={null} onPress={() => onReplace(cue.id)}
                accessibilityLabel={CC.replaceLabel(cue.text)} style={s.textAction} />
            ) : null}
            <PlainAction label={CC.remove} captureId={`a-cue-remove-${position}`} chevron={null} lead="x" onPress={() => onReject(cue.id)}
              accessibilityLabel={CC.removeLabel(cue.text)} style={s.textAction} />
          </View>
        ) : null}
      </View>
    </Reanimated.View>
  );
  if (!advanced) return content;
  return (
    <View style={s.swipeFrame}>
      <View style={s.underlay} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none">
        <Reanimated.View style={[s.underlayStart, replaceHint]}>
          {canReplace ? (
            <>
              <Icon name="refresh-cw" size={L.icon.standard} color={actionText} />
              <Txt role="bodyStrong" tone="action">{CC.swipeNew}</Txt>
            </>
          ) : null}
        </Reanimated.View>
        <Reanimated.View style={[s.underlayEnd, removeHint]}>
          <Txt role="bodyStrong" tone="error">{CC.swipeRemove}</Txt>
          <Icon name="trash-2" size={L.icon.standard} color={t.color.error} />
        </Reanimated.View>
      </View>
      <GestureDetector gesture={swipeGesture}>{content}</GestureDetector>
    </View>
  );
}

/** The star on the first cue. It pops in when a reorder makes a cue first (a fade only under Reduce Motion). */
function PrimaryBadge({ play, reduce }: { play: boolean; reduce: boolean }) {
  const scale = useSharedValue(play && !reduce ? motionScale.pop : 1);
  const opacity = useSharedValue(play ? 0 : 1);
  useEffect(() => {
    if (!play) return;
    opacity.value = withTiming(1, fadeTiming(reduce));
    if (!reduce) scale.value = withSpring(1, springConfig('lively', false));
    // Plays once, when this cue becomes first.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value, transform: [{ scale: scale.value }] }));
  return (
    <Reanimated.View testID="a-cue-primary" style={[s.badge, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Icon name="star" size={L.icon.inline} color={actionText} />
      <Txt role="meta" tone="action">{CC.firstCue}</Txt>
    </Reanimated.View>
  );
}

function IconAction({ icon, testID, label, disabled, onPress }: {
  icon: IconName; testID: string; label: string; disabled: boolean; onPress: () => void;
}) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled}
      onPress={onPress} style={({ pressed }) => [s.iconAction, pressed && !disabled && s.pressed]}>
      <Icon name={icon} size={L.icon.standard} color={disabled ? t.color.line : t.color.ink} />
    </Pressable>
  );
}

function RemovedRow({ text, onRestore }: { text: string; onRestore: () => void }) {
  const { large } = useTextScale();
  return (
    <View style={[s.main, large && s.mainLarge]}>
      <Txt role="body" tone="secondary" style={[s.text, large && s.textLarge]}>{text}</Txt>
      <PlainAction label={CC.restore} captureId="a-cue-restore" chevron={null} lead="undo-2" onPress={onRestore}
        accessibilityLabel={CC.restoreLabel(text)} style={large ? s.replaceLarge : s.replace} />
    </View>
  );
}

const s = StyleSheet.create({
  first: { marginTop: t.space.s24 },
  bottom: { marginBottom: t.space.s24 },
  label: { gap: t.space.s8 },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: t.space.s8, minHeight: L.cue.minHeight,
    borderBottomWidth: t.stroke.divider, borderBottomColor: t.color.line,
  },
  rowSurface: { backgroundColor: t.color.canvas },
  rowLast: { borderBottomWidth: 0 },
  lock: { width: L.cue.handleTarget, height: L.cue.handleTarget, alignItems: 'center', justifyContent: 'center', marginLeft: -t.space.s12 },
  grip: {
    width: L.cue.handleTarget, height: L.cue.handleTarget, alignItems: 'center', justifyContent: 'center', marginLeft: -t.space.s12,
    alignSelf: 'flex-start', marginTop: t.space.s4,
  },
  topAligned: { marginTop: t.space.s8 },
  ord: { minWidth: t.type.sectionTitle.fontSize * L.movementRow.ordinalColumn },
  ordTop: { alignSelf: 'flex-start', marginTop: t.space.s12 },
  main: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: t.space.s8 },
  mainAdvanced: { flexDirection: 'column', alignItems: 'flex-start', gap: t.space.s4, paddingBottom: t.space.s4 },
  mainLarge: { flexDirection: 'column', alignItems: 'flex-start', paddingBottom: t.space.s8 },
  text: { flex: 1, minWidth: 0, paddingVertical: t.space.s12 },
  textAdvanced: { flex: 0, alignSelf: 'stretch', paddingBottom: t.space.s0 },
  textLarge: { flex: 0, paddingBottom: t.space.s0 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: t.space.s4 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', marginLeft: -t.space.s12 },
  iconAction: {
    width: L.frame.minimumTarget, height: L.frame.minimumTarget, borderRadius: t.radius.capsule,
    alignItems: 'center', justifyContent: 'center',
  },
  pressed: { backgroundColor: t.color.selection },
  textAction: { paddingLeft: L.plainAction.paddingX, paddingRight: L.plainAction.paddingX },
  replace: { alignSelf: 'center', paddingLeft: L.plainAction.paddingX, paddingRight: t.space.s0 },
  replaceLarge: { alignSelf: 'flex-start', paddingLeft: t.space.s0 },
  swipeFrame: { overflow: 'hidden' },
  underlay: {
    position: 'absolute', top: t.space.s0, right: t.space.s0, bottom: t.space.s0, left: t.space.s0,
    flexDirection: 'row', justifyContent: 'space-between',
  },
  underlayStart: {
    flexDirection: 'row', alignItems: 'center', gap: t.space.s8, paddingHorizontal: t.space.s16,
    backgroundColor: t.color.selection, flex: 1,
  },
  underlayEnd: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: t.space.s8, paddingHorizontal: t.space.s16,
    backgroundColor: t.color.errorSurface, flex: 1,
  },
  proposal: {
    backgroundColor: t.color.selection, borderRadius: t.radius.message, paddingVertical: t.space.s16,
    paddingHorizontal: t.page.coach.proposalPadding, gap: t.space.s8, marginBottom: t.space.s12,
  },
});
