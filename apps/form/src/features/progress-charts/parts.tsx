// What the three Progress chart designs share: the theme, small controls, scrubbing, and the words for each state.
// Layout and chart form belong to each design; nothing here draws a card.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View, type GestureResponderEvent, type LayoutChangeEvent, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Ellipse, Path } from 'react-native-svg';
import { figureCycleMs, figureMovementFor, PaperFigure, type FigureMovement } from '../shared/illustration';
import { Icon, semanticIcon, type IconName } from '../shared/icons';
import { motionDistance, motionDuration, motionEasing } from '../shared/motion';
import { useReduceMotion } from '../shared/motionProvider';
import { L, t } from '../shared/tokens';
import { selectionHaptic, Txt } from '../shared/ui';
import { TextScaleOverride, useTextScale } from '../../variants/a/theme';
import { AXIS_MAX_SCALE, chartOpacity, chartSize, LONG_FIGURE, openMatChart, ROOMY_SCALE, type ChartTheme } from './charttokens';
import {
  canGoBack, exerciseOf, filterHasNoWeight, filterLabel, mainLifts, mostDone, periodFor, plural, sessionsIn, totalsOf,
  type Area, type CountedSession, type Filter, type Period, type Range, type Totals, type TrainingLog, type Unit,
} from './model';

const ThemeContext = createContext<ChartTheme>(openMatChart);
export const ChartThemeProvider = ThemeContext.Provider;
export const useChartTheme = () => useContext(ThemeContext);

/** Which entries History opens on; null is all of them. */
export type HistoryFocus = { start: number; end: number; title: string } | null;
export type ProgressProps = {
  log: TrainingLog; unit: Unit; onUnit: (unit: Unit) => void;
  range: Range; onRange: (range: Range) => void;
  /** Shared by every chart on the page, and changed from the exercise list or a muscle group. */
  filter: Filter; onFilter: (filter: Filter) => void; onChoose: () => void; favorites: readonly string[];
  onHistory: (focus: HistoryFocus) => void; onWorkout: (id: string) => void; onStart: () => void; onWeighIn: () => void;
};

/** True once text is big enough that rows should stack. */
export const useRoomy = () => useTextScale().fontScale >= ROOMY_SCALE;

/* ---------------- the numbers on screen ---------------- */

/** One slice of the log for a design: everything on its screen reads from this, so nothing can disagree. */
export function useSlice(log: TrainingLog, range: Range, filter: Filter) {
  const [offset, setOffset] = useState(0);
  const period = useMemo(() => periodFor(log, range, offset), [log, range, offset]);
  const sessions = useMemo(() => sessionsIn(log, period.start, period.end, filter), [log, period, filter]);
  const totals = useMemo(() => totalsOf(sessions), [sessions]);
  return {
    period, sessions, totals, offset, setOffset,
    noWeight: useMemo(() => filterHasNoWeight(log, filter), [log, filter]),
    back: canGoBack(log, period), forward: range !== 'lifetime' && offset > 0,
  };
}

/** Body weight sets are named wherever a weight total could seem to have left them out. */
export const bodyNote = (totals: Totals) => (totals.bodySets ? `${plural(totals.bodySets, 'body weight set')} ${totals.bodySets === 1 ? 'counts' : 'count'} too, just not as weight.` : '');

/* ---------------- controls ---------------- */

const chosen = (on: boolean) => ({ accessibilityRole: 'radio' as const, accessibilityState: { checked: on } });

export function UnitSwitch({ unit, onUnit }: { unit: Unit; onUnit: (unit: Unit) => void }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Weight unit" style={s.units}>
      {(['lb', 'kg'] as const).map((value) => (
        <Pressable key={value} testID={`pc-unit-${value}`} {...chosen(value === unit)} accessibilityLabel={value === 'lb' ? 'Pounds' : 'Kilograms'}
          onPress={() => { selectionHaptic(); onUnit(value); }} style={s.unitTarget}>
          <View style={[s.unit, value === unit && s.unitOn]}><Txt role="caption" tone={value === unit ? 'ink' : 'secondary'}>{value}</Txt></View>
        </Pressable>
      ))}
    </View>
  );
}

