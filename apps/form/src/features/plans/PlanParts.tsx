// Presentational pieces of the plan editor: the name field, the length chips and stepper, the movement list and its rows
// (dragged, nudged, moved by VoiceOver or removed), and the discard prompt. Everything is driven by props. Motion,
// gestures and measurement live here, so the harness that executes PlanEditScreen for real replaces this whole module with
// named stand-ins.
import {
  createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode,
} from 'react';
import { AccessibilityInfo, findNodeHandle, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Reanimated, {
  FadeIn, FadeOut, LinearTransition, runOnJS, useAnimatedStyle, useSharedValue, withSpring, type SharedValue,
} from 'react-native-reanimated';
import type { PlanItem } from '../../api/domain';
import { Icon, semanticIcon, type IconName } from '../shared/icons';
import { FlowStep, type FlowDirection } from '../shared/flowStep';
import { haptic, motionDuration, motionScale, motionSpring, springConfig } from '../shared/motion';
import { Highlight, Shake } from '../shared/motionFeedback';
import { useReduceMotion } from '../shared/motionProvider';
import { L, controlState, light, t } from '../shared/tokens';
import { ChipChoice, ChipSet, FieldError, PrimaryAction, Sheet, Txt, selectionHaptic } from '../shared/ui';
import { maxMultiplier, useTextScale, useTypeStyle } from '../../variants/a/theme';
import { PLAN_COPY } from './planCopy';
import {
  LENGTH_PRESETS, MINUTES_MAX, MINUTES_MIN, NAME_MAX, clampDrag, dropIndex, rowBounds, settleOffset, shiftFor, stepMinutes,
  type RowBox,
} from './planDraft';

export { PLAN_COPY };

/* ---------------- name ---------------- */

/** The plan's name, edited in place as a title. A pencil shows it can be edited; an error shakes it once per `shakeKey`. */
export function PlanNameField({ value, onChange, error, shakeKey, editable = true, testID = 'a-plan-title' }: {
  value: string; onChange: (next: string) => void; error: string | null; shakeKey: number; editable?: boolean; testID?: 'a-plan-title';
}) {
  const [focused, setFocused] = useState(false);
  const input = useRef<TextInput>(null);
  const { style, noNativeScaling } = useTypeStyle('pageTitle');
  // A refused save moves VoiceOver to the field that needs attention.
  useEffect(() => {
    if (!shakeKey || !error) return;
    const handle = input.current ? findNodeHandle(input.current) : null;
    if (handle) AccessibilityInfo.setAccessibilityFocus(handle);
  }, [shakeKey, error]);
  return (
    <View>
      <Shake trigger={shakeKey || null}>
        <View testID={testID} style={[s.nameWrap, focused ? s.nameFocused : error ? s.nameInvalid : s.nameIdle]}>
          <TextInput ref={input} testID="a-plan-name-input" value={value} onChangeText={onChange} editable={editable} maxLength={NAME_MAX}
            returnKeyType="done" selectTextOnFocus autoCapitalize="words" accessibilityLabel={PLAN_COPY.nameLabel}
            accessibilityHint={error ?? undefined} maxFontSizeMultiplier={maxMultiplier('pageTitle')}
            {...(noNativeScaling ? { allowFontScaling: false } : {})}
            onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} selectionColor={t.color.action}
            style={[style, s.nameInput]} />
          {focused ? null : <Icon name="pencil" size={L.icon.inline} color={t.color.secondary} />}
        </View>
      </Shake>
      <FieldError message={error} testID="a-plan-name-error" />
    </View>
  );
}

/* ---------------- length ---------------- */

