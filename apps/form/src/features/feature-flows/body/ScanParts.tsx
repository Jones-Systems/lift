// The parts the filming screens share: the one body behind them all, words that read from across the room, the count, the
// checks and the camera's corner marks, a pen that draws a line, the top row, the voice switch and the sheet.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { AccessibilityInfo, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Reanimated, { cancelAnimation, Easing, interpolate, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, type PathProps } from 'react-native-svg';
import { Icon, type IconName } from '../../shared/icons';
import { haptic } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { useFlowEnv } from '../kit';
import { Figure } from './figure/Figure';
import type { FigureProps } from './figure/types';
import { cornerPath, stillView, type Box } from './scanLayout';
import { live3d } from './scanLive3d';
import { CHECKS, keepQuiet, spoken, type Lines } from './scanModel';
import type { ScanVoice } from './scanVoice';
import { scan } from './scan.tokens';
import { tone } from './tone.tokens';
import { Over, RoundButton, W } from './ui';

const C = tone.color, G = tone.space;
export const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const, 'aria-hidden': true };

/* ---------------- the body behind every filming screen ---------------- */

/** One body stays on the screen from the tips to the finish; each screen only says how it stands and how it is seen. */
export type Scene = Omit<FigureProps, 'style' | 'testID'>;
export type Stage = Readonly<{ show: (scene: Scene) => void; get: () => Scene | null; subscribe: (listener: () => void) => () => void }>;
export function makeStage(): Stage {
  let scene: Scene | null = null;
  const listeners = new Set<() => void>();
  return { show: (next) => { scene = next; keepQuiet(next.glideMs ?? 0); listeners.forEach((listener) => listener()); }, get: () => scene, subscribe: (listener) => { listeners.add(listener); return () => { listeners.delete(listener); }; } };
}
const StageContext = createContext<Stage | null>(null);
export const StageProvider = StageContext.Provider;
export const useStage = (): Stage => { const stage = useContext(StageContext); if (!stage) throw new Error('A filming screen needs its stage'); return stage; };
export function StageBody({ stage }: { stage: Stage }) {
  const scene = useSyncExternalStore(stage.subscribe, stage.get, stage.get);
  const seen = useMemo(() => (scene && !live3d() ? { ...scene, view: stillView(scene.view) } : scene), [scene]);
  // Clipped by a layer of its own: a saved picture is wider than the screen, and the screen must never scroll sideways to it.
  return <View style={s.clip}>{seen ? <Figure {...seen} testID="scan-figure" /> : null}</View>;
}

/** Every filming screen is one column that fills the phone. */
export function Page({ children, testID }: { children: ReactNode; testID: string }) {
  const { gutter } = useFlowEnv(), { top, bottom } = useSafeAreaInsets();
  return <View testID={testID} style={[s.page, { paddingTop: top + G.s4, paddingBottom: bottom + scan.foot, paddingHorizontal: gutter }]}>{children}</View>;
}
/** The room a screen leaves for the body, in points from the top left of the phone. Use it on a direct child of `Page`. */
export function useRoom(): [Box | null, (event: LayoutChangeEvent) => void] {
  const [box, setBox] = useState<Box | null>(null);
  const onLayout = useCallback(({ nativeEvent: { layout: at } }: LayoutChangeEvent) => {
    setBox((was) => (was && was.x === at.x && was.y === at.y && was.width === at.width && was.height === at.height ? was : { x: at.x, y: at.y, width: at.width, height: at.height }));
  }, []);
  return [box, onLayout];
}
export const useTall = () => (useFlowEnv().height >= scan.shortBelow ? 'tall' as const : 'short' as const);

/* ---------------- words and the count ---------------- */