/**
 * The page's name, the unit, and the way into History, with a small paper figure beside them. It does the exercise the
 * page is showing, a few times, and then stands still. Under Reduce Motion it holds the pose.
 */
export function TopRow({ unit, onUnit, onHistory, movement }: { unit: Unit; onUnit: (unit: Unit) => void; onHistory: () => void; movement?: FigureMovement | null }) {
  const roomy = useRoomy();
  return (
    <View style={[s.top, !!movement && !roomy && s.topTall]}>
      <View>
        <Txt role={movement ? 'pageTitle' : 'bodyStrong'} accessibilityRole="header">Progress</Txt>
        {movement ? <TopLinks unit={unit} onUnit={onUnit} onHistory={onHistory} /> : null}
      </View>
      {!movement ? <TopLinks unit={unit} onUnit={onUnit} onHistory={onHistory} /> : roomy ? null : <Mover movement={movement} size={chartSize.figure.header} />}
    </View>
  );
}
function TopLinks({ unit, onUnit, onHistory }: { unit: Unit; onUnit: (unit: Unit) => void; onHistory: () => void }) {
  return (
    <View style={s.topEnd}>
      <Pressable testID="pc-history" accessibilityRole="button" onPress={onHistory} style={({ pressed }) => [s.history, pressed && s.pressed]}>
        <Icon name={semanticIcon.history} size={L.icon.notice} color={t.color.action} />
        <Txt role="bodyStrong" tone="action">History</Txt>
      </Pressable>
      <UnitSwitch unit={unit} onUnit={onUnit} />
    </View>
  );
}

const MOVES = 3;
/** The paper figure, moving a few times when it arrives and whenever the exercise changes. */
export function Mover({ movement, size, style }: { movement: FigureMovement; size: number; style?: StyleProp<ViewStyle> }) {
  const [resting, setResting] = useState<FigureMovement | null>(null);
  useEffect(() => {
    setResting(null);
    const timer = setTimeout(() => setResting(movement), figureCycleMs(movement) * MOVES);
    return () => clearTimeout(timer);
  }, [movement]);
  return <PaperFigure key={movement} testID="pc-figure" movement={movement} size={size} state={resting === movement ? 'still' : 'demo'} decorative style={style} />;
}
/** What the figure does: the chosen exercise, or the first lift this person follows. */
export function movementFor(log: TrainingLog, filter: Filter, favorites: readonly string[]): FigureMovement {
  const exercise = filter.kind === 'exercise' ? exerciseOf(log, filter.id) : filter.kind === 'area' ? mostDone(log).find((done) => done.exercise.area === filter.area)?.exercise : mainLifts(log, favorites, 1)[0];
  return (exercise && (figureMovementFor(exercise.name) ?? AREA_MOVE[exercise.area])) || 'squat';
}
/** Moves done lying down or on all fours, which would slide off a slope. */
const LOW_MOVES: readonly FigureMovement[] = ['push', 'press', 'bridge', 'plank', 'deadbug', 'side'];
export const onASlope = (movement: FigureMovement): FigureMovement => (LOW_MOVES.includes(movement) ? 'overhead' : movement);
const AREA_MOVE: Record<Area, FigureMovement> = { legs: 'squat', chest: 'push', back: 'row', shoulders: 'overhead', arms: 'curl', core: 'deadbug' };

/** What the total is of, on the left, and the exercise it is for, top right. Tapping the exercise opens the list. */
export function TotalHead({ title, log, filter, onChoose }: { title: string; log: TrainingLog; filter: Filter; onChoose: () => void }) {
  const theme = useChartTheme();
  const area = filter.kind === 'area' ? filter.area : filter.kind === 'exercise' ? exerciseOf(log, filter.id).area : null;
  const name = filter.kind === 'all' ? 'All exercises' : filterLabel(log, filter);
  return (
    <View style={s.totalHead}>
      <Txt style={s.shrink}>{title}</Txt>
      <Pressable testID="pc-filter" accessibilityRole="button" accessibilityLabel={`Showing ${name}. Choose an exercise`} onPress={onChoose} style={({ pressed }) => [s.exercise, pressed && s.pressed]}>
        {area ? <View style={[s.chipDot, { backgroundColor: theme.area[area] }]} /> : null}
        <Txt role="bodyStrong" style={s.shrink}>{name}</Txt><Icon name="chevron-down" size={L.icon.inline} color={t.color.ink} />
      </Pressable>
    </View>
  );
}

