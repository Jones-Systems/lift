// The small set of pieces that every filming screen shares: big words that read from across a room, round and pill
// controls that sit on the picture, the line that says this is a sample, and a sheet that settles up from the edge.
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View, type LayoutChangeEvent, type StyleProp, type TextStyle, type ViewStyle,
} from 'react-native';
import Reanimated, { Easing, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '../../shared/icons';
import { haptic } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import Svg, { Circle } from 'react-native-svg';
import { GradientFill, OverFill, T, useFlowEnv, useGlyph, type TProps } from '../kit';
import { Thread, usePen } from './motion';
import { CHECKS, spoken, type Lines } from './scanModel';
import type { RoomLayout } from './scanLayout';
import type { ScanVoice } from './scanVoice';
import { scan } from './scan.tokens';

const C = scan.control;
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const };

/** Text in the picture: it starts far above body size, so it grows with the text setting up to its own cap. */
export function Words({ size, line, cap = scan.words.cap, style, ...rest }: TProps & { size: number; line: number; cap?: number; style?: StyleProp<TextStyle> }) {
  const { fontScale } = useFlowEnv();
  const factor = Math.min(Math.max(fontScale, 1), cap);
  return <T fixed {...rest} style={[{ fontSize: size * factor, lineHeight: line * factor }, style]} />;
}

/* ---------------- the one large message ---------------- */

const P = scan.caption;
/** Widths of lines already measured, per point of type size, so a message that comes back is right from its first frame. */
const measured = new Map<string, number>();
const guess = (line: string) => line.length * P.guess;

/**
 * One message, as large as its box allows. Every line is measured once at a known size, out of sight, and the message
 * is set at the size at which its widest line fits the width and all its lines fit the height. The words are real text.
 */
export function Caption({ lines, width, height, max = P.max, testID }: { lines: Lines; width: number; height: number; max?: number; testID?: string }) {
  const [, redraw] = useState(0);
  const onLine = (line: string) => (event: LayoutChangeEvent) => {
    const perPoint = event.nativeEvent.layout.width / P.probe;
    if (perPoint > 0 && Math.abs((measured.get(line) ?? 0) - perPoint) > 0.002) { measured.set(line, perPoint); redraw((n) => n + 1); }
  };
  const widest = Math.max(...lines.map((line) => measured.get(line) ?? guess(line)));
  const size = Math.floor(Math.min(max, (width - 2) / widest, height / (lines.length * P.line)) * 2) / 2;
  return (
    <View style={{ width }}>
      <View style={s.probe} {...hidden}>
        {lines.map((line) => (
          <T key={line} fixed role="sectionTitle" numberOfLines={1} onLayout={onLine(line)} style={s.probeLine}>{line}</T>
        ))}
      </View>
      <T fixed role="sectionTitle" accessibilityRole="header" accessibilityLiveRegion="assertive" accessibilityLabel={spoken(lines)} testID={testID}
        style={{ fontSize: size, lineHeight: size * P.line }}>{lines.join('\n')}</T>
    </View>
  );
}

/* ---------------- the three checks ---------------- */

/** A dashed ring that waits; once the check is true, a green disc with its tick drawn like a pen stroke. */
export function Tick({ done, size }: { done: boolean; size: number }) {
  const drawn = usePen({ playKey: done ? 1 : 0, play: done, durationMs: scan.motion.tickMs });
  const G_ = scan.marks;
  return (
    <View style={{ width: size, height: size }} {...hidden}>
      <Svg width={size} height={size} viewBox="0 0 32 32">
        {done ? <Circle cx={16} cy={16} r={16} fill={scan.color.action} />
          : <Circle cx={16} cy={16} r={14.6} fill="none" stroke={scan.color.quiet} strokeWidth={G_.ring} strokeDasharray="3.4 4.2" strokeLinecap="round" />}
        {done ? <Thread drawn={drawn} length={20.5} d="M9.4 16.6 L14.2 21.4 L22.8 11.4" stroke={scan.color.onAction} strokeWidth={G_.stroke} /> : null}
      </Svg>
    </View>
  );
}