/** Words for across the room: one or two lines, as large as the width allows. The room for two lines is always kept. */
export function Loud({ lines, testID, kept = true }: { lines: Lines; testID?: string; kept?: boolean }) {
  const { width, gutter } = useFlowEnv(), size = useTall(), L = scan.loud;
  const longest = Math.max(...lines.map((line) => line.length)), points = Math.max(L.least, Math.min(L.most[size], (width - gutter * 2) / (longest * L.perLetter)));
  return (
    <View style={kept ? { minHeight: L.most[size] * L.line * L.lines + G.s8 } : null}>
      <W kind="display" cap={1} accessibilityRole="header" accessibilityLiveRegion="assertive" accessibilityLabel={spoken(lines)} testID={testID} style={[s.loud, { fontSize: points, lineHeight: points * L.line }]}>{lines.join('\n')}</W>
    </View>
  );
}

/** One figure, as large as its place allows. When it changes it swells for a moment in brass: the answer to a finished rep. */
export function Count({ value, width, height, label, testID, children, brass }: { value: number; width: number; height: number; label: string; testID: string; children?: ReactNode; /** Counting in, not counting reps. */ brass?: boolean }) {
  const reduce = useReduceMotion(), T = scan.count, size = Math.max(T.least, Math.min(T.most, width / T.width, height * T.height)), answer = useSharedValue(0), was = useRef(value);
  useEffect(() => {
    if (was.current === value) return;
    was.current = value; cancelAnimation(answer);
    answer.value = 1; answer.value = withTiming(0, { duration: scan.motion.answerMs, easing: Easing.out(Easing.cubic) });
  }, [answer, value]);
  const swell = useAnimatedStyle(() => ({ transform: [{ scale: reduce ? 1 : 1 + T.swell * answer.value }] }));
  const glow = useAnimatedStyle(() => ({ opacity: answer.value }));
  const face = [s.count, { fontSize: size, lineHeight: size * T.line }];
  return (
    <View accessible accessibilityLiveRegion="polite" accessibilityLabel={label} testID={testID} style={s.countHost}>
      <Reanimated.View style={[s.countNumber, swell]}>
        <W kind="huge" cap={1} ink={brass ? 'brass' : 'cream'} style={face}>{value}</W>
        {brass ? null : <Reanimated.View style={[s.layer, glow]} {...hidden}><W kind="huge" cap={1} ink="brass" style={face}>{value}</W></Reanimated.View>}
      </Reanimated.View>
      {children}
    </View>
  );
}

/** One step for each rep. It fills when the rep is finished. */
export function Steps({ done, of, label }: { done: number; of: number; label: string }) {
  return <View style={s.steps} accessible accessibilityLabel={label} testID="scan-strip">{Array.from({ length: of }, (_, index) => <Step key={index} done={index < done} />)}</View>;
}
function Step({ done }: { done: boolean }) {
  const reduce = useReduceMotion(), full = useSharedValue(done ? 1 : 0);
  useEffect(() => { full.value = reduce ? (done ? 1 : 0) : withTiming(done ? 1 : 0, { duration: scan.motion.fillMs }); }, [done, full, reduce]);
  const fill = useAnimatedStyle(() => ({ width: `${full.value * 100}%` }));
  return <View style={s.step}><Reanimated.View style={[s.stepFull, fill]} /></View>;
}

/* ---------------- checks and marks ---------------- */

function Tick({ done }: { done: boolean }) {
  const reduce = useReduceMotion(), on = useSharedValue(done ? 1 : 0);
  useEffect(() => { on.value = reduce ? (done ? 1 : 0) : done ? withSpring(1, { damping: 14, stiffness: 190 }) : withTiming(0, { duration: tone.motion.quickMs }); }, [done, on, reduce]);
  const fill = useAnimatedStyle(() => ({ opacity: Math.min(1, on.value * 2), transform: [{ scale: 0.5 + 0.5 * on.value }] }));
  return (
    <View style={s.ring}>
      <Reanimated.View style={[s.layer, s.ringFull, fill]}><Icon name="check" size={G.s20} color={C.ink} /></Reanimated.View>
    </View>
  );
}

/** What the phone looks for, each with its name, ticked as it comes true. */
export function Checks({ passed }: { passed: number }) {
  return (
    <View style={s.checks} accessible accessibilityLiveRegion="polite" testID="scan-checks" accessibilityLabel={`The phone looks for: head to feet, side-on, and the bar. ${passed} of ${CHECKS.length} in view.`}>
      {CHECKS.map((check, index) => (
        <View key={check.short} style={s.check}><Tick done={index < passed} /><W kind="strong" cap={scan.check.cap} style={s.fill}>{check.short}</W></View>
      ))}
    </View>
  );
}

