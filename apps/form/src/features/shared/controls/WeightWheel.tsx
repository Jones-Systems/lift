// Precision weight entry: a field with quick ± buttons whose value opens a vertical detent wheel. Heavier values
// sit above the centre band (like a stack of plates), so dragging down or pressing ArrowUp adds weight. The wheel
// snaps to the unit's step, ticks a selection haptic per detent, offers ±jump buttons for 20 → 50 lb moves, and a
// typed fallback with validation. Nothing commits until "Set"; Cancel keeps the saved value.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Platform, Pressable, ScrollView, StyleSheet, TextInput, View,
  type AccessibilityActionEvent, type NativeScrollEvent, type NativeSyntheticEvent, type ViewStyle,
} from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Arrive, Swap } from '../arrive';
import { Icon } from '../icons';
import { haptic } from '../motion';
import { ControlSheet } from './ControlSheet';
import {
  canStep, formatNumber, formatWeight, parseWeight, snapWeight, spokenWeight, stepWeight, valueAtIndex, wheelIndex, wheelValues,
  WEIGHT_RULES, type WeightUnit,
} from './model';
import { ControlButton, CText, roleScale, useControls } from './skin';
import { controlLayout as L, controlType, hairline, selectionStroke, space } from './tokens';

/* ---------------- field ---------------- */

export type WeightFieldProps = {
  value: number;
  unit: WeightUnit;
  onChange: (value: number) => void;
  label?: string;
  /** Shown in the wheel sheet ("Goblet squat"). */
  exercise?: string;
  /** Last time's weight, shown as a reference in the wheel. */
  previous?: number;
  error?: string;
  disabled?: boolean;
  testID?: string;
};

export function WeightField({ value, unit, onChange, label = 'Weight', exercise, previous, error, disabled, testID = 'weight-field' }: WeightFieldProps) {
  const rule = WEIGHT_RULES[unit];
  const [open, setOpen] = useState(false);
  const step = (delta: number) => onChange(stepWeight(value, unit, delta));
  return (
    <>
      <FieldFrame
        label={`${label}, ${unit}`}
        error={error}
        testID={testID}
        value={
          <Pressable
            testID={`${testID}-value`}
            accessibilityRole="adjustable"
            accessibilityLabel={`${label}${exercise ? ` for ${exercise}` : ''}`}
            accessibilityValue={{ text: spokenWeight(value, unit) }}
            accessibilityHint="Opens the weight wheel. Swipe up or down to change by one step."
            accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }, { name: 'activate' }]}
            onAccessibilityAction={(event: AccessibilityActionEvent) => {
              if (event.nativeEvent.actionName === 'increment') step(rule.step);
              else if (event.nativeEvent.actionName === 'decrement') step(-rule.step);
              else setOpen(true);
            }}
            disabled={disabled}
            onPress={() => setOpen(true)}
            style={s.valueButton}
          >
            {({ pressed }) => <DialValue value={value} pressed={pressed} />}
          </Pressable>
        }
        quick={[
          { label: `−${formatNumber(rule.quick)}`, a11y: `Decrease by ${spokenWeight(rule.quick, unit)}`, delta: -rule.quick, enabled: !disabled && canStep(value, unit, -rule.quick) },
          { label: `+${formatNumber(rule.quick)}`, a11y: `Increase by ${spokenWeight(rule.quick, unit)}`, delta: rule.quick, enabled: !disabled && canStep(value, unit, rule.quick) },
        ]}
        onQuick={step}
      />
      <WeightWheelSheet visible={open} unit={unit} value={value} exercise={exercise} previous={previous}
        onClose={() => setOpen(false)} onCommit={(next) => { setOpen(false); onChange(next); }} testID={`${testID}-wheel`} />
    </>
  );
}

/** Heavier rolls up and lighter rolls down, the same way round as the wheel. */
function DialValue({ value, pressed }: { value: number; pressed: boolean }) {
  const { skin } = useControls();
  return (
    <View style={[s.dial, { borderRadius: skin.radius.small, backgroundColor: pressed ? skin.color.selection : skin.color.transparent }]}>
      <Swap value={value} order={value}>{(n) => <CText role="value" numberOfLines={1} style={s.valueText}>{formatNumber(n)}</CText>}</Swap>
      <View style={s.dialHint}>
        <Icon name="chevrons-up-down" size="status" color={skin.color.action} />
        <CText role="caption" tone="action">Dial</CText>
      </View>
    </View>
  );
}

