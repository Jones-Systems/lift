// A snapping wheel for age, height and weight: one or two columns of rows that follow the finger, release onto a
// row (with momentum for a flick), tick a selection haptic per value, and can be typed into by tapping the
// selected value. Open Mat v3: flat paper band with a hairline edge marks the selection, rows fade by per-row
// opacity (no gradient mask), the selected value is the deep-green accent. Motion is rigid: rows translate, they
// never stretch. Under Reduce Motion a release jumps straight to its row.
//
// Built on react-native-gesture-handler and react-native-reanimated only. Sheet-agnostic: it is an ordinary View
// (wrapped in its own GestureHandlerRootView so gestures also work inside a Modal), so it can sit in a screen or
// be passed as the children of the shared Sheet.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo, Platform, Pressable, StyleSheet, TextInput, View, type AccessibilityActionEvent,
} from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation, interpolateColor, useAnimatedStyle, useSharedValue, withTiming, type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { Txt } from '../../../variants/a/primitives';
import { maxMultiplier, typeStyles, useEssentialOutline, useTextScale, type TypeRole } from '../../../variants/a/theme';
import { haptic, motionDuration, motionEasing, timingConfig } from '../motion';
import { useReduceMotion } from '../motionProvider';
import { L, t } from '../tokens';
import {
  countOf, dragOffset, indexAtOffset, indexOfValue, parseTyped, rowFade, settleDuration, settleIndex, valueAtIndex, wheelMotion,
} from './model';
import { decimalsOf, formatNumber } from './units';

export type EntrySize = 'standard' | 'large';

export type WheelColumn = {
  /** Stable id, used in test IDs when there are two columns. Defaults to the column position. */
  key?: string;
  /** What this column sets, spoken by assistive tech: "Age", "Feet". */
  label: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  /** Distance between rows. Defaults to 1. */
  step?: number;
  /** Short unit shown beside the selected value ("yr", "ft"). */
  unit?: string;
  /** Unit spoken with the value, or `[singular, plural]` ("year", "years"). Defaults to `unit`. */
  spokenUnit?: string | readonly [one: string, other: string];
  /** Row text. Defaults to the number with the decimals its step needs. */
  format?: (value: number) => string;
  testID?: string;
};

export type WheelPickerProps = {
  /** Names the group: "Age", "Height". Shown above the wheel and prefixed to each column's spoken name. */
  label: string;
  columns: readonly [WheelColumn] | readonly [WheelColumn, WheelColumn];
  /** Rows of at least 56 pt with larger value type. Defaults to Large when the system text scale is large. */
  size?: EntrySize;
  /**
   * A unit toggle for this wheel (for example cm / ft in). It sits beside the label at Standard size and
   * stacks beneath the wheel at Large size.
   */
  unitSelector?: ReactNode;
  testID?: string;
};

/* ---------------- metrics ---------------- */

const VISIBLE_ROWS: Record<EntrySize, number> = { standard: 5, large: 3 };
const VALUE_ROLE: Record<EntrySize, TypeRole> = { standard: 'value', large: 'stat' };
/** Pointer travel before a touch counts as a drag rather than a tap on the value. */
const DRAG_THRESHOLD = t.space.s8;

/** Row height: 44 pt standard, 64 pt large (always above the 56 pt minimum), growing with the value's line height. */
export function wheelRowHeight(size: EntrySize, scale = 1): number {
  const base = size === 'large' ? L.button.minHeight + t.space.s8 : L.frame.minimumTarget;
  const line = typeStyles[VALUE_ROLE[size]].lineHeight ?? base;
  return Math.max(base, Math.ceil(line * scale));
}

export function wheelVisibleRows(size: EntrySize): number {
  return VISIBLE_ROWS[size];
}

function spokenUnitFor(column: WheelColumn, value: number): string {
  const unit = column.spokenUnit ?? column.unit;
  if (!unit) return '';
  if (typeof unit === 'string') return unit;
  return value === 1 ? unit[0] : unit[1];
}

/** "34 years": the value with its unit, as announced. */
export function spokenValue(column: WheelColumn, value: number): string {
  const text = (column.format ?? ((v: number) => formatNumber(v, column.step ?? 1)))(value);
  const unit = spokenUnitFor(column, value);
  return unit ? `${text} ${unit}` : text;
}

/* ---------------- group ---------------- */

