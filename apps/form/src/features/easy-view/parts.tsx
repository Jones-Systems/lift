// The pieces all three approaches share. Anything with a meaning is said twice: a shape and a word, never colour alone.
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import Reanimated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { fadeTiming, motionDistance, motionScale, springConfig, staggerDelay } from '../shared/motion';
import { useReduceMotion } from '../shared/motionProvider';
import { ez, ezSize, type EzColor } from './easytokens';
import { EzIcon, type IconName } from './EzIcon';
import type { Flow } from './flow';
import { MEASURE_TEXT, commas, loadText, plural, type LogMove, type Measure, type Week } from './log';
import { Say, useEasyScale } from './Say';

/* ---------------- room and motion ---------------- */

export function useBox(): [{ width: number; height: number }, (event: LayoutChangeEvent) => void] {
  const [box, setBox] = useState({ width: 0, height: 0 });
  return [box, ({ nativeEvent: { layout } }) => setBox((old) => (old.width === layout.width && old.height === layout.height ? old : { width: layout.width, height: layout.height }))];
}

/** New content comes in from the side it was reached from; with Reduce Motion it only fades. */
export function Arrive({ id, from = 1, children, style }: { id: string; from?: 1 | -1 | 0; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduceMotion = useReduceMotion();
  const at = useSharedValue(1);
  useEffect(() => {
    at.value = 0;
    at.value = reduceMotion ? withTiming(1, fadeTiming(true)) : withSpring(1, springConfig('smooth', false));
    return () => cancelAnimation(at);
  }, [id, reduceMotion, at]);
  const motion = useAnimatedStyle(() => ({ opacity: Math.min(1, at.value * 1.6), transform: [{ translateX: reduceMotion ? 0 : from * 90 * (1 - at.value) }, { translateY: reduceMotion || from ? 0 : 18 * (1 - at.value) }] }));
  return <Reanimated.View style={[style, motion]}>{children}</Reanimated.View>;
}

/** Things that land one after another: stones on a chart, sets on a trail. */
export function Land({ index = 0, children, style }: { index?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduceMotion = useReduceMotion();
  const at = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => {
    at.value = reduceMotion ? 1 : withDelay(staggerDelay(index, false), withSpring(1, springConfig('bouncy', false)));
    return () => cancelAnimation(at);
  }, [reduceMotion, index, at]);
  const motion = useAnimatedStyle(() => ({ opacity: Math.min(1, at.value * 2), transform: [{ translateY: -motionDistance.entrance * 3 * (1 - at.value) }] }));
  return <Reanimated.View style={[style, motion]}>{children}</Reanimated.View>;
}

/**
 * A screen in three parts. The head and foot hold still; the middle fills what is left, and only scrolls when the
 * iPhone's text is too large for it to fit. The picture and the main action are never what gets pushed off.
 */
export function Stage({ head, children, foot, field = 'paper', tail, testID }: { head?: ReactNode; children: ReactNode; foot?: ReactNode; field?: EzColor; tail?: ReactNode; testID: string }) {
  const { top } = useSafeAreaInsets();
  return (
    <View testID={testID} style={[s.fill, { backgroundColor: ez[field], paddingTop: top }]}>
      {head}
      <ScrollView testID={`${testID}-middle`} style={s.fill} contentContainerStyle={s.grow} showsVerticalScrollIndicator={false} bounces={false}>{children}</ScrollView>
      {foot}
      {tail}
    </View>
  );
}

/* ---------------- shapes ---------------- */

/** The hand-cut top edge every coloured field has, so fields meet like paper mats and not like boxes. */
const EDGES = [
  'M0 26 C40 8 92 0 160 5 C236 11 300 22 400 4 V28 H0 Z',
  'M0 10 C70 26 130 22 198 10 C262 -1 330 2 400 18 V28 H0 Z',
  'M0 18 C54 2 118 2 186 12 C268 24 330 20 400 8 V28 H0 Z',
] as const;
/** `line` draws the pale cut line of layered paper, for two light mats that meet: they stay apart even when colour does not help. */
export function Edge({ color, cut = 0, height = ezSize.edge, line = false }: { color: string; cut?: number; height?: number; line?: boolean }) {
  return (
    <View style={[s.edge, { height: height + 1, top: -height }]} pointerEvents="none">
      <Svg width="100%" height="100%" viewBox="0 0 400 28" preserveAspectRatio="none"><Path d={EDGES[cut % EDGES.length]} fill={color} />{line ? <Path d={EDGES[cut % EDGES.length].split(' V28')[0]} stroke={ez.paper} strokeWidth={ezSize.cutLine} fill="none" vectorEffect="non-scaling-stroke" /> : null}</Svg>
    </View>
  );
}

/** Paper scraps for the finish: large, few, beside the figure and never over a word. Percent across and down its parent. */
const SCRAPS = [[4, 9, 0], [17, 2, 1], [21, 25, 2], [74, 4, 0], [84, 18, 1], [93, 5, 2], [8, 42, 1], [90, 42, 0], [17, 64, 2], [81, 66, 1]] as const;
export function Confetti({ onSun = false }: { onSun?: boolean }) {
  const tones = [onSun ? ez.leaf : ez.sun, ez.coral, ez.matDeep];
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {SCRAPS.map(([left, top, tone], index) => <Scrap key={index} index={index} left={left} top={top} color={tones[tone]} />)}
    </View>
  );
}
const SCRAP_SPRING = { stiffness: 60, damping: 9, mass: 1 } as const;
function Scrap({ index, left, top, color }: { index: number; left: number; top: number; color: string }) {
  const reduceMotion = useReduceMotion();
  const at = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => {
    if (reduceMotion) { at.value = 1; return undefined; }
    at.value = withDelay(staggerDelay(index, false), withSpring(1, SCRAP_SPRING));
    return () => cancelAnimation(at);
  }, [reduceMotion, index, at]);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: -320 * (1 - at.value) }, { rotate: `${index * 47 + 200 * (1 - at.value)}deg` }] }));
  const round = index % 3 === 0;
  return <Reanimated.View style={[s.scrap, { left: `${left}%`, top: `${top}%`, backgroundColor: color }, round ? s.scrapRound : s.scrapLong, motion]} />;
}