export type RepsFieldProps = {
  value: number;
  onChange: (value: number) => void;
  label?: string;
  min?: number;
  max?: number;
  error?: string;
  testID?: string;
};

/** Companion count field with the same frame and ± rhythm as WeightField. */
export function RepsField({ value, onChange, label = 'Reps', min = 1, max = 99, error, testID = 'reps-field' }: RepsFieldProps) {
  const set = (next: number) => onChange(Math.min(max, Math.max(min, next)));
  return (
    <FieldFrame
      label={label}
      error={error}
      testID={testID}
      value={
        <View accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ min, max, now: value, text: `${value}` }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(event: AccessibilityActionEvent) => set(value + (event.nativeEvent.actionName === 'increment' ? 1 : -1))}
          style={s.valueButton}>
          <View style={s.dial}>
            <Swap value={value} order={value}>{(n) => <CText role="value" numberOfLines={1} style={s.valueText} testID={n === value ? `${testID}-value` : undefined}>{String(n)}</CText>}</Swap>
          </View>
        </View>
      }
      quick={[
        { label: '−1', a11y: `Fewer ${label.toLowerCase()}`, delta: -1, enabled: value > min },
        { label: '+1', a11y: `More ${label.toLowerCase()}`, delta: 1, enabled: value < max },
      ]}
      onQuick={(delta) => set(value + delta)}
    />
  );
}

type Quick = { label: string; a11y: string; delta: number; enabled: boolean };

function FieldFrame({ label, value, quick, onQuick, error, testID }: {
  label: string; value: React.ReactNode; quick: readonly Quick[]; onQuick: (delta: number) => void; error?: string; testID: string;
}) {
  const { skin, large } = useControls();
  return (
    <View testID={testID} style={large ? s.fieldWrapLarge : s.fieldWrap}>
      <View style={[s.field, {
        borderRadius: skin.radius.field,
        borderColor: error ? skin.color.error : skin.color.controlBorder,
        borderWidth: error ? selectionStroke : hairline,
        backgroundColor: skin.color.surface,
      }]}>
        <CText role="label" tone="secondary" numberOfLines={2}>{label}</CText>
        {value}
        <View style={s.quickRow}>
          {quick.map((q) => (
            <Pressable key={q.label} testID={`${testID}-${q.delta < 0 ? 'minus' : 'plus'}`} accessibilityRole="button"
              accessibilityLabel={q.a11y} accessibilityState={{ disabled: !q.enabled }} disabled={!q.enabled} onPress={() => onQuick(q.delta)}
              style={({ pressed }) => [s.quick, {
                borderRadius: skin.radius.small,
                backgroundColor: !q.enabled ? skin.color.sunken : pressed ? skin.color.selection : skin.color.canvas,
                borderColor: q.enabled ? skin.color.line : skin.color.transparent,
              }]}>
              <CText role="number" tone={q.enabled ? 'ink' : 'secondary'}>{q.label}</CText>
            </Pressable>
          ))}
        </View>
      </View>
      {error ? (
        <View style={s.error} accessibilityLiveRegion="polite">
          <Icon name="octagon-alert" size="inline" color={skin.color.error} />
          <CText role="meta" tone="error" style={s.errorText}>{error}</CText>
        </View>
      ) : null}
    </View>
  );
}

/* ---------------- wheel sheet ---------------- */

export type WeightWheelSheetProps = {
  visible: boolean;
  unit: WeightUnit;
  value: number;
  onCommit: (value: number) => void;
  onClose: () => void;
  exercise?: string;
  previous?: number;
  testID?: string;
  inline?: boolean;
};

