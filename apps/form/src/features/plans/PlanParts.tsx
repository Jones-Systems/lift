// Presentational pieces of the plan editor: the name field, the length chips and stepper, a movement row that can be
// dragged, nudged or moved by VoiceOver, and the discard prompt. Everything is driven by props. Motion and gestures live
// here, so the harness that executes PlanEditScreen for real replaces this whole module with named stand-ins.
import { tokens as v3 } from '../shared/editions.tokens';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, findNodeHandle, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Reanimated, { LinearTransition, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import type { PlanItem } from '../../api/domain';
import { Icon } from '../shared/icons';
import { FlowStep, type FlowDirection } from '../shared/flowStep';
import { Highlight, Shake } from '../shared/motionFeedback';
import { useReduceMotion } from '../shared/motionProvider';
import { L, t } from '../shared/tokens';
import { ChipChoice, ChipSet, FieldError, MetaLine, PrimaryAction, Sheet, Txt, selectionHaptic } from '../shared/ui';
import { maxMultiplier, useTypeStyle } from '../../variants/a/theme';
import { PLAN_COPY } from './planCopy';
import { LENGTH_PRESETS, MINUTES_MAX, MINUTES_MIN, NAME_MAX, stepMinutes } from './planDraft';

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

function StepButton({ icon, label, testID, disabled, onPress }: {
  icon: 'minus' | 'plus' | 'chevron-up' | 'chevron-down'; label: string; testID: string; disabled?: boolean; onPress: () => void;
}) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }}
      disabled={disabled} onPress={onPress} style={({ pressed }) => [s.stepButton, pressed && s.pressed]}>
      <Icon name={icon} size={L.icon.standard} color={disabled ? t.color.secondary : t.color.ink} />
    </Pressable>
  );
}

/* ---------------- movement row ---------------- */

/**
 * One movement in the plan. Outside Reorder it is a tappable row. In Reorder it shows a grip (press and hold, then
 * drag), and move up and move down buttons; the row itself is inert. VoiceOver can always move a row. A move is
 * confirmed with a selection haptic and spoken as the new position. `highlightKey` washes the row when it changes.
 */