/** The one thing a chosen point adds: its date, sitting on the chart, which opens the workout. */
export function PointTag({ x, top, width, label, onPress, hint }: { x: number; top: number; width: number; label: string; onPress?: () => void; hint?: string }) {
  const [own, onLayout] = useWidth(t.space.s64 * 2);
  const left = Math.max(t.space.s8, Math.min(x - own / 2, width - own - t.space.s8));
  const words = <TextScaleOverride fontScale={useAxisScale()}><Txt role="caption" tone="onAction" numberOfLines={1}>{label}</Txt></TextScaleOverride>;
  if (!onPress) return <View testID="pc-point" pointerEvents="none" onLayout={onLayout} style={[s.tag, { left, top }]}>{words}</View>;
  return (
    <Pressable testID="pc-point" accessibilityRole="button" accessibilityLabel={`${label}. ${hint ?? 'Open it'}`} hitSlop={t.space.s8} onLayout={onLayout} onPress={onPress} style={({ pressed }) => [s.tag, { left, top }, pressed && s.pressed]}>
      {words}<Icon name="chevron-right" size={L.icon.status} color={t.color.surface} />
    </Pressable>
  );
}
const useAxisScale = () => { const { fontScale } = useTextScale(); return fontScale === 1 ? null : Math.min(fontScale, AXIS_MAX_SCALE); };
/** One workout opens itself; several open History on just those days. */
export function openPoint(sessions: readonly CountedSession[], focus: NonNullable<HistoryFocus>, { onWorkout, onHistory }: Pick<ProgressProps, 'onWorkout' | 'onHistory'>) {
  if (sessions.length === 1) onWorkout(sessions[0].session.id); else onHistory(focus);
}

/** A line of text that leads somewhere. */
export function TextLink({ label, onPress, testID, icon = 'chevron-right', style }: { label: string; onPress: () => void; testID?: string; icon?: IconName; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.link, pressed && s.pressed, style]}>
      <Txt role="bodyStrong" tone="action" style={s.shrink}>{label}</Txt>
      <Icon name={icon} size={L.icon.inline} color={t.color.action} />
    </Pressable>
  );
}

/** Step back and forward through weeks, months or years. Lifetime has nowhere to step, so it shows its name alone. */
export function Pager({ title, back, forward, onBack, onForward, style }: {
  title: string; back: boolean; forward: boolean; onBack: () => void; onForward: () => void; style?: StyleProp<ViewStyle>;
}) {
  const arrow = (id: string, name: IconName, label: string, on: boolean, press: () => void) => (
    <Pressable testID={id} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !on }} disabled={!on}
      onPress={() => { selectionHaptic(); press(); }} style={({ pressed }) => [s.arrow, pressed && s.pressed]}>
      <View style={!on && s.dim}><Icon name={name} size={L.icon.notice} color={t.color.ink} /></View>
    </Pressable>
  );
  const steps = back || forward;
  return (
    <View style={[s.pager, !steps && s.pagerAlone, style]}>
      {steps ? arrow('pc-back', 'chevron-left', 'Earlier', back, onBack) : null}
      <Txt role="bodyStrong" testID="pc-period" style={s.pagerTitle} accessibilityLiveRegion="polite">{title}</Txt>
      {steps ? arrow('pc-forward', 'chevron-right', 'Later', forward, onForward) : null}
    </View>
  );
}

/** A soft chip. `dot` ties it to a colour in the chart, so the filters double as the key. */
export function Chip({ label, on, onPress, dot, testID, quiet }: { label: string; on: boolean; onPress: () => void; dot?: string; testID?: string; quiet?: boolean }) {
  return (
    <Pressable testID={testID} {...chosen(on)} onPress={() => { selectionHaptic(); onPress(); }}
      style={({ pressed }) => [s.chip, quiet && s.chipQuiet, on && s.chipOn, pressed && s.pressed]}>
      {dot ? <View style={[s.chipDot, { backgroundColor: dot }]} /> : null}
      <Txt role={quiet ? 'meta' : 'bodyStrong'} tone={on ? 'onAction' : 'ink'}>{label}</Txt>
    </Pressable>
  );
}