/** What the camera looks for, as three marks in a row. Their names are shown while the person is still at the phone. */
export function CheckMarks({ passed, layout, names }: { passed: number; layout: RoomLayout; names: boolean }) {
  const G_ = scan.marks;
  const size = G_.size[layout.size];
  return (
    <View style={s.marks} accessible accessibilityLabel={`The phone looks for: head to feet, side-on, and the bar. ${passed} of ${CHECKS.length} in view.`} testID="scan-checks">
      {CHECKS.map((check, index) => (
        <View key={check.short} style={s.mark}>
          <Tick done={index < passed} size={size} />
          {names ? <Words size={G_.label[layout.size].size} line={G_.label[layout.size].line} role="bodyStrong">{check.short}</Words> : null}
        </View>
      ))}
    </View>
  );
}

/* ---------------- the count ---------------- */

const STEADY = Easing.linear;
const SOFT = Easing.bezier(0.3, 0.1, 0.2, 1);

/**
 * A number in ink on paper inside a thin ring, always in the same place. The digit changes where it is; only the ring
 * moves, to `share` of the way round. Three, two, one and the reps use the same one.
 */
export function Counter({ layout, value, share, spanMs, steady, label, testID, children }: {
  layout: RoomLayout; value: number; share: number; spanMs: number; steady?: boolean; label: string; testID: string; children?: ReactNode;
}) {
  const reduce = useReduceMotion();
  const { x, y, size } = layout.counter;
  const C_ = scan.counter;
  const r = (size - C_.ring) / 2;
  const length = 2 * Math.PI * r;
  const drawn = useSharedValue(reduce ? share : 0);
  useEffect(() => {
    drawn.value = reduce ? share : withTiming(share, { duration: spanMs, easing: steady ? STEADY : SOFT });
  }, [drawn, reduce, share, spanMs, steady]);
  return (
    <View style={[s.counter, { left: x, top: y, width: size }]}>
      <View style={{ width: size, height: size }}>
        <View style={s.counterPaper} />
        <View style={s.layer} {...hidden}>
          <Svg width={size} height={size} viewBox={`${-size / 2} ${-size / 2} ${size} ${size}`}>
            <Circle r={r} fill="none" stroke={scan.color.quiet} strokeWidth={C_.track} />
            <Thread drawn={drawn} length={length} d={`M0 ${-r} A${r} ${r} 0 1 1 -0.01 ${-r}`} stroke={scan.color.thread} strokeWidth={C_.ring} />
          </Svg>
        </View>
        <View style={s.counterNumber}>
          <T fixed role="stat" tone={value > 0 ? 'ink' : 'secondary'} accessibilityLabel={label} testID={testID} style={{ fontSize: size * C_.numeral, lineHeight: size * C_.numeralLine }}>{value}</T>
        </View>
      </View>
      {children}
    </View>
  );
}

/* ---------------- counting out loud ---------------- */

const soundIcon = (on: boolean): IconName => (on ? 'volume-2' : 'volume-x');

/** The switch, said in full: shown before filming starts and whenever it is paused. The whole row is the target. */
export function VoiceRow({ voice }: { voice: ScanVoice }) {
  const { on, setOn } = voice;
  return (
    <Pressable testID="scan-voice" accessibilityRole="switch" accessibilityState={{ checked: on }} accessibilityLabel="Count out loud"
      onPress={() => { haptic('selection'); setOn(!on); }} style={({ pressed }) => [s.voiceRow, pressed && s.quietPressed]}>
      <Icon name={soundIcon(on)} color={scan.color.ink} />
      <Words size={C.timer.size} line={C.timer.line} role="bodyStrong" style={s.fill}>Count out loud</Words>
      <Words size={C.timerTight.size} line={C.timerTight.line} role="meta" tone={on ? 'ink' : 'secondary'}>{on ? 'On' : 'Off'}</Words>
      <View style={[s.track, on && s.trackOn]}><View style={s.thumb} /></View>
    </Pressable>
  );
}