/** Four common lengths and a stepper for anything else. Both change the same value. */
export function PlanLengthField({ minutes, onChange, disabled = false, testID = 'a-plan-length' }: {
  minutes: number; onChange: (next: number) => void; disabled?: boolean; testID?: 'a-plan-length';
}) {
  const set = (next: number) => { if (!disabled && next !== minutes) onChange(next); };
  return (
    <View testID={testID} style={[s.length, disabled && s.disabled]} pointerEvents={disabled ? 'none' : 'auto'}>
      <Txt role="meta" tone="secondary">{PLAN_COPY.length}</Txt>
      <ChipSet>
        {LENGTH_PRESETS.map((preset) => (
          <ChipChoice key={preset} testID={`a-plan-length-${preset}`} label={PLAN_COPY.minutes(preset)} selected={minutes === preset}
            onPress={() => set(preset)} />
        ))}
      </ChipSet>
      <View style={s.stepper}>
        <StepButton icon="minus" label={PLAN_COPY.decrease} testID="a-plan-length-dec" disabled={disabled || minutes <= MINUTES_MIN}
          onPress={() => { selectionHaptic(); set(stepMinutes(minutes, -1)); }} />
        <Txt role="value" testID="a-plan-length-value" style={s.tabular} accessibilityLiveRegion="polite">{PLAN_COPY.minutes(minutes)}</Txt>
        <StepButton icon="plus" label={PLAN_COPY.increase} testID="a-plan-length-inc" disabled={disabled || minutes >= MINUTES_MAX}
          onPress={() => { selectionHaptic(); set(stepMinutes(minutes, 1)); }} />
      </View>
    </View>
  );
}

function StepButton({ icon, label, testID, disabled, tone = 'ink', onPress }: {
  icon: IconName; label: string; testID: string; disabled?: boolean; tone?: 'ink' | 'error'; onPress: () => void;
}) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }}
      disabled={disabled} onPress={onPress} style={({ pressed }) => [s.stepButton, pressed && s.pressed]}>
      <Icon name={icon} size={L.icon.standard} color={disabled ? t.color.secondary : t.color[tone]} />
    </Pressable>
  );
}

/* ---------------- movement list ---------------- */

/** A lifted row grows this much: the inverse of the card entrance scale, so a lift and a landing read as one motion. */
const LIFT_SCALE = 2 - motionScale.enterCard;
const ROW_LAYOUT = LinearTransition.springify()
  .stiffness(motionSpring.smooth.stiffness).damping(motionSpring.smooth.damping).mass(motionSpring.smooth.mass);
const ROW_ENTER = FadeIn.duration(motionDuration.base);
const ROW_EXIT = FadeOut.duration(motionDuration.quick);
const ROW_FADE_REDUCED = FadeIn.duration(motionDuration.reduced);
const ROW_EXIT_REDUCED = FadeOut.duration(motionDuration.reduced);
const decorative = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const };

/**
 * The drag state every row of one list shares. `active` is the lifted row (or -1), `target` where it would land,
 * `dragY` how far it has travelled, `bounds` the rows' places frozen at the lift and `boxes` their latest measurements.
 */
type ReorderShared = {
  active: SharedValue<number>; target: SharedValue<number>; dragY: SharedValue<number>;
  bounds: SharedValue<RowBox[]>; boxes: SharedValue<(RowBox | null)[]>;
};
type Reorder = ReorderShared & {
  /** True from a lift until the drop has landed: rows then skip their layout spring, so the new order lands in place. */
  dragging: boolean;
  measure: (id: string, box: RowBox) => void;
  begin: () => void;
  /** Called once a drop has come to rest (after any move is sent): every row returns to its own layout. */
  settle: () => void;
  /** A row that was not in the last committed list (added, swapped in or put back) fades in; the first rows do not. */
  isNew: (id: string) => boolean;
};

const ReorderContext = createContext<Reorder | null>(null);

function useReorderShared(): ReorderShared {
  const active = useSharedValue(-1);
  const target = useSharedValue(-1);
  const dragY = useSharedValue(0);
  const bounds = useSharedValue<RowBox[]>([]);
  const boxes = useSharedValue<(RowBox | null)[]>([]);
  return useMemo(() => ({ active, target, dragY, bounds, boxes }), [active, target, dragY, bounds, boxes]);
}

/** A row outside a list still works: it gets its own state, measures nothing and its drag uses the row height. */
function useReorder(): Reorder {
  const shared = useContext(ReorderContext);
  const own = useReorderShared();
  const lone = useMemo<Reorder>(() => ({
    ...own, dragging: false, measure: () => undefined, begin: () => undefined,
    settle: () => { own.active.value = -1; own.target.value = -1; own.dragY.value = 0; }, isNew: () => false,
  }), [own]);
  return shared ?? lone;
}