export function WheelPicker({ label, columns, size, unitSelector, testID }: WheelPickerProps) {
  const { large, scaleFor } = useTextScale();
  const resolved: EntrySize = size ?? (large ? 'large' : 'standard');
  const rowHeight = wheelRowHeight(resolved, scaleFor(VALUE_ROLE[resolved]));
  const stacked = resolved === 'large';
  const id = (index: number) => {
    const column = columns[index];
    if (column.testID) return column.testID;
    if (!testID) return undefined;
    return columns.length === 1 ? testID : `${testID}-${column.key ?? index}`;
  };
  return (
    <GestureHandlerRootView style={s.root}>
      <View testID={testID ? `${testID}-group` : undefined} style={s.group}>
        <View style={[s.header, stacked && s.headerStacked]}>
          <Txt role="meta" tone="secondary" accessibilityRole="header" style={s.headerLabel}>{label}</Txt>
          {!stacked ? unitSelector ?? null : null}
        </View>
        <View style={s.columns}>
          {columns.map((column, index) => (
            <WheelColumnView key={column.key ?? index} column={column} id={id(index)} size={resolved} rowHeight={rowHeight}
              name={columns.length > 1 ? `${label}, ${column.label}` : label} />
          ))}
        </View>
        {stacked && unitSelector ? <View style={s.selectorBeneath}>{unitSelector}</View> : null}
      </View>
    </GestureHandlerRootView>
  );
}

/* ---------------- column ---------------- */

type WebKeyEvent = { key: string; preventDefault?: () => void };