/* ---------------- things to press ---------------- */

function usePress() {
  const reduceMotion = useReduceMotion();
  const down = useSharedValue(0);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: 1 - (1 - motionScale.button) * down.value }] }));
  const set = (to: number) => () => { down.value = reduceMotion ? 0 : withSpring(to, springConfig('snappy', false)); };
  return { style, onPressIn: set(1), onPressOut: set(0) };
}

type PressProps = { label: string; onPress: () => void; icon?: IconName; after?: IconName; testID: string; spoken?: string; kind?: 'main' | 'plain' | 'onLeaf'; style?: StyleProp<ViewStyle> };
/** The main action is a full-width leaf capsule. Everything else is the same size with a heavy outline. */
export function BigButton({ label, onPress, icon, after, testID, spoken, kind = 'main', style }: PressProps) {
  const press = usePress();
  const { roomy } = useEasyScale();
  const size = roomy ? ezSize.iconLarge : ezSize.icon;
  const tone: EzColor = kind === 'main' ? 'white' : 'ink';
  return (
    <Reanimated.View style={[press.style, style]}>
      <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={spoken ?? label} onPress={onPress} onPressIn={press.onPressIn} onPressOut={press.onPressOut}
        style={({ pressed }) => [s.button, kind === 'main' ? s.main : kind === 'plain' ? s.plain : s.onLeaf, pressed && (kind === 'main' ? s.mainPressed : s.plainPressed)]}>
        {icon ? <EzIcon name={icon} tone={tone} size={size} /> : null}
        <Say role="button" tone={tone} center style={s.shrink}>{label}</Say>
        {after ? <EzIcon name={after} tone={tone} size={size} /> : null}
      </Pressable>
    </Reanimated.View>
  );
}

/** A small choice at the top of a screen. Small means 60 points tall. */
export function Pill({ label, icon, onPress, testID, spoken, field = 'white' }: { label: string; icon?: IconName; onPress: () => void; testID: string; spoken?: string; field?: EzColor }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={spoken ?? label} onPress={onPress}
      style={({ pressed }) => [s.pill, { backgroundColor: ez[field] }, pressed && s.plainPressed]}>
      {icon ? <EzIcon name={icon} size={ezSize.icon - 4} /> : null}
      <Say role="label">{label}</Say>
    </Pressable>
  );
}