/** The same switch as one key beside the filming controls. */
export function VoiceKey({ voice, layout }: { voice: ScanVoice; layout: RoomLayout }) {
  const { on, setOn } = voice;
  const size = C.key[layout.size];
  return (
    <Pressable testID="scan-voice" accessibilityRole="switch" accessibilityState={{ checked: on }} accessibilityLabel="Count out loud"
      onPress={() => { haptic('selection'); setOn(!on); }} style={({ pressed }) => [s.voiceKey, { width: size }, pressed && s.quietPressed]}>
      <Icon name={soundIcon(on)} color={scan.color.ink} />
      <T fixed role="caption" style={s.voiceKeyText}>{on ? 'On' : 'Off'}</T>
    </Pressable>
  );
}

/** How much a control's label grows: enough to read, never so much that the picture is lost. */
export function useControlScale() {
  const { fontScale } = useFlowEnv();
  return Math.min(Math.max(fontScale, 1), scan.words.controlCap);
}

/** The step's name for assistive tech, spoken when a step opens. */
export function useStepName(name: string) {
  useEffect(() => { AccessibilityInfo.announceForAccessibility(name); }, [name]);
}

/** A large pill on the picture. `main` is the luminous action; `quiet` is paper; `bare` is words with a full target. */
export function Pill({ label, onPress, kind = 'main', icon, calm, cap, testID, style, accessibilityLabel }: {
  label: string; onPress: () => void; kind?: 'main' | 'quiet' | 'bare' | 'danger'; icon?: IconName; calm?: boolean; cap?: number; testID?: string;
  style?: StyleProp<ViewStyle>; accessibilityLabel?: string;
}) {
  const grown = useControlScale();
  const scale = Math.min(grown, cap ?? (kind === 'bare' ? scan.words.bareCap : grown));
  const glyph = useGlyph('standard');
  const ink = kind === 'main' || kind === 'danger' ? scan.color.onAction : calm ? scan.color.secondary : scan.color.ink;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label}
      onPress={() => { haptic(kind === 'main' ? 'light' : 'selection'); onPress(); }}
      style={({ pressed }) => [s.pill, s[kind], pressed && (kind === 'main' ? s.mainPressed : kind === 'danger' ? s.dangerPressed : s.quietPressed), style]}>
      {({ pressed }) => (
        <>
          {kind === 'main' ? <GradientFill stops={pressed ? scan.gradient.actionPressed : scan.gradient.action} radius={C.radius} /> : null}
          {icon ? <OverFill><Icon name={icon} size={glyph} color={ink} /></OverFill> : null}
          <T fixed role="button" style={[s.pillLabel, { color: ink, fontSize: scan.words.control.size * scale, lineHeight: scan.words.control.line * scale }]}>{label}</T>
        </>
      )}
    </Pressable>
  );
}

/** Round paper control with a 44 pt target. */
export function Round({ icon, label, onPress, testID }: { icon: IconName; label: string; onPress: () => void; testID?: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={() => { haptic('selection'); onPress(); }}
      style={({ pressed }) => [s.round, pressed && s.quietPressed]}>
      <Icon name={icon} color={scan.color.ink} />
    </Pressable>
  );
}

/** The top of every filming screen: the way out, then whatever the step puts beside it. */
export function TopRow({ onClose, children, closeLabel = 'Close filming' }: { onClose: () => void; children?: ReactNode; closeLabel?: string }) {
  const { gutter, compact } = useFlowEnv();
  return (
    <View style={[s.topRow, compact && s.topRowTight, { paddingHorizontal: gutter }]}>
      <Round icon="x" label={closeLabel} onPress={onClose} testID="scan-close" />
      {children}
    </View>
  );
}

/** Says plainly that the picture is a sample. It is always on screen with the picture. */
export function SampleNote({ text = 'Sample view', testID = 'scan-sample' }: { text?: string; testID?: string }) {
  const { compact } = useFlowEnv();
  return (
    <View style={[s.sample, compact && s.sampleTight]} testID={testID}>
      <T fixed role="caption" tone="ink" accessibilityLabel={`${text}. Drawn with the paper figure. No camera is on.`}>{text}</T>
    </View>
  );
}

/* ---------------- sheets ---------------- */

/** On the web, Escape does what tapping outside the sheet does. */
function useEscape(onClose: () => void) {
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (Platform.OS !== 'web') return undefined;
    const page = globalThis as unknown as { addEventListener?: (type: string, listener: (event: { key?: string }) => void) => void; removeEventListener?: (type: string, listener: (event: { key?: string }) => void) => void };
    const onKey = (event: { key?: string }) => { if (event.key === 'Escape') close.current(); };
    page.addEventListener?.('keydown', onKey);
    return () => page.removeEventListener?.('keydown', onKey);
  }, []);
}