export function WeightWheelSheet({ visible, unit, value, onCommit, onClose, exercise, previous, testID = 'weight-wheel', inline }: WeightWheelSheetProps) {
  const { large } = useControls();
  const [draft, setDraft] = useState(() => snapWeight(value, unit));
  const [typing, setTyping] = useState(false);
  const [typed, setTyped] = useState('');
  const [typedError, setTypedError] = useState<string | null>(null);
  useEffect(() => {
    if (!visible) return;
    setDraft(snapWeight(value, unit));
    setTyping(false);
    setTyped('');
    setTypedError(null);
  }, [visible, value, unit]);
  const rule = WEIGHT_RULES[unit];
  const delta = Number((draft - value).toFixed(2));
  const useTyped = () => {
    const parsed = parseWeight(typed, unit);
    if (!parsed.ok) { setTypedError(parsed.reason); return; }
    setTypedError(null);
    setDraft(parsed.value);
    setTyping(false);
  };
  return (
    <ControlSheet visible={visible} inline={inline} title="Set weight" subtitle={exercise} onClose={onClose} testID={testID}
      footer={(
        <View style={[s.footerRow, large && s.footerStack]}>
          <ControlButton kind="secondary" label="Cancel" fill={!large} onPress={onClose} testID={`${testID}-cancel`} />
          <ControlButton label={`Set ${formatWeight(draft, unit)}`} fill={!large} onPress={() => onCommit(draft)} testID={`${testID}-set`} />
        </View>
      )}>
      <View style={s.readout} accessibilityLiveRegion="polite">
        <CText role="stat" testID={`${testID}-readout`}>{formatNumber(draft)}<CText role="title" tone="secondary">{` ${unit}`}</CText></CText>
        <CText role="meta" tone={delta === 0 ? 'secondary' : 'action'}>
          {delta === 0 ? `Saved value ${formatWeight(value, unit)}` : `${delta > 0 ? '+' : '−'}${formatNumber(Math.abs(delta))} ${unit} from ${formatWeight(value, unit)}`}
          {previous !== undefined ? ` · last time ${formatWeight(previous, unit)}` : ''}
        </CText>
      </View>
      <DetentWheel unit={unit} value={draft} onChange={setDraft} testID={`${testID}-dial`} />
      <View style={s.jumps}>
        {rule.jumps.map((jump) => {
          const enabled = canStep(draft, unit, jump);
          return (
            <ControlButton key={jump} compact kind="secondary" fill disabled={!enabled}
              label={`${jump > 0 ? '+' : '−'}${formatNumber(Math.abs(jump))}`}
              accessibilityLabel={`${jump > 0 ? 'Add' : 'Remove'} ${spokenWeight(Math.abs(jump), unit)}`}
              onPress={() => setDraft(stepWeight(draft, unit, jump))} testID={`${testID}-jump-${jump}`} />
          );
        })}
      </View>
      {typing ? (
        <Arrive><TypedEntry unit={unit} text={typed} error={typedError} onChange={(text) => { setTyped(text); setTypedError(null); }}
          onSubmit={useTyped} onCancel={() => { setTyping(false); setTypedError(null); }} testID={`${testID}-typed`} /></Arrive>
      ) : (
        <ControlButton kind="quiet" compact icon="type" label="Type an exact weight" onPress={() => { setTyped(formatNumber(draft)); setTyping(true); }}
          testID={`${testID}-type`} />
      )}
    </ControlSheet>
  );
}

function TypedEntry({ unit, text, error, onChange, onSubmit, onCancel, testID }: {
  unit: WeightUnit; text: string; error: string | null; onChange: (text: string) => void; onSubmit: () => void; onCancel: () => void; testID: string;
}) {
  const { skin, textScale } = useControls();
  const scale = roleScale('value', textScale);
  return (
    <View style={s.typed}>
      <CText role="label" tone="secondary" nativeID={`${testID}-label`}>{`Exact weight, ${unit}`}</CText>
      <View style={s.typedRow}>
        <TextInput
          testID={testID}
          value={text}
          onChangeText={onChange}
          onSubmitEditing={onSubmit}
          keyboardType="decimal-pad"
          returnKeyType="done"
          autoFocus
          selectTextOnFocus
          accessibilityLabel={`Exact weight in ${unit === 'lb' ? 'pounds' : 'kilograms'}`}
          aria-labelledby={`${testID}-label`}
          allowFontScaling={textScale === null}
          style={[s.input, {
            fontFamily: skin.font.numeric,
            fontSize: controlType.value.fontSize * scale,
            lineHeight: controlType.value.lineHeight * scale,
            color: skin.color.ink,
            borderRadius: skin.radius.field,
            borderColor: error ? skin.color.error : skin.color.controlBorder,
            borderWidth: error ? selectionStroke : hairline,
            backgroundColor: skin.color.surface,
          }]}
        />
        <ControlButton compact label="Use" onPress={onSubmit} testID={`${testID}-use`} />
      </View>
      {error ? (
        <View style={s.error} accessibilityLiveRegion="polite">
          <Icon name="octagon-alert" size="inline" color={skin.color.error} />
          <CText role="meta" tone="error" style={s.errorText}>{error}</CText>
        </View>
      ) : null}
      <ControlButton kind="quiet" compact label="Back to the wheel" onPress={onCancel} />
    </View>
  );
}