/* ---------------- text on charts ---------------- */

/** Axis text: it grows with the reader's text size, but only as far as the axis has room for. */
export function AxisText({ children, strong, style, color }: { children: string; strong?: boolean; style?: StyleProp<TextStyle>; color?: string }) {
  const { fontScale } = useTextScale();
  return (
    <TextScaleOverride fontScale={fontScale === 1 ? null : Math.min(fontScale, AXIS_MAX_SCALE)}>
      <Txt role="caption" tone={strong ? 'ink' : 'secondary'} numberOfLines={1} style={[s.axis, style, color ? { color } : null]}>{children}</Txt>
    </TextScaleOverride>
  );
}
/** The number a design leads with. */
export function BigFigure({ children }: { children: string }) {
  const { fontScale } = useTextScale();
  const long = children.split(' ')[0].length >= LONG_FIGURE.digits;
  return (
    <TextScaleOverride fontScale={fontScale === 1 ? null : long ? Math.min(fontScale, LONG_FIGURE.maxScale) : fontScale}>
      <Txt role="stat" testID="pc-total" style={s.figure}>{children}</Txt>
    </TextScaleOverride>
  );
}
/** Every nth label, so names never touch. The last one is always kept: it is where the reader is now. */
export const labelEvery = (count: number, width: number, need: number) => Math.max(1, Math.ceil((count * need) / Math.max(width, 1)));

export function Key({ items }: { items: readonly { label: string; color: string }[] }) {
  return (
    <View style={s.key}>
      {items.map(({ label, color }) => (
        <View key={label} style={s.keyItem}><View style={[s.chipDot, { backgroundColor: color }]} /><Txt role="meta" tone="secondary">{label}</Txt></View>
      ))}
    </View>
  );
}

/* ---------------- motion and touch ---------------- */

type Watch = { visible: (top: number, bottom: number) => boolean; onMove: (check: () => void) => () => void };
const SeenContext = createContext<Watch | null>(null);
/** The screen that scrolls these charts says when it moved, so each one comes to life as it arrives, not before. */
export function useSeenProvider(windowBottom: number) {
  const checks = useRef(new Set<() => void>());
  const value = useMemo<Watch>(() => ({
    visible: (top, bottom) => bottom > 0 && top < windowBottom,
    onMove: (check) => { checks.current.add(check); return () => { checks.current.delete(check); }; },
  }), [windowBottom]);
  const moved = useCallback(() => { checks.current.forEach((check) => check()); }, []);
  return { value, moved, Provider: SeenContext.Provider };
}
/** True from the first moment the view is on screen. Outside a scrolling screen it is simply true. */
export function useSeen(): [(node: View | null) => void, boolean] {
  const watch = useContext(SeenContext);
  const [seen, setSeen] = useState(!watch);
  const node = useRef<View | null>(null);
  useEffect(() => {
    if (seen || !watch) return undefined;
    const check = () => node.current?.measureInWindow((_x, y, _width, height) => { if (watch.visible(y, y + height)) setSeen(true); });
    const frame = requestAnimationFrame(check);
    const stop = watch.onMove(check);
    return () => { cancelAnimationFrame(frame); stop(); };
  }, [seen, watch]);
  return [useCallback((next: View | null) => { node.current = next; }, []), seen];
}

/**
 * One entrance, played once: `rise` grows from the base, `drop` lands from just above, `draw` uncovers left to right.
 * It only ever moves pixels: everything under it can be tapped from the first frame. Reduce Motion: a short fade in place.
 */