/**
 * The movement list. It measures every row as it lays out (by movement, so a reorder or a wrapped name never mixes
 * sizes up) and shares one drag between its rows: the lifted row follows the finger, the rows it passes step aside by
 * its real height, and on release it settles into the gap before the new order is sent.
 */
export function PlanReorderList({ ids, reordering, children, testID = 'a-plan-list' }: {
  ids: readonly string[]; reordering: boolean; children?: ReactNode; testID?: string;
}) {
  const shared = useReorderShared();
  const { active, target, dragY, boxes } = shared;
  const [dragging, setDragging] = useState(false);
  const [landed, setLanded] = useState(0);
  const measured = useRef(new Map<string, RowBox>());
  const order = useRef(ids);
  order.current = ids;
  // The ids of the last committed render: a row whose id is not among them has just been added (or put back).
  const seen = useRef<ReadonlySet<string> | null>(null);
  seen.current ??= new Set(ids);
  const publish = useCallback(() => {
    boxes.value = order.current.map((id) => measured.current.get(id) ?? null);
  }, [boxes]);
  const reset = useCallback(() => {
    active.value = -1;
    target.value = -1;
    dragY.value = 0;
  }, [active, target, dragY]);
  const key = ids.join('\n');
  useEffect(() => {
    seen.current = new Set(order.current);
    for (const id of [...measured.current.keys()]) if (!order.current.includes(id)) measured.current.delete(id);
    publish();
  }, [key, publish]);
  // A drop sends the new order and asks for this in the same render, so the rows leave their drag offsets in the
  // commit that gives them their new places.
  useLayoutEffect(() => {
    if (!landed) return;
    reset();
    setDragging(false);
  }, [landed, reset]);
  useEffect(() => {
    if (reordering) return;
    reset();
    setDragging(false);
  }, [reordering, reset]);
  const value = useMemo<Reorder>(() => ({
    ...shared,
    dragging,
    measure: (id, box) => {
      const was = measured.current.get(id);
      if (was && was.y === box.y && was.height === box.height) return;
      measured.current.set(id, { y: box.y, height: box.height });
      publish();
    },
    begin: () => setDragging(true),
    settle: () => setLanded((n) => n + 1),
    isNew: (id) => !(seen.current?.has(id) ?? true),
  }), [shared, dragging, publish]);
  return (
    <ReorderContext.Provider value={value}>
      <View testID={testID} accessibilityRole="list">{children}</View>
    </ReorderContext.Provider>
  );
}

/* ---------------- movement row ---------------- */

/**
 * One movement in the plan. Outside Reorder it is a tappable row. In Reorder it shows a grip (press and hold, then
 * drag) and Move up, Move down and Remove buttons; the row itself is inert. VoiceOver can always move a row. A drag
 * lifts the row with a medium tap, ticks once per new position, and lands with a light tap; under Reduce Motion it
 * lands at once and nothing scales or springs. A move is spoken as the new position. `highlightKey` washes the row
 * when it changes.
 */