/* ---------------- detent wheel ---------------- */

export function DetentWheel({ unit, value, onChange, testID = 'detent-wheel' }: { unit: WeightUnit; value: number; onChange: (value: number) => void; testID?: string }) {
  const { skin, large, textScale, reduceMotion } = useControls();
  const rule = WEIGHT_RULES[unit];
  const values = useMemo(() => wheelValues(unit).reverse(), [unit]);
  const last = values.length - 1;
  const item = Math.round(L.wheel.item * roleScale('wheelValue', textScale));
  const rows = large ? 3 : L.wheel.rows;
  const pad = (item * (rows - 1)) / 2;
  const scroll = useRef<ScrollView | null>(null);
  const settle = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dragging = useRef(false);
  const indexFor = useCallback((v: number) => last - wheelIndex(v, unit), [last, unit]);
  const [live, setLive] = useState(() => indexFor(value));
  const liveRef = useRef(live);

  // External changes (jumps, typed entry) move the wheel; scroll-driven changes do not echo back.
  useEffect(() => {
    const target = indexFor(value);
    if (target === liveRef.current) return;
    liveRef.current = target;
    setLive(target);
    scroll.current?.scrollTo({ y: target * item, animated: !reduceMotion });
  }, [value, indexFor, item, reduceMotion]);

  useEffect(() => () => { if (settle.current) clearTimeout(settle.current); }, []);

  const commitIndex = useCallback((index: number) => {
    const clamped = Math.min(last, Math.max(0, index));
    onChange(valueAtIndex(last - clamped, unit));
  }, [last, onChange, unit]);

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const index = Math.min(last, Math.max(0, Math.round(event.nativeEvent.contentOffset.y / item)));
    if (index !== liveRef.current) {
      liveRef.current = index;
      setLive(index);
      haptic('selection');
    }
    // Web has no momentum-end event: settle after scrolling pauses.
    if (Platform.OS === 'web') {
      if (settle.current) clearTimeout(settle.current);
      settle.current = setTimeout(() => commitIndex(liveRef.current), L.wheel.settleMs);
    }
  };

  const nudge = (deltaSteps: number) => {
    const next = stepWeight(value, unit, deltaSteps * rule.step);
    if (next !== value) onChange(next);
  };

  const onKeyDown = (event: { nativeEvent: { key: string }; preventDefault?: () => void }) => {
    const key = event.nativeEvent.key;
    const map: Record<string, number> = { ArrowUp: 1, ArrowDown: -1, PageUp: rule.quick / rule.step * 2, PageDown: -rule.quick / rule.step * 2 };
    if (key in map) { event.preventDefault?.(); nudge(map[key]); }
    else if (key === 'Home') { event.preventDefault?.(); onChange(rule.max); }
    else if (key === 'End') { event.preventDefault?.(); onChange(rule.min); }
  };

  const webSnap = Platform.OS === 'web' ? ({ scrollSnapType: 'y mandatory', overscrollBehavior: 'contain' } as ViewStyle) : null;
  const webSnapItem = Platform.OS === 'web' ? ({ scrollSnapAlign: 'center' } as ViewStyle) : null;
  const height = item * rows;
  const fade = Math.round(item * (rows - 1) / 2);

  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel="Weight wheel"
      accessibilityValue={{ text: spokenWeight(valueAtIndex(last - live, unit), unit) }}
      accessibilityHint="Swipe up to add weight, down to remove it."
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(event: AccessibilityActionEvent) => nudge(event.nativeEvent.actionName === 'increment' ? 1 : -1)}
      focusable
      {...(Platform.OS === 'web' ? { onKeyDown, tabIndex: 0 } : null)}
      style={[s.wheel, { height, borderRadius: skin.radius.field, backgroundColor: skin.color.surface, borderColor: skin.color.line }]}
    >
      <View pointerEvents="none" style={[s.band, {
        top: pad,
        height: item,
        borderRadius: skin.radius.small,
        backgroundColor: skin.color.selection,
        borderColor: skin.color.action,
      }]}>
        <CText role="label" tone="action" style={s.bandUnit}>{unit}</CText>
      </View>
      <ScrollView
        ref={scroll}
        style={[s.fill, webSnap]}
        contentContainerStyle={{ paddingVertical: pad }}
        showsVerticalScrollIndicator={false}
        snapToInterval={item}
        decelerationRate="fast"
        scrollEventThrottle={16}
        onScroll={onScroll}
        onScrollBeginDrag={() => { dragging.current = true; }}
        onScrollEndDrag={(event) => {
          dragging.current = false;
          const v = event.nativeEvent.velocity?.y ?? 0;
          if (Math.abs(v) < 0.05) commitIndex(Math.round(event.nativeEvent.contentOffset.y / item));
        }}
        onMomentumScrollEnd={(event) => commitIndex(Math.round(event.nativeEvent.contentOffset.y / item))}
        onLayout={() => scroll.current?.scrollTo({ y: live * item, animated: false })}
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
      >
        {values.map((v, index) => {
          const distance = Math.abs(index - live);
          const role = distance === 0 ? 'wheelValue' : distance === 1 ? 'wheelNear' : 'wheelFar';
          return (
            <Pressable key={v} onPress={() => onChange(v)} style={[s.row, { height: item }, webSnapItem]}>
              <CText role={role} tone={distance === 0 ? 'ink' : 'secondary'}>{formatNumber(v)}</CText>
            </Pressable>
          );
        })}
      </ScrollView>
      <EdgeFade color={skin.color.surface} height={fade} edge="top" />
      <EdgeFade color={skin.color.surface} height={fade} edge="bottom" />
    </View>
  );
}