export function Arrive({ children, kind = 'rise', delay = 0, play = true, style, duration = motionDuration.page }: {
  children?: ReactNode; kind?: 'rise' | 'drop' | 'draw' | 'fade'; delay?: number; play?: boolean; style?: StyleProp<ViewStyle>; duration?: number;
}) {
  const reduce = useReduceMotion();
  const progress = useSharedValue(0);
  useEffect(() => {
    if (!play) return;
    progress.value = reduce ? withTiming(1, { duration: motionDuration.reduced }) : withDelay(delay, withTiming(1, { duration, easing: motionEasing.out }));
  }, [progress, delay, duration, play, reduce]);
  const motion = useAnimatedStyle(() => {
    if (reduce || kind === 'fade') return { opacity: progress.value };
    if (kind === 'draw') return { width: `${progress.value * 100}%` };
    if (kind === 'drop') return { opacity: Math.min(1, progress.value * 3), transform: [{ translateY: (progress.value - 1) * motionDistance.toast }] };
    return { transform: [{ scaleY: progress.value }] };
  });
  return <Reanimated.View style={[style, kind === 'rise' && s.fromBase, kind === 'draw' && !reduce && s.clipped, motion]}>{children}</Reanimated.View>;
}

export function useWidth(initial = 0): [number, (event: LayoutChangeEvent) => void] {
  const [width, setWidth] = useState(initial);
  return [width, (event) => { const next = Math.round(event.nativeEvent.layout.width); if (next !== width) setWidth(next); }];
}

/** Slide a finger along a chart to read it; up and down still scrolls the page. Arrow keys and screen readers step it. */
export function Scrubber({ xs, index, onIndex, label, value, testID, style, children }: {
  xs: readonly number[]; index: number; onIndex: (index: number) => void; label: string; value: string; testID: string; style?: StyleProp<ViewStyle>; children: ReactNode;
}) {
  const last = useRef(index);
  last.current = index;
  const go = (next: number) => {
    const clamped = Math.max(0, Math.min(xs.length - 1, next));
    if (!xs.length || clamped === last.current) return;
    last.current = clamped;
    selectionHaptic();
    onIndex(clamped);
  };
  const read = (event: GestureResponderEvent) => {
    const x = event.nativeEvent.locationX;
    let nearest = 0;
    xs.forEach((at, position) => { if (Math.abs(at - x) < Math.abs(xs[nearest] - x)) nearest = position; });
    go(nearest);
  };
  const web = Platform.OS === 'web' ? {
    tabIndex: 0 as const,
    onKeyDown: (event: { key: string; preventDefault: () => void }) => {
      const step = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
      if (step) { event.preventDefault(); go(last.current + step); }
    },
  } : null;
  return (
    <View testID={testID} accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ text: value }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(event) => go(last.current + (event.nativeEvent.actionName === 'increment' ? 1 : -1))}
      onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderGrant={read} onResponderMove={read}
      {...web} style={[style, scrubStyle]}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>{children}</View>
    </View>
  );
}
const scrubStyle = (Platform.OS === 'web' ? { touchAction: 'pan-y', cursor: 'pointer' } : null) as ViewStyle | null;

/* ---------------- states ---------------- */

/** A mat, waiting. */
function WaitingMat() {
  const theme = useChartTheme();
  const { width, height } = chartSize.empty;
  return (
    <Svg width={width} height={height} viewBox="0 0 220 128">
      <Circle cx={150} cy={52} r={34} fill={theme.sun} />
      <Path d="M12 96 C60 90 128 96 178 92 C196 90 204 82 208 72 C214 86 206 108 184 112 C130 118 60 112 22 114 C2 114 0 98 12 96 Z" fill={theme.mat} />
      <Ellipse cx={58} cy={87} rx={24} ry={9} fill={theme.area.legs} />
      <Ellipse cx={60} cy={73} rx={16} ry={7} fill={theme.area.chest} />
      <Ellipse cx={57} cy={62} rx={10} ry={5} fill={theme.area.shoulders} />
    </Svg>
  );
}

/** Before the first workout: what will be here, and the one thing to do. No empty axes, no zeros. */
export function NewAccount({ onStart, line }: { onStart: () => void; line: string }) {
  return (
    <View testID="pc-new" style={s.newAccount}>
      <WaitingMat />
      <Txt role="pageTitle" accessibilityRole="header">Start with one set.</Txt>
      <Txt>{line}</Txt>
      <Txt tone="secondary">A three minute snack counts too.</Txt>
      <Pressable testID="pc-start" accessibilityRole="button" onPress={onStart} style={({ pressed }) => [s.start, pressed && s.startPressed]}>
        <Txt role="button" tone="onAction">Start something small</Txt>
      </Pressable>
    </View>
  );
}