export function PlanItemRow({ item, index, count, name, meta, reordering, disabled, highlightKey, onPress, onMove, onRemove, testID }: {
  item: PlanItem; index: number; count: number; name: string; meta: string[];
  reordering: boolean; disabled: boolean; highlightKey?: string | number;
  onPress: () => void; onMove: (to: number) => void; onRemove?: () => void; testID: string;
}) {
  const reduce = useReduceMotion();
  const { large } = useTextScale();
  const list = useReorder();
  const { active, target, dragY, bounds, boxes } = list;
  const lift = useSharedValue(0);
  const [lifted, setLifted] = useState(false);
  // Drag callbacks keep one identity for the whole drag and read the latest props from here.
  const latest = useRef({ name, count, disabled, onMove, list });
  latest.current = { name, count, disabled, onMove, list };

  const move = (requested: number) => {
    const to = Math.min(count - 1, Math.max(0, requested));
    if (disabled || to === index) return;
    selectionHaptic();
    AccessibilityInfo.announceForAccessibility(PLAN_COPY.moved(name, to + 1, count));
    onMove(to);
  };
  const onLift = useCallback(() => {
    haptic('medium');
    setLifted(true);
    latest.current.list.begin();
  }, []);
  const onSlot = useCallback(() => { haptic('selection'); }, []);
  const onRelease = useCallback(() => { haptic('light'); }, []);
  const onSettled = useCallback((from: number, to: number) => {
    const now = latest.current;
    setLifted(false);
    if (to !== from && !now.disabled) {
      AccessibilityInfo.announceForAccessibility(PLAN_COPY.moved(now.name, to + 1, now.count));
      now.onMove(to);
    }
    now.list.settle();
  }, []);

  const springs = useMemo(() => ({ nudge: springConfig('snappy', reduce), land: springConfig('instant', reduce) }), [reduce]);
  const enabled = reordering && !disabled && count > 1;
  const fallback = L.movementRow.minHeight;
  const drag = useMemo(() => Gesture.Pan()
    .enabled(enabled)
    .activateAfterLongPress(t.motion.sheet)
    .withTestId(`${testID}-drag`)
    .onStart(() => {
      if (active.value >= 0) return; // another row is already lifted
      bounds.value = rowBounds(boxes.value, count, fallback);
      active.value = index;
      target.value = index;
      dragY.value = 0;
      lift.value = reduce ? 1 : withSpring(1, springs.nudge);
      runOnJS(onLift)();
    })
    .onUpdate((event) => {
      if (active.value !== index) return;
      const dy = clampDrag(bounds.value, index, event.translationY);
      dragY.value = dy;
      const to = dropIndex(bounds.value, index, dy);
      if (to === target.value) return;
      target.value = to;
      runOnJS(onSlot)();
    })
    .onEnd((_event, success) => {
      if (active.value !== index) return;
      if (!success) target.value = index; // a cancelled drag goes home
      const to = target.value;
      const rest = settleOffset(bounds.value, index, to);
      runOnJS(onRelease)();
      if (reduce) {
        dragY.value = rest;
        lift.value = 0;
        runOnJS(onSettled)(index, to);
        return;
      }
      lift.value = withSpring(0, springs.nudge);
      dragY.value = withSpring(rest, springs.land, () => { runOnJS(onSettled)(index, to); });
    }), [enabled, testID, index, count, fallback, reduce, springs, active, target, dragY, bounds, boxes, lift, onLift, onSlot, onRelease, onSettled]);

  // Three layers: the slot keeps the list's stacking and layout spring, the middle steps aside for a dragged
  // neighbour, and the inner one carries the lifted row.
  const stack = useAnimatedStyle(() => ({ zIndex: active.value === index ? 2 : 0 }));
  const nudge = useAnimatedStyle(() => {
    const held = active.value;
    const shift = held < 0 || held === index ? 0 : shiftFor(bounds.value, index, held, target.value);
    return { transform: [{ translateY: reduce || held < 0 ? shift : withSpring(shift, springs.nudge) }] };
  });
  const carry = useAnimatedStyle(() => {
    const mine = active.value === index;
    return {
      transform: [
        { translateY: mine ? dragY.value : 0 },
        { scale: mine && !reduce ? 1 + (LIFT_SCALE - 1) * lift.value : 1 },
      ],
    };
  });

  const actions = [
    ...(index > 0 ? [{ name: 'moveUp', label: PLAN_COPY.moveUp }] : []),
    ...(index < count - 1 ? [{ name: 'moveDown', label: PLAN_COPY.moveDown }] : []),
  ];
  const last = index === count - 1;
  const controls = reordering ? (
    <View style={[s.controls, large && s.controlsLarge]}>
      <StepButton icon="chevron-up" label={PLAN_COPY.moveUp} testID={`${testID}-up`} disabled={disabled || index === 0}
        onPress={() => move(index - 1)} />
      <StepButton icon="chevron-down" label={PLAN_COPY.moveDown} testID={`${testID}-down`} disabled={disabled || last}
        onPress={() => move(index + 1)} />
      {onRemove ? (
        <StepButton icon={semanticIcon.remove} tone="error" label={PLAN_COPY.removeRow(name)} testID={`${testID}-remove`} disabled={disabled}
          onPress={() => { if (disabled) return; selectionHaptic(); onRemove(); }} />
      ) : null}
    </View>
  ) : null;
  return (
    <Reanimated.View testID={`${testID}-slot`} style={stack}
      onLayout={(event) => list.measure(item.id, event.nativeEvent.layout)}
      layout={reduce || list.dragging ? undefined : ROW_LAYOUT}
      entering={list.isNew(item.id) ? (reduce ? ROW_FADE_REDUCED : ROW_ENTER) : undefined}
      exiting={reduce ? ROW_EXIT_REDUCED : ROW_EXIT}>
      <Reanimated.View style={nudge}>
        <Reanimated.View testID={`${testID}-carry`} style={carry}>
          <Highlight tone="success" trigger={highlightKey ?? 0}>
            <View testID={`${testID}-card`} style={[s.row, last && s.rowLast, lifted && s.rowLifted]}>
              <View style={s.line}>
                {reordering ? (
                  // The grip is for touch; VoiceOver and Switch Control use the buttons and the row's actions instead.
                  <GestureDetector gesture={drag}>
                    <View style={s.grip} {...decorative}>
                      <Icon name="grip-vertical" size={L.icon.standard} color={lifted ? t.color.ink : t.color.secondary} />
                    </View>
                  </GestureDetector>
                ) : null}
                <Pressable testID={testID} accessibilityRole="button" disabled={disabled || reordering} onPress={onPress}
                  accessibilityActions={actions}
                  onAccessibilityAction={(event) => {
                    if (event.nativeEvent.actionName === 'moveUp') move(index - 1);
                    else if (event.nativeEvent.actionName === 'moveDown') move(index + 1);
                  }}
                  style={({ pressed }) => [s.main, pressed && !reordering && s.pressed]}>
                  <Txt role="sectionTitle" tone="secondary" style={s.ord} accessibilityElementsHidden importantForAccessibility="no">
                    {String(index + 1)}
                  </Txt>
                  <View style={s.text}>
                    <Txt role="bodyStrong">{name}</Txt>
                    <Prescription parts={meta} stacked={large} />
                  </View>
                  {reordering ? null : <Icon name="chevron-right" size={L.icon.inline} color={t.color.secondary} />}
                </Pressable>
                {large ? null : controls}
              </View>
              {large ? controls : null}
            </View>
          </Highlight>
        </Reanimated.View>
      </Reanimated.View>
    </Reanimated.View>
  );
}