function EdgeFade({ color, height, edge }: { color: string; height: number; edge: 'top' | 'bottom' }) {
  const id = `fade-${edge}`;
  return (
    <View pointerEvents="none" style={[s.fade, edge === 'top' ? s.fadeTop : s.fadeBottom, { height }]}>
      <Svg width="100%" height={height} preserveAspectRatio="none">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={color} stopOpacity={edge === 'top' ? L.wheel.edgeFade : 0} />
            <Stop offset="1" stopColor={color} stopOpacity={edge === 'top' ? 0 : L.wheel.edgeFade} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height={height} fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  // Side by side, paired fields share one height and their ± rows line up along the bottom edge.
  fieldWrap: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: L.field.valueMinWidth + L.field.paddingX * 2, gap: space.s8 },
  fieldWrapLarge: { alignSelf: 'stretch', gap: space.s8 },
  field: { flexGrow: 1, paddingHorizontal: L.field.paddingX, paddingVertical: L.field.paddingY, gap: space.s8 },
  valueButton: { alignSelf: 'stretch' },
  dial: { alignItems: 'center', paddingVertical: space.s4, gap: space.s2 },
  valueText: { textAlign: 'center' },
  dialHint: { flexDirection: 'row', alignItems: 'center', gap: space.s4 },
  quickRow: { flexDirection: 'row', gap: space.s8, marginTop: 'auto' },
  quick: { flex: 1, minHeight: L.field.quick, alignItems: 'center', justifyContent: 'center', borderWidth: hairline, paddingHorizontal: space.s4 },
  error: { flexDirection: 'row', alignItems: 'flex-start', gap: space.s8 },
  errorText: { flex: 1 },
  readout: { alignItems: 'center', gap: space.s4 },
  wheel: { alignSelf: 'center', width: '100%', maxWidth: L.wheel.maxWidth, overflow: 'hidden', borderWidth: hairline },
  band: { position: 'absolute', left: L.wheel.bandInset, right: L.wheel.bandInset, borderWidth: hairline, justifyContent: 'center', alignItems: 'flex-end', paddingRight: space.s16 },
  bandUnit: { textTransform: 'lowercase' },
  row: { alignItems: 'center', justifyContent: 'center' },
  fade: { position: 'absolute', left: 0, right: 0 },
  fadeTop: { top: 0 },
  fadeBottom: { bottom: 0 },
  jumps: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 },
  typed: { gap: space.s8 },
  typedRow: { flexDirection: 'row', alignItems: 'center', gap: space.s8 },
  input: { flex: 1, minHeight: L.field.quick + space.s16, paddingHorizontal: L.field.paddingX, textAlign: 'center' },
  footerRow: { flexDirection: 'row', gap: L.paired.gap },
  footerStack: { flexDirection: 'column-reverse' },
});
