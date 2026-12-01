// A snapping wheel for age, height and weight: one or two columns of rows that follow the finger, release onto a
// row (with momentum for a flick), tick a selection haptic per value, and can be typed into by tapping the
// selected value. Open Mat v3: flat paper band with a hairline edge marks the selection, rows fade by per-row
// opacity (no gradient mask), the selected value is the deep-green accent. Motion is rigid: rows translate, they
// never stretch. Under Reduce Motion a release jumps straight to its row.
//
// Built on react-native-gesture-handler and react-native-reanimated only. Sheet-agnostic: it is an ordinary View
// (wrapped in its own GestureHandlerRootView so gestures also work inside a Modal), so it can sit in a screen or
// be passed as the children of the shared Sheet.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo, Platform, Pressable, StyleSheet, TextInput, View, type AccessibilityActionEvent,
} from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation, Easing, interpolateColor, useAnimatedReaction, useAnimatedStyle, useSharedValue, withTiming, type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { Txt } from '../../../variants/a/primitives';
import { maxMultiplier, typeStyles, useEssentialOutline, useTextScale, type TypeRole } from '../../../variants/a/theme';
import { haptic, motionDuration, motionEasing, timingConfig } from '../motion';
import { useReduceMotion } from '../motionProvider';
import { L, t } from '../tokens';
import {
  countOf, dragOffset, formatEntryValue, glideDuration, indexAtOffset, indexOfValue, parseTyped, rowFade, settleDuration, settleIndex, valueAtIndex,
  wheelMotion,
} from './model';
import { InputDoneBar, useDoneBarId } from './InputDoneBar';
import { clamp, rangeDecimals } from './units';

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
  /** Row text. Defaults to the number at the range's precision. */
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
/** The curve of a glide: it leaves at the finger's speed and slows to rest on its row. Built once, on the JS thread. */
const GLIDE_EASING = Easing.out(Easing.cubic);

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
  const text = column.format ? column.format(value) : formatEntryValue(value, column);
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
type WheelEdit = Readonly<{ context: string }>;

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
  const decimals = rangeDecimals(range.min, range.max, range.step);
  const format = column.format ?? ((value: number) => formatEntryValue(value, range));
  const reach = Math.floor(visibleRows / 2) + wheelMotion.overscanRows;
  /** The rows to keep mounted for a band on `index`, plus the lead rows ahead of it when it is travelling (+1 later rows, -1 earlier). */
  const windowFor = useCallback(
    (index: number, direction = 0): readonly [number, number] => [
      Math.max(0, index - reach - (direction < 0 ? wheelMotion.leadRows : 0)),
      Math.min(count - 1, index + reach + (direction > 0 ? wheelMotion.leadRows : 0)),
    ],
    [count, reach],
  );
  const around = useCallback((index: number) => windowFor(index), [windowFor]);

  const offset = useSharedValue(valueIndex * rowHeight);
  const [win, setWin] = useState<readonly [number, number]>(() => around(valueIndex));
  /** Sets the mounted rows, keeping the current window (and so skipping a render) when nothing changed. */
  const showWindow = useCallback((next: readonly [number, number]) => {
    setWin((now) => (now[0] === next[0] && now[1] === next[1] ? now : next));
  }, []);
  /** Called from the UI thread (through scheduleOnRN) as the band crosses a row, so the mounted rows follow it. */
  const followBand = useCallback((row: number, direction: number) => showWindow(windowFor(row, direction)), [showWindow, windowFor]);
  const editContext = JSON.stringify([range.min, range.max, range.step ?? 1, column.unit, column.spokenUnit]);
  const [session, setSession] = useState<WheelEdit | null>(null);
  const edit = session?.context === editContext ? session : null;
  const typing = edit !== null;
  const activeEdit = useRef<WheelEdit | null>(null);
  const latestEditContext = useRef(editContext);
  latestEditContext.current = editContext;
  useLayoutEffect(() => {
    if (activeEdit.current && activeEdit.current.context !== editContext) {
      activeEdit.current = null;
      setSession(null);
    }
  }, [editContext]);
  const [focused, setFocused] = useState(false);
  const doneBarId = useDoneBarId();
  /** Bumped by every commit so the wheel looks again at what the parent answered, even when its value did not change. */
  const [answered, setAnswered] = useState(0);
  /** Null until the user edits the text. The initial text is just the displayed row. */
  const draft = useRef<string | null>(null);
  const lastTick = useRef(valueIndex);
  const ended = useRef(true);
  /** True when a touch began while the rows were still travelling, so letting go there is a choice of row. */
  const caught = useRef(false);
  const shownRow = useRef(valueIndex);
  shownRow.current = valueIndex;
  const startOffset = useRef(0);
  /** The row the rows are travelling to (or resting on), and the row height that offset was computed with. */
  const target = useRef({ index: valueIndex, rowHeight });
  const latest = useRef(column);
  latest.current = column;

  // The mounted rows follow the band wherever it goes, including while a glide or a timed move carries it.
  useAnimatedReaction(
    () => Math.round(offset.value / rowHeight),
    (row, previous) => {
      if (previous !== null && row !== previous) scheduleOnRN(followBand, row, row > previous ? 1 : -1);
    },
    [rowHeight, followBand],
  );

  /** Moves the rows to `index` (instantly under Reduce Motion or when no travel is needed). */
  const moveTo = useCallback((index: number, animate: boolean) => {
    const to = index * rowHeight;
    target.current = { index, rowHeight };
    if (!animate || reduce || Math.abs(to - offset.value) < 1) {
      cancelAnimation(offset);
      offset.value = to;
      showWindow(around(index));
      return;
    }
    let from = indexAtOffset(offset.value, rowHeight, count);
    // A long jump (Home, End, a typed number) animates only its last stretch: the rows in between would blur past
    // unseen, and mounting them all would cost more than the move is worth.
    if (Math.abs(index - from) > wheelMotion.leadRows) {
      from = index - Math.sign(index - from) * wheelMotion.leadRows;
      cancelAnimation(offset);
      offset.value = from * rowHeight;
    }
    // Keep every row between the start and the target mounted while the offset travels over them.
    showWindow([Math.max(0, Math.min(from, index) - reach), Math.min(count - 1, Math.max(from, index) + reach)]);
    const duration = settleDuration(Math.abs(to - offset.value) / rowHeight, { min: motionDuration.quick, max: motionDuration.ceiling });
    // The completion callback is a worklet and runs on the UI thread, where a JS closure such as `around` cannot be
    // called. Work out the settled window here, on the JS thread, and only hand the plain result to scheduleOnRN.
    const settled = around(index);
    offset.value = withTiming(to, timingConfig(duration, false, motionEasing.out), (finished) => {
      if (finished) scheduleOnRN(showWindow, settled);
    });
  }, [around, count, offset, reach, reduce, rowHeight, showWindow]);

  /**
   * Lets go of the wheel at `velocity` (points per second, capped, toward later rows when positive): one timed move
   * straight to `index`, the row `settleIndex` picked for this release. An ease-out cubic over `glideDuration` leaves
   * at the finger's own speed and ends on that row, so the motion finishes where `onChange` said it would and there
   * is no jump at the end. (Reanimated's `withDecay` stops short of the model's rest point by an amount that depends
   * on the refresh rate, which left a long snap to make up the rest.)
   */
  const glide = useCallback((index: number, velocity: number) => {
    const to = index * rowHeight;
    target.current = { index, rowHeight };
    showWindow(windowFor(indexAtOffset(offset.value, rowHeight, count), Math.sign(velocity)));
    // The config and the settled window are made here, on the JS thread; the callback below runs on the UI thread.
    const duration = glideDuration(to - offset.value, velocity, { min: motionDuration.quick, max: wheelMotion.maxGlideMs });
    const settled = around(index);
    offset.value = withTiming(to, timingConfig(duration, false, GLIDE_EASING), (finished) => {
      if (finished) scheduleOnRN(showWindow, settled);
    });
  }, [around, count, offset, rowHeight, showWindow, windowFor]);

  /**
   * Selects `index`: one selection haptic if the row changed, the new value to the parent, the rows to the row.
   * A gesture that ends on the row the value already shows reports nothing, so a touch never rewrites a value that
   * sits off the step grid (69.9 on a half-kilo wheel stays 69.9 until the person moves to another row).
   */
  const commit = useCallback((index: number, fromGesture = false, velocity = 0) => {
    const row = Math.min(count - 1, Math.max(0, Math.round(index)));
    if (row !== lastTick.current) {
      lastTick.current = row;
      haptic('selection');
    }
    const glides = fromGesture && !reduce && Math.abs(velocity) >= wheelMotion.minGlideVelocity
      && Math.abs(row * rowHeight - offset.value) >= rowHeight;
    if (glides) glide(row, velocity);
    else moveTo(row, true);
    const next = valueAtIndex(range, row);
    const unmoved = fromGesture && row === indexOfValue(range, latest.current.value);
    if (!unmoved && next !== latest.current.value) latest.current.onChange(next);
    // The parent may refuse or clamp the change. Look at its answer even when its value did not move.
    setAnswered((n) => n + 1);
  }, [count, glide, moveTo, offset, range, reduce, rowHeight]);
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
  }, [valueIndex, rowHeight, count, answered]);

  const pan = useMemo(() => Gesture.Pan()
    .runOnJS(true)
    .withTestId(id ? `${id}-pan` : `wheel-pan-${column.label}`)
    // While a number is being typed the wheel stays still, so a touch in the entry is the entry's alone.
    .enabled(!typing)
    .activeOffsetY([-DRAG_THRESHOLD, DRAG_THRESHOLD])
    .onBegin(() => {
      // A touch on a moving wheel catches it where it is.
      cancelAnimation(offset);
      ended.current = false;
      caught.current = Math.abs(offset.value - target.current.index * rowHeight) >= 1;
      lastTick.current = indexAtOffset(offset.value, rowHeight, count);
      startOffset.current = offset.value;
    })
    .onUpdate((event) => {
      const next = dragOffset(startOffset.current, event.translationY, rowHeight, count);
      offset.value = next;
      const row = indexAtOffset(next, rowHeight, count);
      if (row !== lastTick.current) {
        const direction = row > lastTick.current ? 1 : -1;
        lastTick.current = row;
        haptic('selection');
        showWindow(windowFor(row, direction));
      }
    })
    .onEnd((event, success) => {
      if (!success) return;
      ended.current = true;
      // The release point comes from the final translation, not from whichever update ran last.
      const release = dragOffset(startOffset.current, event.translationY, rowHeight, count);
      const velocity = clamp(-event.velocityY, -wheelMotion.maxFlingVelocity, wheelMotion.maxFlingVelocity);
      offset.value = release;
      commitRef.current(settleIndex({ offset: release, velocity, rowHeight, count }), true, velocity);
    })
    .onFinalize(() => {
      if (ended.current) return;
      ended.current = true;
      // Cancelled, or a touch that never became a drag. A plain tap on a wheel at rest changes nothing; one that
      // caught the rows in flight, or finds them away from the value's row, settles on the nearest row.
      const row = indexAtOffset(offset.value, rowHeight, count);
      if (caught.current || row !== shownRow.current) commitRef.current(row);
      else if (offset.value !== row * rowHeight) commitRef.current(row, true);
    }),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [id, rowHeight, count, showWindow, windowFor, offset, column.label, typing]);

  /* ---- typing ---- */

  const startTyping = useCallback(() => {
    if (activeEdit.current) return;
    const next = { context: latestEditContext.current };
    activeEdit.current = next;
    draft.current = null;
    setSession(next);
  }, []);

  const finishTyping = useCallback((session: WheelEdit, text: string | null) => {
    if (activeEdit.current !== session || latestEditContext.current !== session.context) return;
    activeEdit.current = null;
    setSession(null);
    const result = parseTyped(text ?? '', range);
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
    if (delta === undefined || activeEdit.current) return;
    event.preventDefault?.();
    step(delta);
  }, [count, startTyping, step]);
  const web = Platform.OS === 'web' ? ({ focusable: true, onKeyDown, onFocus: () => setFocused(true), onBlur: () => setFocused(false) } as object) : null;

  const viewport = visibleRows * rowHeight;
  const bandTop = (viewport - rowHeight) / 2;
  // The wheel can only show a row, so a value off the step grid or outside the range is drawn (and announced) as the
  // row nearest it. The parent's value is untouched until the person changes it.
  const shownValue = valueAtIndex(range, valueIndex);
  const selectedText = spokenValue(column, shownValue);
  const rows: ReactNode[] = [];
  for (let index = win[0]; index <= win[1]; index += 1) {
    const value = valueAtIndex(range, index);
    rows.push(
      <WheelRow key={index} index={index} offset={offset} rowHeight={rowHeight} top={bandTop} role={role} text={format(value)}
        hideText={typing && index === valueIndex} testID={id ? `${id}-row-${value}` : undefined} />,
    );
  }

  // The typing input is a sibling of the adjustable element, not inside it: the adjustable groups its children into one
  // screen-reader stop and its rows are hidden from assistive tech, so an input inside would be out of reach. While
  // a number is being typed the adjustable steps aside and the input is the one stop.
  return (
    <View style={[s.column, focused && s.columnFocused]}>
      <View testID={id} accessible accessibilityRole="adjustable" accessibilityLabel={name}
        accessibilityValue={{ min: column.min, max: column.max, now: shownValue, text: selectedText }}
        accessibilityHint="Swipe up or down to change the value. Double tap to type it."
        accessibilityActions={[
          { name: 'increment' }, { name: 'decrement' }, { name: 'activate', label: 'Type a value' },
        ]}
        accessibilityElementsHidden={typing} importantForAccessibility={typing ? 'no-hide-descendants' : 'auto'}
        onAccessibilityAction={onAccessibilityAction} {...web}>
        <GestureDetector gesture={pan}>
          <View style={[s.viewport, { height: viewport }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <View pointerEvents="none" style={[s.band, outline, { top: bandTop, height: rowHeight }]} />
            {rows}
            <View style={[s.bandOverlay, { top: bandTop, height: rowHeight }]}>
              {!typing ? (
                <Pressable testID={id ? `${id}-value` : undefined} accessibilityLabel="Type a value" accessibilityRole="button"
                  onPress={startTyping} style={s.valueTap} />
              ) : null}
              {column.unit && !typing ? <Txt role="meta" tone="secondary" style={s.unit}>{column.unit}</Txt> : null}
            </View>
          </View>
        </GestureDetector>
      </View>
      {edit ? (
        <View style={[s.bandOverlay, { top: bandTop, height: rowHeight }]}>
          <TextInput testID={id ? `${id}-input` : undefined} autoFocus selectTextOnFocus
            maxLength={Math.max(String(range.min).length, String(range.max).length) + decimals + 1}
            keyboardType={decimals > 0 ? 'decimal-pad' : 'number-pad'} returnKeyType="done" inputAccessoryViewID={doneBarId}
            defaultValue={formatEntryValue(shownValue, range)} placeholderTextColor={t.color.secondary}
            accessibilityLabel={`${name}, type a value`} selectionColor={t.color.action}
            onChangeText={(text) => { if (activeEdit.current === edit) draft.current = text; }}
            // Return in an entry nobody typed into must not re-read the displayed text: it is the nearest row, and
            // reading it back would rewrite a value that sits between rows (69.9 shown as 70.0 would become 70).
            onSubmitEditing={(event) => finishTyping(edit, draft.current === null ? null : event.nativeEvent.text)}
            onBlur={() => finishTyping(edit, draft.current)}
            style={[typeStyles[role], s.input]} />
        </View>
      ) : null}
      {edit ? <InputDoneBar nativeID={doneBarId} size={size} testID={id ? `${id}-done` : undefined} onDone={() => finishTyping(edit, draft.current)} /> : null}
    </View>
  );
}

/* ---------------- row ---------------- */

function WheelRow({ index, offset, rowHeight, top, role, text, hideText, testID }: {
  index: number; offset: SharedValue<number>; rowHeight: number; top: number; role: TypeRole; text: string; hideText: boolean;
  testID?: string;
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
      <Animated.Text maxFontSizeMultiplier={maxMultiplier(role)} numberOfLines={1} style={[typeStyles[role], tint, hideText && s.rowTextHidden]}>{text}</Animated.Text>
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
  /** The selected row while its value is being typed: the transparent input sits over it and would show it through. */
  rowTextHidden: { opacity: 0 },
});