export function Head({ children }: { children: ReactNode }) {
  const { roomy } = useEasyScale();
  return <View style={[s.head, roomy && s.headRoomy]}>{children}</View>;
}
/** The app's own name, the way Open Mat writes it. */
export const Wordmark = () => <Say role="title" style={s.shrink}>form</Say>;
/** Opens the choice of view. The same words sit in the same corner of the standard view, so the way back is where the way in was. */
export const ViewPill = ({ flow, field }: { flow: Flow; field?: EzColor }) =>
  <Pill testID="ez-view" label="Aa View" spoken="Change how the screens look" onPress={() => flow.go('choose')} field={field} />;

/** One number to change, with the whole width for it. */
export function BigStepper({ value, unit, onStep, name, tone = 'ink' }: { value: string; unit: string; onStep: (direction: -1 | 1) => void; name: string; tone?: EzColor }) {
  return (
    <View style={s.stepper} accessibilityLabel={`${value} ${unit}`}>
      <StepButton icon="minus" label={`Fewer ${name}`} onPress={() => onStep(-1)} testID={`ez-${name}-less`} />
      <View style={s.stepValue}>
        <Say role="number" tone={tone} center live testID={`ez-${name}-value`}>{value}</Say>
        <Say tone={tone} center>{unit}</Say>
      </View>
      <StepButton icon="plus" label={`More ${name}`} onPress={() => onStep(1)} testID={`ez-${name}-more`} />
    </View>
  );
}
function StepButton({ icon, label, onPress, testID }: { icon: 'minus' | 'plus'; label: string; onPress: () => void; testID: string }) {
  const press = usePress();
  return (
    <Reanimated.View style={press.style}>
      <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} onPressIn={press.onPressIn} onPressOut={press.onPressOut}
        style={({ pressed }) => [s.step, pressed && s.plainPressed]}>
        <EzIcon name={icon} size={ezSize.iconLarge} />
      </Pressable>
    </Reanimated.View>
  );
}

const TABS = [
  { id: 'today', label: 'Today', icon: 'house' }, { id: 'progress', label: 'Progress', icon: 'chart-no-axes-combined' }, { id: 'more', label: 'More', icon: 'list' },
] as const;
/** Three places instead of five. Plan and Coach are one tap away under More. */
export function Tabs({ flow, current }: { flow: Flow; current: (typeof TABS)[number]['id'] }) {
  const { bottom } = useSafeAreaInsets();
  return (
    <View testID="ez-tabs" style={[s.tabs, { paddingBottom: bottom }]}>
      {TABS.map(({ id, label, icon }) => (
        <Pressable key={id} testID={`ez-tab-${id}`} accessibilityRole="tab" accessibilityState={{ selected: id === current }} accessibilityLabel={label} onPress={() => flow.go(id)} style={s.tab}>
          <View style={[s.tabBlob, id === current && s.tabOn]}>
            <EzIcon name={icon} size={ezSize.icon - 2} />
            <Say role="label">{label}</Say>
          </View>
        </Pressable>
      ))}
    </View>
  );
}

/* ---------------- where you are in a workout ---------------- */

/** Exercises are stones and sets are the small steps after the one you are on. The words beside it say the same thing. */
export function Trail({ flow, field = 'paper', done = false }: { flow: Flow; field?: EzColor; done?: boolean }) {
  const { session, moves, total, state } = flow;
  const recorded = state.confirmed.filter((set) => set.move === session.move).length;
  return (
    <View testID="ez-trail" accessible accessibilityLabel={`Exercise ${session.move + 1} of ${moves.length}. ${recorded} of ${plural(total, 'set')} done.`} style={s.trail}>
      {moves.map((move, index) => {
        const past = done || index < session.move;
        const here = !done && index === session.move;
        return (
          <View key={move.id} style={s.trailPart}>
            {index ? <View style={s.trailGap} /> : null}
            <View style={[here ? s.stone : s.stoneSmall, { borderColor: ez.ink, backgroundColor: past ? ez.leaf : here ? ez.sun : ez[field] }, here && field === 'sun' && s.stoneOnSun]}>
              {past ? <EzIcon name="check" size={ezSize.stoneSmall - 6} tone="white" /> : null}
            </View>
            {here ? Array.from({ length: total }, (_, set) => <View key={set} style={[s.bead, { backgroundColor: set < recorded ? ez.leaf : ez[field] }]} />) : null}
          </View>
        );
      })}
    </View>
  );
}