export function PlanItemRow({ item, index, count, name, meta, reordering, disabled, highlightKey, onPress, onMove, testID }: {
  item: PlanItem; index: number; count: number; name: string; meta: string[];
  reordering: boolean; disabled: boolean; highlightKey?: string | number;
  onPress: () => void; onMove: (to: number) => void; testID: string;
}) {
  const reduce = useReduceMotion();
  const dragY = useSharedValue(0);
  const lifted = useSharedValue(0);
  const step = L.movementRow.minHeight;
  const move = (requested: number) => {
    const to = Math.min(count - 1, Math.max(0, requested));
    if (disabled || to === index) return;
    selectionHaptic();
    AccessibilityInfo.announceForAccessibility(PLAN_COPY.moved(name, to + 1, count));
    onMove(to);
  };
  const drag = Gesture.Pan().enabled(reordering && !disabled).activateAfterLongPress(t.motion.sheet)
    .onStart(() => { lifted.value = 1; })
    .onUpdate((event) => { dragY.value = event.translationY; })
    .onEnd((event) => { runOnJS(move)(index + Math.round(event.translationY / step)); })
    .onFinalize(() => { dragY.value = withTiming(0, { duration: t.motion.press }); lifted.value = 0; });
  const liftStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: dragY.value }],
    zIndex: lifted.value ? 1 : 0,
    backgroundColor: lifted.value ? t.color.selection : t.color.canvas,
  }));
  const actions = [
    ...(index > 0 ? [{ name: 'moveUp', label: PLAN_COPY.moveUp }] : []),
    ...(index < count - 1 ? [{ name: 'moveDown', label: PLAN_COPY.moveDown }] : []),
  ];
  const last = index === count - 1;
  return (
    <Reanimated.View layout={reduce ? undefined : LinearTransition.springify().stiffness(260).damping(30)}>
      <Highlight tone="success" trigger={highlightKey ?? 0}>
        <Reanimated.View style={[s.row, last && s.rowLast, reordering && liftStyle]}>
          {reordering ? (
            <GestureDetector gesture={drag}>
              <View style={s.grip} accessibilityRole="button" accessibilityLabel={PLAN_COPY.grip}>
                <Icon name="grip-vertical" size={L.icon.standard} color={t.color.secondary} />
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
            <Txt role="sectionTitle" style={s.ord} accessibilityElementsHidden importantForAccessibility="no">{String(index + 1)}</Txt>
            <View style={s.text}>
              <Txt role="bodyStrong">{name}</Txt>
              <MetaLine items={meta} />
            </View>
            {reordering ? null : <Icon name="chevron-right" size={L.icon.inline} color={t.color.secondary} />}
          </Pressable>
          {reordering ? (
            <View style={s.moveButtons}>
              <StepButton icon="chevron-up" label={PLAN_COPY.moveUp} testID={`${testID}-up`} disabled={disabled || index === 0}
                onPress={() => move(index - 1)} />
              <StepButton icon="chevron-down" label={PLAN_COPY.moveDown} testID={`${testID}-down`} disabled={disabled || last}
                onPress={() => move(index + 1)} />
            </View>
          ) : null}
        </Reanimated.View>
      </Highlight>
    </Reanimated.View>
  );
}

/* ---------------- sheet pages ---------------- */

/** One page of a sheet that has two (the movement sheet's edit fields and its Demo and cues page). */
export function SheetStep({ stepKey, direction, children }: { stepKey: string; direction: FlowDirection; children?: ReactNode }) {
  // A step inside a scrolling sheet takes its height from its content; flex 1 would collapse it.
  return <FlowStep stepKey={stepKey} direction={direction} style={s.sheetStep}>{children}</FlowStep>;
}

/* ---------------- discard ---------------- */

export function DiscardSheet({ visible, planName, onKeep, onDiscard }: {
  visible: boolean; planName: string; onKeep: () => void; onDiscard: () => void;
}) {
  return (
    <Sheet visible={visible} title={PLAN_COPY.discardTitle} onClose={onKeep} closeTestID="a-plan-discard-close" testID="a-plan-discard-sheet"
      actions={(
        <>
          <PrimaryAction label={PLAN_COPY.keepEditing} captureId="a-plan-discard-keep" onPress={onKeep} />
          <View style={s.center}>
            <Pressable testID="a-plan-discard-confirm" accessibilityRole="button" onPress={onDiscard}
              style={({ pressed }) => [s.destructive, pressed && s.pressed]}>
              <Txt role="bodyStrong" tone="error">{PLAN_COPY.discard}</Txt>
            </Pressable>
          </View>
        </>
      )}>
      <Txt role="body">{PLAN_COPY.discardBody(planName)}</Txt>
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
  disabled: { opacity: v3.alpha.a50 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: t.space.s8 },
  stepButton: { width: L.frame.minimumTarget, height: L.frame.minimumTarget, alignItems: 'center', justifyContent: 'center', borderRadius: t.radius.small },
  tabular: { fontVariant: ['tabular-nums'], minWidth: t.space.s64, textAlign: 'center' },
  pressed: { backgroundColor: t.color.selection },
  row: {
    flexDirection: 'row', alignItems: 'center', minHeight: L.movementRow.minHeight,
    borderBottomWidth: t.stroke.divider, borderBottomColor: t.color.line,
  },
  rowLast: { borderBottomWidth: 0 },
  main: {
    flex: 1, minWidth: t.space.s0, flexDirection: 'row', alignItems: 'center', gap: L.movementRow.gap, minHeight: L.movementRow.minHeight,
    paddingVertical: L.movementRow.paddingY,
  },
  grip: { width: L.frame.minimumTarget, height: L.frame.minimumTarget, alignItems: 'center', justifyContent: 'center' },
  ord: { minWidth: t.type.sectionTitle.fontSize * L.movementRow.ordinalColumn, alignSelf: 'flex-start' },
  text: { flex: 1, minWidth: t.space.s0, gap: L.movementRow.detailGap },
  moveButtons: { flexDirection: 'row' },
  sheetStep: { flex: 0 },
  center: { alignItems: 'center' },
  destructive: { minHeight: L.plainAction.minHeight, justifyContent: 'center', paddingHorizontal: L.plainAction.paddingX, borderRadius: t.radius.small },
});