/**
 * A paper sheet that comes up from the bottom edge and settles into place. The page behind it stays where it was.
 * What must always be in reach goes in the `footer`; `follow` scrolls the newest content into view when it changes.
 */
export function Sheet({ title, onClose, closeLabel, children, testID, footer, scrollKey, follow }: {
  title: string; onClose: () => void; closeLabel: string; children: ReactNode; testID: string; footer?: ReactNode; scrollKey?: string; follow?: number;
}) {
  useEscape(onClose);
  const scroller = useRef<ScrollView | null>(null);
  const followed = useRef(follow);
  const onGrown = useCallback(() => {
    if (follow === undefined || follow === followed.current) return;
    followed.current = follow;
    scroller.current?.scrollToEnd({ animated: true });
  }, [follow]);
  const insets = useSafeAreaInsets();
  const reduce = useReduceMotion();
  const drop = useSharedValue(reduce ? 0 : scan.motion.sheetFrom);
  useEffect(() => { drop.value = reduce ? 0 : withSpring(0, scan.motion.sheet); }, [drop, reduce]);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: drop.value }] }));
  return (
    <View testID={testID} style={s.scrim} onAccessibilityEscape={onClose}>
      <Pressable accessibilityRole="button" accessibilityLabel={closeLabel} onPress={onClose} style={s.scrimTouch} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.sheetHost}>
        <Reanimated.View accessibilityViewIsModal style={[s.sheet, { paddingBottom: scan.sheet.padBottom + insets.bottom + scan.motion.sheetFrom, marginBottom: -scan.motion.sheetFrom }, motion]}>
          <View style={s.handle} {...hidden} />
          <ScrollView key={scrollKey} ref={scroller} onContentSizeChange={onGrown} style={s.sheetScroll} contentContainerStyle={s.sheetBody} keyboardShouldPersistTaps="handled">
            <T role="sectionTitle" accessibilityRole="header" accessibilityLiveRegion="polite">{title}</T>
            {children}
          </ScrollView>
          {footer ? <View style={s.sheetFooter}>{footer}</View> : null}
        </Reanimated.View>
      </KeyboardAvoidingView>
    </View>
  );
}

/** One way on from a sheet: a soft leaf, big enough to tap without aiming. */
export function SheetChoice({ icon, label, onPress, testID }: { icon?: IconName; label: string; onPress: () => void; testID?: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={() => { haptic('selection'); onPress(); }}
      style={({ pressed }) => [s.choice, pressed && s.choicePressed]}>
      {icon ? <View style={s.choiceIcon}><Icon name={icon} color={scan.color.ink} /></View> : null}
      <T role="bodyStrong" style={s.fill}>{label}</T>
    </Pressable>
  );
}