/** Four thin corners the body has to fit in. They close in and turn green when everything does. */
export function Marks({ box, clear, gone }: { box: Box; clear: boolean; gone?: boolean }) {
  const reduce = useReduceMotion(), on = useSharedValue(clear ? 1 : 0), away = useSharedValue(gone ? 1 : 0), from = scan.mark.landFrom;
  useEffect(() => { on.value = reduce ? (clear ? 1 : 0) : withTiming(clear ? 1 : 0, { duration: tone.motion.moveMs }); }, [clear, on, reduce]);
  useEffect(() => { away.value = reduce ? (gone ? 1 : 0) : withTiming(gone ? 1 : 0, { duration: tone.motion.moveMs }); }, [away, gone, reduce]);
  const whole = useAnimatedStyle(() => ({ opacity: 1 - away.value, transform: [{ scale: from + (1 - from) * on.value }] })), green = useAnimatedStyle(() => ({ opacity: on.value }));
  const { corner, line } = scan.mark, grow = corner / 2, d = cornerPath({ x: grow, y: grow, width: box.width, height: box.height });
  const layer = (color: string) => <Svg width="100%" height="100%"><Path d={d} fill="none" stroke={color} strokeWidth={line} strokeLinecap="round" /></Svg>;
  return (
    <View style={s.clip} {...hidden}><Reanimated.View testID="scan-marks" style={[s.free, { left: box.x - grow, top: box.y - grow, width: box.width + corner, height: box.height + corner }, whole]}>
      {layer(C.cream)}<Reanimated.View style={[s.layer, green]}>{layer(C.sage)}</Reanimated.View>
    </Reanimated.View></View>
  );
}

/* ---------------- lines ---------------- */

/** 0 to 1, once, when a line is first shown (or again when `replay` changes). Reduce Motion shows the finished line. */
export function useDrawn({ ms = scan.motion.drawMs, wait = 0, on = true }: { ms?: number; wait?: number; on?: boolean }): SharedValue<number> {
  const reduce = useReduceMotion(), drawn = useSharedValue(reduce && on ? 1 : 0);
  useEffect(() => {
    cancelAnimation(drawn);
    drawn.value = reduce ? (on ? 1 : 0) : on ? withDelay(wait, withTiming(1, { duration: ms, easing: Easing.bezier(0.4, 0.1, 0.25, 1) })) : withTiming(0, { duration: ms / 3 });
    return () => cancelAnimation(drawn);
  }, [drawn, ms, on, reduce, wait]);
  return drawn;
}
const AnimatedPath = Reanimated.createAnimatedComponent(Path);
/** A line drawn from its first point to its last. */
export function Drawn({ drawn, length, ...rest }: PathProps & { drawn: SharedValue<number>; length: number }) {
  const span = length + 4, animatedProps = useAnimatedProps(() => ({ strokeDashoffset: span * (1 - drawn.value) }));
  return <AnimatedPath fill="none" strokeLinecap="round" strokeLinejoin="round" stroke={C.brass} strokeWidth={scan.line.main} {...rest} strokeDasharray={[span, span]} animatedProps={animatedProps} />;
}
/** Something that arrives with a line, once the pen has come this far. It can be read before that too. */
export function Arrives({ drawn, at, from = 0, children, style }: { drawn: SharedValue<number>; at: number; from?: number; children: ReactNode; style?: object }) {
  const shown = useAnimatedStyle(() => ({ opacity: interpolate(drawn.value, [at - scan.curve.before, at], [from, 1], 'clamp') }));
  return <Reanimated.View style={[style, shown]}>{children}</Reanimated.View>;
}

/* ---------------- controls ---------------- */