/** Sets, reps and load on one line with quiet dots between them; at large text each takes its own line. */
function Prescription({ parts, stacked }: { parts: readonly string[]; stacked: boolean }) {
  return (
    <View style={[s.prescription, stacked && s.prescriptionStacked]}>
      {parts.map((part, i) => (
        <View key={`${i}:${part}`} style={s.part}>
          {i > 0 && !stacked ? <View style={s.partDot} {...decorative} /> : null}
          <Txt role="meta" tone="secondary" style={s.digits}>{part}</Txt>
        </View>
      ))}
    </View>
  );
}

/* ---------------- sheet pages ---------------- */

/** One page of a sheet that has two (the movement sheet's edit fields and its Demo and cues page). */
export function SheetStep({ stepKey, direction, children }: { stepKey: string; direction: FlowDirection; children?: ReactNode }) {
  // A step inside a scrolling sheet takes its height from its content; flex 1 would collapse it.
  return <FlowStep stepKey={stepKey} direction={direction} style={s.sheetStep}>{children}</FlowStep>;
}

/* ---------------- discard ---------------- */

/** Why the draft would be thrown away: leaving the editor, or taking the version saved on another device instead. */
export type DiscardReason = 'leave' | 'latest';

/**
 * Asks before unsaved edits are thrown away. Keep is the prominent, safe answer; the destructive one is quieter. The
 * changes that would be lost are listed, so the choice is made knowing what goes.
 */