/* ---------------- what you did ---------------- */

/** One exercise of a recorded workout: its name, then its sets side by side with the reps written inside. */
export function SetRow({ move, index }: { move: LogMove; index: number }) {
  const { roomy } = useEasyScale();
  const kg = move.sets[0]?.kg ?? 0;
  return (
    <View testID={`ez-sets-${move.id}`} accessible accessibilityLabel={`${move.name}. ${plural(move.sets.length, 'set')}: ${move.sets.map(({ reps }) => reps).join(', ')} reps. ${loadText(kg, move.each)}.`} style={s.setRow}>
      <Say>{move.name}</Say>
      <View style={s.setLine}>
        <View style={s.blocks}>{move.sets.map((set, at) => <Land key={at} index={index + at} style={[s.block, roomy && s.blockRoomy]}><Say role="value" tone="white" center>{String(set.reps)}</Say></Land>)}</View>
        <Say style={s.shrink}>{loadText(kg, move.each)}</Say>
      </View>
    </View>
  );
}

/** Where the five stones of a workout sit, as shares of the width and points down, and the way the path runs between them. */
const STONES = [[0.1, 36], [0.5, 30], [0.9, 40], [0.64, 146], [0.27, 142]] as const;
const LAST_STEP = [0, 160] as const;
const PATH_HEIGHT = 186;
/** Beads on a gentle bow between two points; the way round the bend from the third stone bows further. */
function between(from: readonly [number, number], to: readonly [number, number], count: number, bow: number, first: number, end: number): [number, number][] {
  const mid = [(from[0] + to[0]) / 2 + (bow > 20 ? bow : 0), (from[1] + to[1]) / 2 + (bow > 20 ? bow / 2 : bow)];
  return Array.from({ length: count }, (_, index) => {
    const u = first + ((end - first) * (index + 0.5)) / count;
    return [(1 - u) ** 2 * from[0] + 2 * (1 - u) * u * mid[0] + u ** 2 * to[0], (1 - u) ** 2 * from[1] + 2 * (1 - u) * u * mid[1] + u ** 2 * to[1]];
  });
}

/**
 * A whole workout as one path: a big numbered stone for each exercise, then a small step for each of its sets. Tap a stone
 * to read it. The steps are for the shape of the workout; the words underneath carry the numbers.
 */