export function TopRow({ onClose, closeLabel = 'Close filming', children, sample = true }: { onClose: () => void; closeLabel?: string; children?: ReactNode; sample?: boolean }) {
  return (
    <View style={s.topRow}>
      <RoundButton icon="x" label={closeLabel} onPress={onClose} testID="scan-close" />
      <View style={s.fill}>{children}</View>
      {sample ? <W kind="label" ink="soft" cap={1.3} testID="scan-sample" accessibilityLabel="Sample view. No camera is on.">Sample view</W> : null}
    </View>
  );
}

const soundIcon = (on: boolean): IconName => (on ? 'volume-2' : 'volume-x');
/** The switch, said in full. The whole row is the target. It is only here where something can be said out loud. */
export function VoiceRow({ voice, on: ground = 'ground' }: { voice: ScanVoice; on?: 'ground' | 'sheet' }) {
  const { on, setOn } = voice, sheet = ground === 'sheet', reduce = useReduceMotion(), at = useSharedValue(on ? 1 : 0);
  useEffect(() => { at.value = reduce ? (on ? 1 : 0) : withTiming(on ? 1 : 0, { duration: tone.motion.quickMs }); }, [at, on, reduce]);
  const { width, thumb, pad, edge } = scan.track, travel = width - thumb - (pad - edge) * 2 - edge * 2;
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: travel * at.value }] }));
  return !voice.can ? null : (
    <Pressable testID="scan-voice" accessibilityRole="switch" accessibilityState={{ checked: on }} accessibilityLabel="Count out loud" onPress={() => { haptic('selection'); setOn(!on); }} style={({ pressed }) => [s.voiceRow, pressed && s.pressed]}>
      <Icon name={soundIcon(on)} color={sheet ? C.ink : C.cream} />
      <W kind="strong" cap={1.6} ink={sheet ? 'ink' : 'cream'} style={s.fill}>Count out loud</W>
      <W kind="small" cap={1.6} ink={sheet ? 'inkSoft' : 'soft'}>{on ? 'On' : 'Off'}</W>
      <View style={[s.track, sheet && s.trackSheet, on && (sheet ? s.trackOnSheet : s.trackOn)]}><Reanimated.View style={[s.thumb, sheet && !on && s.thumbSheet, on && !sheet && s.thumbOn, slide]} /></View>
    </Pressable>
  );
}
/** The same switch beside the filming controls. */
export function VoiceKey({ voice }: { voice: ScanVoice }) {
  return !voice.can ? null : <RoundButton icon={soundIcon(voice.on)} label={`Count out loud, ${voice.on ? 'on' : 'off'}`} hint="Turns the spoken count on or off" onPress={() => voice.setOn(!voice.on)} testID="scan-voice" />;
}

/** The step's name for assistive tech, spoken when a step opens. */
export function useStepName(name: string) { useEffect(() => { AccessibilityInfo.announceForAccessibility(name); }, [name]); }

/* ---------------- the sheet ---------------- */

/** On the web, Escape does what tapping outside the sheet does. */
function useEscape(onClose: () => void) {
  const close = useRef(onClose); close.current = onClose;
  useEffect(() => {
    if (Platform.OS !== 'web') return undefined;
    type Listen = (type: string, listener: (event: { key?: string }) => void) => void;
    const page = globalThis as unknown as { addEventListener?: Listen; removeEventListener?: Listen }, onKey = (event: { key?: string }) => { if (event.key === 'Escape') close.current(); };
    page.addEventListener?.('keydown', onKey);
    return () => page.removeEventListener?.('keydown', onKey);
  }, []);
}

/** What the sheet says scrolls; what must stay in reach goes in `footer`. `follow` is how far down the newest question is: it stays at the top while its answer comes in under it. */
export function ScanSheet({ title, onClose, closeLabel, children, testID, footer, follow }: { title: string; onClose: () => void; closeLabel: string; children: ReactNode; testID: string; footer?: ReactNode; follow?: number }) {
  useEscape(onClose);
  const { height, large } = useFlowEnv(), scroller = useRef<ScrollView | null>(null);
  const toNewest = useCallback(() => { if (follow !== undefined) scroller.current?.scrollTo({ y: follow, animated: true }); }, [follow]);
  useEffect(toNewest, [toNewest]);
  return (
    <Over title={title} onClose={onClose} closeLabel={closeLabel} testID={testID}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[s.sheet, { maxHeight: height * (large ? scan.sheet.mostLarge : scan.sheet.most) - G.s48 }]}>
        <ScrollView ref={scroller} onContentSizeChange={toNewest} style={s.sheetScroll} contentContainerStyle={s.sheetBody} keyboardShouldPersistTaps="handled">
          <W kind="title" ink="ink" accessibilityRole="header" accessibilityLiveRegion="polite">{title}</W>
          {children}
        </ScrollView>
        {footer ? <View style={s.sheetFooter}>{footer}</View> : null}
      </KeyboardAvoidingView>
    </Over>
  );
}