/** A period with nothing in it, said kindly and without a chart full of zeros. */
export function nothingHere(period: Period, filterName: string | null): { title: string; body: string } {
  const when = period.name.startsWith('this') || period.name.startsWith('last') || period.range === 'week' ? period.name : `in ${period.name}`;
  if (filterName) return { title: `No ${filterName.toLowerCase()} ${when}.`, body: 'Try another filter, or look at a longer stretch.' };
  return { title: `Nothing logged ${when}.`, body: 'Rest is part of it. Everything you did before is still here.' };
}

const s = StyleSheet.create({
  figure: { fontVariant: ['proportional-nums'] },
  top: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', minHeight: L.frame.navHeight, paddingHorizontal: L.frame.gutter },
  topTall: { alignItems: 'flex-end' },
  totalHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: t.space.s12 },
  exercise: { flexDirection: 'row', alignItems: 'center', gap: t.space.s8, minHeight: chartSize.target, maxWidth: '100%', paddingHorizontal: t.space.s16, borderRadius: t.radius.capsule, backgroundColor: t.color.surface, marginRight: -t.space.s4, marginLeft: 'auto' },
  tag: { position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: t.space.s4, minHeight: chartSize.tag.height, paddingHorizontal: t.space.s12, borderRadius: t.radius.capsule, backgroundColor: t.color.ink },
  topEnd: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space.s8 },
  history: { flexDirection: 'row', alignItems: 'center', gap: t.space.s4, minHeight: chartSize.target },
  units: { flexDirection: 'row' },
  unitTarget: { minHeight: chartSize.target, minWidth: chartSize.unit.width, justifyContent: 'center' },
  unit: { minHeight: chartSize.unit.height, paddingHorizontal: t.space.s8, borderRadius: chartSize.unit.radius, alignItems: 'center', justifyContent: 'center' },
  unitOn: { backgroundColor: t.color.selection },
  pressed: { opacity: chartOpacity.pressed },
  dim: { opacity: chartOpacity.disabled },
  shrink: { flexShrink: 1 },
  link: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: t.space.s4, minHeight: chartSize.target },
  pager: { flexDirection: 'row', alignItems: 'center' },
  /** Without arrows the title keeps the page margin the arrows would have filled. */
  pagerAlone: { paddingHorizontal: t.space.s12 },
  pagerTitle: { flexShrink: 1, textAlign: 'center' },
  arrow: { width: chartSize.target, height: chartSize.target, alignItems: 'center', justifyContent: 'center' },
  chip: { minHeight: chartSize.target, flexDirection: 'row', alignItems: 'center', gap: t.space.s8, paddingHorizontal: t.space.s16, borderRadius: t.radius.capsule, backgroundColor: t.color.surface },
  chipQuiet: { paddingHorizontal: t.space.s12, backgroundColor: t.color.transparent },
  chipOn: { backgroundColor: t.color.ink },
  chipDot: { width: chartSize.dot.medium, height: chartSize.dot.medium, borderRadius: chartSize.dot.medium },
  axis: { textAlign: 'center' },
  key: { flexDirection: 'row', flexWrap: 'wrap', columnGap: t.space.s16, rowGap: t.space.s4 },
  keyItem: { flexDirection: 'row', alignItems: 'center', gap: t.space.s8 },
  fromBase: { transformOrigin: 'bottom' },
  clipped: { overflow: 'hidden' },
  newAccount: { paddingHorizontal: L.frame.gutter, paddingTop: t.space.s32, gap: t.space.s16, alignItems: 'flex-start' },
  start: { minHeight: L.button.minHeight, justifyContent: 'center', paddingHorizontal: L.button.paddingX, borderRadius: t.radius.button, backgroundColor: t.color.action, marginTop: t.space.s8 },
  startPressed: { backgroundColor: t.color.actionPressed },
});