export function DiscardSheet({ visible, planName, reason = 'leave', changes = [], onKeep, onDiscard }: {
  visible: boolean; planName: string; reason?: DiscardReason; changes?: readonly string[]; onKeep: () => void; onDiscard: () => void;
}) {
  const latest = reason === 'latest';
  return (
    <Sheet visible={visible} title={latest ? PLAN_COPY.latestTitle : PLAN_COPY.discardTitle} onClose={onKeep}
      closeTestID="a-plan-discard-close" testID="a-plan-discard-sheet"
      actions={(
        <>
          <PrimaryAction label={latest ? PLAN_COPY.keepMine : PLAN_COPY.keepEditing} captureId="a-plan-discard-keep" onPress={onKeep} />
          <View style={s.center}>
            <Pressable testID="a-plan-discard-confirm" accessibilityRole="button" onPress={onDiscard}
              style={({ pressed }) => [s.destructive, pressed && s.pressed]}>
              <Txt role="bodyStrong" tone="error">{latest ? PLAN_COPY.useLatestConfirm : PLAN_COPY.discard}</Txt>
            </Pressable>
          </View>
        </>
      )}>
      <Txt role="body">{latest ? PLAN_COPY.latestBody(planName) : PLAN_COPY.discardBody(planName)}</Txt>
      {changes.length ? (
        <View testID="a-plan-discard-changes" style={s.changes}>
          {changes.map((line) => (
            <View key={line} style={s.change}>
              <View style={s.changeDot} {...decorative} />
              <Txt role="meta" tone="secondary" style={s.changeText}>{line}</Txt>
            </View>
          ))}
        </View>
      ) : null}
    </Sheet>
  );
}

const s = StyleSheet.create({
  nameWrap: { flexDirection: 'row', alignItems: 'center', gap: t.space.s8, borderBottomWidth: t.stroke.divider },
  nameIdle: { borderBottomColor: t.color.line },
  nameFocused: { borderBottomColor: t.color.action },
  nameInvalid: { borderBottomColor: t.color.error },
  nameInput: { flex: 1, minWidth: t.space.s0, paddingVertical: t.space.s4 },
  length: { gap: t.space.s8 },
  disabled: { opacity: controlState.disabledOpacity },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: t.space.s8 },
  stepButton: { width: L.frame.minimumTarget, height: L.frame.minimumTarget, alignItems: 'center', justifyContent: 'center', borderRadius: t.radius.small },
  tabular: { fontVariant: ['tabular-nums'], minWidth: t.space.s64, textAlign: 'center' },
  pressed: { backgroundColor: t.color.selection },
  row: { minHeight: L.movementRow.minHeight, borderBottomWidth: t.stroke.divider, borderBottomColor: t.color.line, borderCurve: 'continuous' },
  rowLast: { borderBottomWidth: 0 },
  rowLifted: {
    backgroundColor: light.color.surfaceRaised, borderRadius: t.radius.small, borderBottomColor: t.color.transparent,
    boxShadow: light.elevation.e3,
  },
  line: { flexDirection: 'row', alignItems: 'center' },
  main: {
    flex: 1, minWidth: t.space.s0, flexDirection: 'row', alignItems: 'center', gap: L.movementRow.gap, minHeight: L.movementRow.minHeight,
    paddingVertical: L.movementRow.paddingY,
  },
  grip: { width: L.frame.minimumTarget, height: L.frame.minimumTarget, alignItems: 'center', justifyContent: 'center' },
  ord: { minWidth: t.type.sectionTitle.fontSize * L.movementRow.ordinalColumn, alignSelf: 'flex-start', fontVariant: ['tabular-nums'] },
  text: { flex: 1, minWidth: t.space.s0, gap: L.movementRow.detailGap },
  prescription: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: t.space.s8, rowGap: t.space.s2 },
  prescriptionStacked: { flexDirection: 'column', alignItems: 'flex-start' },
  part: { flexDirection: 'row', alignItems: 'center', gap: t.space.s8 },
  partDot: { width: t.space.s4, height: t.space.s4, borderRadius: t.radius.capsule, backgroundColor: t.color.controlBorder },
  digits: { fontVariant: ['tabular-nums'] },
  controls: { flexDirection: 'row' },
  controlsLarge: { alignSelf: 'flex-end' },
  sheetStep: { flex: 0 },
  center: { alignItems: 'center' },
  destructive: { minHeight: L.plainAction.minHeight, justifyContent: 'center', paddingHorizontal: L.plainAction.paddingX, borderRadius: t.radius.small },
  changes: { gap: t.space.s4 },
  change: { flexDirection: 'row', alignItems: 'flex-start', gap: t.space.s8 },
  changeDot: {
    width: t.space.s4, height: t.space.s4, borderRadius: t.radius.capsule, backgroundColor: t.color.controlBorder,
    marginTop: (t.type.meta.lineHeight - t.space.s4) / 2,
  },
  changeText: { flex: 1, minWidth: t.space.s0 },
});