/** One way on from a sheet. */
export function SheetChoice({ icon, label, onPress, testID }: { icon?: IconName; label: string; onPress: () => void; testID?: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={() => { haptic('selection'); onPress(); }} style={({ pressed }) => [s.choice, pressed && s.pressed]}>
      {icon ? <Icon name={icon} size={scan.sheet.icon} color={C.pine} /> : null}
      <W kind="strong" ink="ink" cap={scan.sheet.choiceCap} style={s.fill}>{label}</W><Icon name="chevron-right" size={G.s20} color={C.inkSoft} />
    </Pressable>
  );
}

export const useMemoStage = () => useMemo(makeStage, []);

const s = StyleSheet.create({
  page: { flex: 1 }, fill: { flex: 1, minWidth: 0 }, layer: { ...StyleSheet.absoluteFill, pointerEvents: 'none' }, free: { position: 'absolute', pointerEvents: 'none' }, pressed: { opacity: tone.opacityPressed },
  clip: { ...StyleSheet.absoluteFill, overflow: 'hidden', pointerEvents: 'none' },
  loud: { letterSpacing: scan.loud.track },
  countHost: { alignItems: 'flex-start' }, countNumber: { transformOrigin: 'left center' }, count: { letterSpacing: scan.count.track, fontFamily: tone.font.heading },
  checks: { gap: G.s16 }, check: { flexDirection: 'row', alignItems: 'center', gap: scan.check.gap, minHeight: scan.check.size },
  ring: { width: scan.check.size, height: scan.check.size, borderRadius: tone.radius.pill, borderWidth: scan.check.line, borderColor: C.line },
  ringFull: { margin: -scan.check.line, borderRadius: tone.radius.pill, backgroundColor: C.sage, alignItems: 'center', justifyContent: 'center' },
  steps: { flexDirection: 'row', gap: scan.steps.gap }, step: { flex: 1, height: scan.steps.height, borderRadius: tone.radius.pill, backgroundColor: C.faint, overflow: 'hidden' }, stepFull: { height: '100%', borderRadius: tone.radius.pill, backgroundColor: C.brass },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: G.s12, minHeight: scan.topRow },
  voiceRow: { flexDirection: 'row', alignItems: 'center', gap: G.s12, minHeight: tone.target },
  track: { width: scan.track.width, height: scan.track.height, borderRadius: tone.radius.pill, borderWidth: scan.track.edge, borderColor: C.line, padding: scan.track.pad - scan.track.edge },
  trackSheet: { borderColor: C.inkSoft }, trackOn: { backgroundColor: C.sage, borderColor: C.sage }, trackOnSheet: { backgroundColor: C.pine, borderColor: C.pine },
  thumb: { width: scan.track.thumb, height: scan.track.thumb, borderRadius: tone.radius.pill, backgroundColor: C.cream }, thumbSheet: { backgroundColor: C.inkSoft }, thumbOn: { backgroundColor: C.ink },
  sheet: { flexShrink: 1 }, sheetScroll: { flexGrow: 0, flexShrink: 1 }, sheetBody: { gap: G.s14, paddingBottom: G.s16 }, sheetFooter: { gap: G.s8 },
  choice: { flexDirection: 'row', alignItems: 'center', gap: G.s14, minHeight: scan.sheet.row, paddingHorizontal: G.s16, paddingVertical: G.s10, borderRadius: tone.radius.soft, borderCurve: 'continuous', backgroundColor: C.sheetLow },
});