export function SetPath({ moves, picked, onPick, onField = 'paper' }: { moves: readonly LogMove[]; picked: number; onPick: (index: number) => void; onField?: EzColor }) {
  const [{ width }, onLayout] = useBox();
  const at = (index: number): [number, number] => [STONES[index][0] * width, STONES[index][1]];
  return (
    <View testID="ez-path" onLayout={onLayout} style={s.path}>
      {width ? moves.slice(0, STONES.length).map((move, index) => {
        const next: [number, number] = index + 1 < STONES.length ? at(index + 1) : [LAST_STEP[0] * width, LAST_STEP[1]];
        const steps = between(at(index), next, move.sets.length, index === 2 ? 44 : 7, 0.24, index === STONES.length - 1 ? 1 : 0.76);
        const [x, y] = at(index);
        const on = index === picked;
        return (
          <View key={move.id} style={s.pathPart} pointerEvents="box-none">
            {steps.map(([left, top], step) => <Land key={step} index={index + step} style={[s.pathStep, { left: left - ezSize.bead / 2, top: top - ezSize.bead / 2 }]}>{null}</Land>)}
            <Pressable testID={`ez-stone-${move.id}`} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${move.name}, ${plural(move.sets.length, 'set')}`} onPress={() => onPick(index)}
              style={[s.pathStone, { left: x - ezSize.target / 2, top: y - ezSize.target / 2, backgroundColor: on ? (onField === 'sun' ? ez.white : ez.sun) : ez.leaf }, on && s.pathOn, !on && { borderColor: ez[onField] }]}>
              <Say role="value" fit={ezSize.stoneText} tone={on ? 'ink' : 'white'} center>{String(index + 1)}</Say>
            </Pressable>
          </View>
        );
      }) : null}
    </View>
  );
}
/** The path and, under it, the exercise that is picked. */
export function WorkoutPath({ moves, onField }: { moves: readonly LogMove[]; onField?: EzColor }) {
  const [picked, setPicked] = useState(0);
  const at = Math.min(picked, moves.length - 1);
  return <View style={s.workoutPath}><SetPath moves={moves} picked={at} onPick={setPicked} onField={onField} />{moves[at] ? <SetRow key={moves[at].id} move={moves[at]} index={0} /> : null}</View>;
}

/** Four weeks as four thick columns, each with its own number on top. Nothing has to be read off an axis. */
export function WeekColumns({ weeks, measure, height }: { weeks: readonly Week[]; measure: Measure; height: number }) {
  const { roomy } = useEasyScale();
  const most = Math.max(...weeks.map(({ amount }) => amount), 1);
  const room = Math.max(height - ezSize.columnValue - ezSize.columnLabel, ezSize.target);
  const stone = Math.min(ezSize.column, (room - ezSize.stoneGap * most) / most);
  return (
    <View testID="ez-columns" accessible accessibilityRole="image" accessibilityLabel={`${MEASURE_TEXT[measure].columns}. ${weeks.map(({ name, amount }) => `${name}, ${commas(amount)}`).join('. ')}.`} style={[s.columns, { height }]}>
      {weeks.map(({ label, amount, now }, index) => (
        <View key={label} style={s.column}>
          <Say role={roomy ? 'label' : 'body'} center>{commas(amount)}</Say>
          <View style={s.pile}>
            {measure === 'workouts'
              ? Array.from({ length: amount }, (_, at) => <Land key={at} index={index * 2 + (amount - at)} style={[s.pileStone, { height: stone, backgroundColor: now ? ez.coral : ez.leaf }]}>{null}</Land>)
              : <Land index={index * 2} style={[s.pileStone, { height: Math.max((amount / most) * room, ezSize.tight), backgroundColor: now ? ez.coral : ez.leaf }]}>{null}</Land>}
          </View>
          <View style={[s.weekLabel, now && s.weekNow]}><Say role="label" tone={now ? 'white' : 'ink'} center>{label}</Say></View>
        </View>
      ))}
    </View>
  );
}

/* ---------------- time ---------------- */

/** The rest left, as a ring thick enough to read without the number. */
export function RestRing({ share, size, children }: { share: number; size: number; children: ReactNode }) {
  const radius = (size - ezSize.ringStroke) / 2;
  const around = 2 * Math.PI * radius;
  return (
    <View style={[s.ring, { width: size, height: size }]}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={radius} stroke={ez.sunPale} strokeWidth={ezSize.ringStroke} fill={ez.white} />
        <Circle cx={size / 2} cy={size / 2} r={radius} stroke={ez.leaf} strokeWidth={ezSize.ringStroke} strokeLinecap="round" fill="none"
          strokeDasharray={[around, around]} strokeDashoffset={around * (1 - share)} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      </Svg>
      {children}
    </View>
  );
}

export const s = StyleSheet.create({
  fill: { flex: 1 },
  grow: { flexGrow: 1 },
  shrink: { flexShrink: 1 },
  edge: { position: 'absolute', left: 0, right: 0 },
  scrap: { position: 'absolute' },
  scrapRound: { width: ezSize.confetti, height: ezSize.confetti, borderRadius: ezSize.capsule },
  scrapLong: { width: ezSize.confetti / 2, height: ezSize.confetti * 1.6, borderRadius: ezSize.tight / 2 },
  button: { minHeight: ezSize.action, borderRadius: ezSize.capsule, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: ezSize.gap, paddingHorizontal: ezSize.pillPad, paddingVertical: ezSize.gap },
  main: { backgroundColor: ez.leaf },
  mainPressed: { backgroundColor: ez.leafPressed },
  plain: { backgroundColor: ez.white, borderWidth: ezSize.outline, borderColor: ez.ink },
  onLeaf: { backgroundColor: ez.sun },
  plainPressed: { backgroundColor: ez.sunPale },
  pill: { minHeight: ezSize.target, borderRadius: ezSize.capsule, borderWidth: ezSize.outline, borderColor: ez.ink, flexDirection: 'row', alignItems: 'center', gap: ezSize.tight, paddingHorizontal: ezSize.pillPad },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: ezSize.tight, paddingHorizontal: ezSize.gutter, minHeight: ezSize.target },
  headRoomy: { flexWrap: 'wrap' },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: ezSize.gap },
  stepValue: { flex: 1, alignItems: 'center' },
  step: { width: ezSize.step, height: ezSize.step, borderRadius: ezSize.capsule, borderWidth: ezSize.outline, borderColor: ez.ink, backgroundColor: ez.white, alignItems: 'center', justifyContent: 'center' },
  tabs: { flexDirection: 'row', backgroundColor: ez.paper, borderTopWidth: ezSize.outline, borderTopColor: ez.ink },
  tab: { flex: 1, minHeight: ezSize.tabs, justifyContent: 'center', paddingHorizontal: ezSize.tight / 2 },
  tabBlob: { minHeight: ezSize.tabBlob, borderRadius: ezSize.card, alignItems: 'center', justifyContent: 'center' },
  tabOn: { backgroundColor: ez.sun },
  trail: { flexDirection: 'row', alignItems: 'center' },
  trailPart: { flexDirection: 'row', alignItems: 'center', gap: ezSize.beadGap },
  trailGap: { width: ezSize.trailStep },
  stone: { width: ezSize.stone, height: ezSize.stone, borderRadius: ezSize.capsule, borderWidth: ezSize.outline, alignItems: 'center', justifyContent: 'center' },
  stoneOnSun: { backgroundColor: ez.coral },
  stoneSmall: { width: ezSize.stoneSmall, height: ezSize.stoneSmall, borderRadius: ezSize.capsule, borderWidth: ezSize.outline, alignItems: 'center', justifyContent: 'center' },
  bead: { width: ezSize.bead, height: ezSize.bead, borderRadius: ezSize.capsule, borderWidth: ezSize.outline, borderColor: ez.ink },
  setRow: { gap: ezSize.tight },
  setLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: ezSize.gap, rowGap: ezSize.tight },
  blocks: { flexDirection: 'row', flexWrap: 'wrap', gap: ezSize.tight },
  block: { minWidth: ezSize.block, minHeight: ezSize.block - ezSize.gap, borderRadius: ezSize.stoneRound, backgroundColor: ez.leaf, alignItems: 'center', justifyContent: 'center', paddingHorizontal: ezSize.tight },
  blockRoomy: { minWidth: ezSize.step },
  path: { height: PATH_HEIGHT, alignSelf: 'stretch' },
  pathPart: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  pathStep: { position: 'absolute', width: ezSize.bead, height: ezSize.bead, borderRadius: ezSize.capsule, backgroundColor: ez.leaf },
  pathStone: { position: 'absolute', width: ezSize.target, height: ezSize.target, borderRadius: ezSize.capsule, borderWidth: ezSize.outline, alignItems: 'center', justifyContent: 'center' },
  pathOn: { borderColor: ez.ink, borderWidth: ezSize.heavy },
  workoutPath: { alignSelf: 'stretch', gap: ezSize.gap },
  columns: { flexDirection: 'row', alignSelf: 'stretch', gap: ezSize.tight },
  column: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  pile: { alignSelf: 'stretch', alignItems: 'center', gap: ezSize.stoneGap, paddingVertical: ezSize.stoneGap },
  pileStone: { width: ezSize.stoneWidth, maxWidth: ezSize.column + ezSize.gutter, borderRadius: ezSize.stoneRound },
  weekLabel: { minHeight: ezSize.columnLabel, justifyContent: 'center' },
  weekNow: { borderRadius: ezSize.capsule, paddingHorizontal: ezSize.gap, backgroundColor: ez.ink },
  ring: { alignItems: 'center', justifyContent: 'center' },
});