/** Milliseconds since the clock was started, kept across pauses. It only ticks while `running`. */
export function useClock(running: boolean, start = 0): number {
  const [ms, setMs] = useState(start);
  useEffect(() => {
    if (!running) return undefined;
    let last: number | null = null;
    let frame = requestAnimationFrame(function tick(now: number) {
      const passed = last === null ? 0 : now - last;
      last = now;
      if (passed) setMs((value) => value + passed);
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [running]);
  return ms;
}

const s = StyleSheet.create({
  fill: { flex: 1, minWidth: 0 },
  layer: { ...StyleSheet.absoluteFill, pointerEvents: 'none' },
  probe: { position: 'absolute', left: 0, top: 0, width: P.probeWidth, opacity: 0, alignItems: 'flex-start', pointerEvents: 'none' },
  probeLine: { fontSize: P.probe, lineHeight: P.probe },
  marks: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: scan.marks.between, rowGap: scan.gap.hair },
  mark: { flexDirection: 'row', alignItems: 'center', gap: scan.marks.gap },
  counter: { position: 'absolute', gap: scan.gap.tight, pointerEvents: 'none' },
  counterPaper: { ...StyleSheet.absoluteFill, borderRadius: C.radius, backgroundColor: scan.color.paper },
  counterNumber: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  voiceRow: {
    minHeight: C.row, flexDirection: 'row', alignItems: 'center', gap: scan.gap.tight, paddingHorizontal: C.chipPadX, borderRadius: C.radius, backgroundColor: scan.color.glass,
  },
  track: { width: C.track.width, height: C.track.height, borderRadius: C.radius, padding: C.track.pad, alignItems: 'flex-start', backgroundColor: scan.color.control },
  trackOn: { alignItems: 'flex-end', backgroundColor: scan.color.action },
  thumb: { width: C.track.thumb, height: C.track.thumb, borderRadius: C.radius, backgroundColor: scan.color.cut },
  voiceKey: {
    minHeight: scan.room.controls.height, borderRadius: scan.sheet.rowRadius, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', backgroundColor: scan.color.glass,
    boxShadow: scan.shadow.chip,
  },
  voiceKeyText: { fontSize: C.keyText.size, lineHeight: C.keyText.line },
  pill: {
    minHeight: scan.room.controls.height, paddingHorizontal: C.padX, paddingVertical: C.padY, borderRadius: C.radius, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'center', gap: C.gap,
  },
  main: { backgroundColor: scan.color.action, boxShadow: scan.shadow.action },
  danger: { backgroundColor: scan.color.danger },
  dangerPressed: { opacity: C.pressed },
  mainPressed: { boxShadow: scan.shadow.actionPressed },
  quiet: { backgroundColor: scan.color.glass, boxShadow: scan.shadow.chip },
  bare: { minHeight: scan.room.controls.quietHeight, backgroundColor: scan.color.clear },
  quietPressed: { backgroundColor: scan.color.selectionPressed },
  pillLabel: { textAlign: 'center', flexShrink: 1 },
  round: {
    width: C.round, height: C.round, borderRadius: C.radius, alignItems: 'center', justifyContent: 'center', backgroundColor: scan.color.glass,
    boxShadow: scan.shadow.chip,
  },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: scan.gap.block, minHeight: scan.room.topRow },
  sampleTight: { paddingHorizontal: C.chipPadXTight },
  topRowTight: { gap: scan.gap.tight },
  sample: {
    minHeight: C.chipHeight, justifyContent: 'center', paddingHorizontal: C.chipPadX, borderRadius: C.radius, backgroundColor: scan.color.glass, boxShadow: scan.shadow.chip,
  },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: scan.color.scrim, justifyContent: 'flex-end', overflow: 'hidden' },
  scrimTouch: { ...StyleSheet.absoluteFill },
  sheetHost: { flex: 1, justifyContent: 'flex-end', pointerEvents: 'box-none' },
  sheet: {
    maxHeight: scan.sheet.maxHeight, paddingTop: scan.sheet.padTop, backgroundColor: scan.color.sheet,
    borderTopLeftRadius: scan.sheet.radius, borderTopRightRadius: scan.sheet.radius, borderCurve: 'continuous', boxShadow: scan.shadow.sheet,
  },
  handle: { width: scan.sheet.handle.width, height: scan.sheet.handle.height, borderRadius: C.radius, backgroundColor: scan.color.selectionPressed, alignSelf: 'center' },
  sheetScroll: { flexGrow: 0, flexShrink: 1 },
  sheetBody: { paddingHorizontal: scan.sheet.padX, paddingTop: scan.sheet.gap, paddingBottom: scan.sheet.tight, gap: scan.sheet.gap },
  sheetFooter: { paddingHorizontal: scan.sheet.padX, paddingTop: scan.sheet.tight },
  choice: {
    minHeight: scan.sheet.rowHeight, flexDirection: 'row', alignItems: 'center', gap: scan.sheet.rowGap, paddingHorizontal: scan.sheet.rowPadX,
    paddingVertical: scan.sheet.tight, borderRadius: scan.sheet.rowRadius, borderCurve: 'continuous', backgroundColor: scan.color.selection,
  },
  choicePressed: { backgroundColor: scan.color.selectionPressed },
  choiceIcon: {
    width: scan.sheet.icon, height: scan.sheet.icon, borderRadius: C.radius, alignItems: 'center', justifyContent: 'center', backgroundColor: scan.color.sheet,
  },
});