function WheelColumnView({ column, id, name, size, rowHeight }: {
  column: WheelColumn; id: string | undefined; name: string; size: EntrySize; rowHeight: number;
}) {
  const reduce = useReduceMotion();
  const outline = useEssentialOutline();
  const visibleRows = VISIBLE_ROWS[size];
  const role = VALUE_ROLE[size];
  const range = useMemo(
    () => ({ min: column.min, max: column.max, step: column.step }),
    [column.min, column.max, column.step],
  );
  const count = countOf(range);
  const valueIndex = indexOfValue(range, column.value);
  const decimals = decimalsOf(column.step ?? 1);
  const format = column.format ?? ((value: number) => formatNumber(value, column.step ?? 1));
  const reach = Math.floor(visibleRows / 2) + wheelMotion.overscanRows;
  const around = useCallback(
    (index: number): readonly [number, number] => [Math.max(0, index - reach), Math.min(count - 1, index + reach)],
    [count, reach],
  );

  const offset = useSharedValue(valueIndex * rowHeight);
  const [win, setWin] = useState<readonly [number, number]>(() => around(valueIndex));
  const [typing, setTyping] = useState(false);
  const [focused, setFocused] = useState(false);
  const typingRef = useRef(false);
  const draft = useRef('');
  const lastTick = useRef(valueIndex);
  const ended = useRef(true);
  const startOffset = useRef(0);
  /** The row the rows are travelling to (or resting on), and the row height that offset was computed with. */
  const target = useRef({ index: valueIndex, rowHeight });
  const latest = useRef(column);
  latest.current = column;

  /** Moves the rows to `index` (instantly under Reduce Motion or when no travel is needed). */
  const moveTo = useCallback((index: number, animate: boolean) => {
    const to = index * rowHeight;
    const travel = Math.abs(to - offset.value);
    target.current = { index, rowHeight };
    if (!animate || reduce || travel < 1) {
      cancelAnimation(offset);
      offset.value = to;
      setWin(around(index));
      return;
    }
    const from = indexAtOffset(offset.value, rowHeight, count);
    // Keep every row between the start and the target mounted while the offset travels over them.
    setWin([Math.max(0, Math.min(from, index) - reach), Math.min(count - 1, Math.max(from, index) + reach)]);
    const duration = settleDuration(travel / rowHeight, { min: motionDuration.quick, max: motionDuration.ceiling });
    // The completion callback is a worklet and runs on the UI thread, where a JS closure such as `around` cannot be
    // called. Work out the settled window here, on the JS thread, and only hand the plain result to scheduleOnRN.
    const settled = around(index);
    offset.value = withTiming(to, timingConfig(duration, false, motionEasing.out), (finished) => {
      if (finished) scheduleOnRN(setWin, settled);
    });
  }, [around, count, offset, reach, reduce, rowHeight]);

  /** Selects `index`: one selection haptic if the row changed, the new value to the parent, the rows to the row. */
  const commit = useCallback((index: number) => {
    const row = Math.min(count - 1, Math.max(0, Math.round(index)));
    if (row !== lastTick.current) {
      lastTick.current = row;
      haptic('selection');
    }
    moveTo(row, true);
    const next = valueAtIndex(range, row);
    if (next !== latest.current.value) latest.current.onChange(next);
  }, [count, moveTo, range]);
  const commitRef = useRef(commit);
  commitRef.current = commit;

  // The parent changed the value (a unit switch, a reset, a typed or adjusted commit echoing back): follow it.
  useEffect(() => {
    if (!ended.current) return;
    // Our own commit echoing back is already travelling to this row.
    if (target.current.index === valueIndex && target.current.rowHeight === rowHeight) return;
    lastTick.current = valueIndex;
    moveTo(valueIndex, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valueIndex, rowHeight, count]);

  const pan = useMemo(() => Gesture.Pan()
    .runOnJS(true)
    .withTestId(id ? `${id}-pan` : `wheel-pan-${column.label}`)
    .activeOffsetY([-DRAG_THRESHOLD, DRAG_THRESHOLD])
    .onBegin(() => {
      // A touch on a moving wheel catches it where it is.
      cancelAnimation(offset);
      ended.current = false;
      draft.current = '';
      lastTick.current = indexAtOffset(offset.value, rowHeight, count);
      startOffset.current = offset.value;
    })
    .onUpdate((event) => {
      const next = dragOffset(startOffset.current, event.translationY, rowHeight, count);
      offset.value = next;
      const row = indexAtOffset(next, rowHeight, count);
      if (row !== lastTick.current) {
        lastTick.current = row;
        haptic('selection');
        setWin(around(row));
      }
    })
    .onEnd((event) => {
      ended.current = true;
      // The release point comes from the final translation, not from whichever update ran last.
      const release = dragOffset(startOffset.current, event.translationY, rowHeight, count);
      commitRef.current(settleIndex({ offset: release, velocity: -event.velocityY, rowHeight, count }));
    })
    .onFinalize(() => {
      if (ended.current) return;
      // Cancelled, or a touch that never became a drag: settle on the nearest row.
      ended.current = true;
      commitRef.current(indexAtOffset(offset.value, rowHeight, count));
    }),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [id, rowHeight, count, around, offset, column.label]);

  /* ---- typing ---- */

  const startTyping = useCallback(() => {
    if (typingRef.current) return;
    typingRef.current = true;
    draft.current = '';
    setTyping(true);
  }, []);

  const finishTyping = useCallback((text: string) => {
    if (!typingRef.current) return;
    typingRef.current = false;
    setTyping(false);
    const result = parseTyped(text, range);
    if (result.kind !== 'value') return;
    commit(indexOfValue(range, result.value));
    if (result.clamped) {
      AccessibilityInfo.announceForAccessibility(
        `${spokenValue(latest.current, result.value)}, the ${result.clamped === 'max' ? 'highest' : 'lowest'} allowed`,
      );
    }
  }, [commit, range]);

  /* ---- assistive tech and keyboard ---- */

  const step = useCallback((rows: number) => commit(valueIndex + rows), [commit, valueIndex]);

  const onAccessibilityAction = useCallback((event: AccessibilityActionEvent) => {
    switch (event.nativeEvent.actionName) {
      case 'increment': step(1); break;
      case 'decrement': step(-1); break;
      case 'activate': startTyping(); break;
      default: break;
    }
  }, [startTyping, step]);

  const onKeyDown = useCallback((event: WebKeyEvent) => {
    // Rows run in value order from the top, so Down is the next value and Up the previous one.
    const rows: Record<string, number> = { ArrowDown: 1, ArrowUp: -1, PageDown: 10, PageUp: -10, Home: -count, End: count };
    if (event.key === 'Enter') { event.preventDefault?.(); startTyping(); return; }
    const delta = rows[event.key];
    if (delta === undefined || typingRef.current) return;
    event.preventDefault?.();
    step(delta);
  }, [count, startTyping, step]);
  const web = Platform.OS === 'web' ? ({ focusable: true, onKeyDown, onFocus: () => setFocused(true), onBlur: () => setFocused(false) } as object) : null;

  const viewport = visibleRows * rowHeight;
  const bandTop = (viewport - rowHeight) / 2;
  const selectedText = spokenValue(column, column.value);
  const rows: ReactNode[] = [];
  for (let index = win[0]; index <= win[1]; index += 1) {
    const value = valueAtIndex(range, index);
    rows.push(
      <WheelRow key={index} index={index} offset={offset} rowHeight={rowHeight} top={bandTop} role={role} text={format(value)}
        testID={id ? `${id}-row-${value}` : undefined} />,
    );
  }

  return (
    <View testID={id} accessible accessibilityRole="adjustable" accessibilityLabel={name}
      accessibilityValue={{ min: column.min, max: column.max, now: column.value, text: selectedText }}
      accessibilityHint="Swipe up or down to change the value. Double tap to type it."
      accessibilityActions={[
        { name: 'increment' }, { name: 'decrement' }, { name: 'activate', label: 'Type a value' },
      ]}
      onAccessibilityAction={onAccessibilityAction}
      style={[s.column, focused && s.columnFocused]} {...web}>
      <GestureDetector gesture={pan}>
        <View style={[s.viewport, { height: viewport }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <View pointerEvents="none" style={[s.band, outline, { top: bandTop, height: rowHeight }]} />
          {rows}
          <View style={[s.bandOverlay, { top: bandTop, height: rowHeight }]}>
            {typing ? (
              <TextInput testID={id ? `${id}-input` : undefined} autoFocus selectTextOnFocus maxLength={String(column.max).length + decimals + 1}
                keyboardType={decimals > 0 ? 'decimal-pad' : 'number-pad'} returnKeyType="done"
                defaultValue={formatNumber(column.value, column.step ?? 1)} placeholderTextColor={t.color.secondary}
                accessibilityLabel={`${name}, type a value`} selectionColor={t.color.action}
                onChangeText={(text) => { draft.current = text; }}
                onSubmitEditing={(event) => finishTyping(event.nativeEvent.text)}
                onBlur={() => finishTyping(draft.current)}
                style={[typeStyles[role], s.input]} />
            ) : (
              <Pressable testID={id ? `${id}-value` : undefined} accessibilityLabel="Type a value" accessibilityRole="button"
                onPress={startTyping} style={s.valueTap} />
            )}
            {column.unit && !typing ? <Txt role="meta" tone="secondary" style={s.unit}>{column.unit}</Txt> : null}
          </View>
        </View>
      </GestureDetector>
    </View>
  );
}

/* ---------------- row ---------------- */

function WheelRow({ index, offset, rowHeight, top, role, text, testID }: {
  index: number; offset: SharedValue<number>; rowHeight: number; top: number; role: TypeRole; text: string; testID?: string;
}) {
  // Distance from the band in rows (fractional while moving). Opacity and colour follow it per row; the row
  // translates rigidly with the offset.
  const frame = useAnimatedStyle(() => {
    const distance = index - offset.value / rowHeight;
    return {
      opacity: rowFade(distance),
      transform: [{ translateY: distance * rowHeight }],
    };
  });
  const tint = useAnimatedStyle(() => {
    const distance = Math.abs(index - offset.value / rowHeight);
    return { color: interpolateColor(distance, [0, 0.6], [t.color.action, t.color.ink]) };
  });
  return (
    <Animated.View testID={testID} pointerEvents="none" style={[s.row, { top, height: rowHeight }, frame]}>
      <Animated.Text maxFontSizeMultiplier={maxMultiplier(role)} numberOfLines={1} style={[typeStyles[role], tint]}>{text}</Animated.Text>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  root: { alignSelf: 'stretch' },
  group: { gap: t.space.s8 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: t.space.s12, flexWrap: 'wrap' },
  headerStacked: { justifyContent: 'flex-start' },
  headerLabel: { flexShrink: 1 },
  selectorBeneath: { alignSelf: 'stretch', marginTop: t.space.s4 },
  columns: { flexDirection: 'row', gap: t.space.s12 },
  column: {
    flex: 1, minWidth: 0, borderRadius: t.radius.field, borderCurve: 'continuous', borderWidth: t.stroke.control,
    borderColor: t.color.line, backgroundColor: t.color.surface, overflow: 'hidden',
  },
  columnFocused: { borderWidth: t.stroke.focus, borderColor: t.color.ink },
  viewport: { overflow: 'hidden' },
  band: {
    position: 'absolute', left: t.space.s8, right: t.space.s8, backgroundColor: t.color.selection,
    borderRadius: t.radius.small, borderCurve: 'continuous', borderWidth: t.stroke.divider, borderColor: t.color.line,
  },
  bandOverlay: { position: 'absolute', left: t.space.s0, right: t.space.s0, justifyContent: 'center' },
  valueTap: { position: 'absolute', top: t.space.s0, right: t.space.s0, bottom: t.space.s0, left: t.space.s0 },
  unit: { position: 'absolute', right: t.space.s16, pointerEvents: 'none' },
  input: { color: t.color.action, textAlign: 'center', paddingVertical: t.space.s0, paddingHorizontal: t.space.s16 },
  row: { position: 'absolute', left: t.space.s0, right: t.space.s0, alignItems: 'center', justifyContent: 'center' },
});
