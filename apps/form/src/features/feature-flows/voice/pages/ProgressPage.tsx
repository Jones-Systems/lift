// Progress page. The weight someone has lifted stands on a mat as stacks of paper plates: green for squats,
// yellow for hinges, so filtering to squats lifts the yellow plates off and leaves the green ones where they
// were. The coach and the page's own controls change the same chart. Under it, the last seven days fill up like
// jars, with short exercise snacks as seeds on top. Recent workouts live on History, one tap away.
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../../../shared/icons';
import { PaperFigure } from '../../../shared/illustration';
import { fadeTiming, haptic, motionEasing, timingConfig } from '../../../shared/motion';
import { AnimatedNumber } from '../../../shared/motionPrimitives';
import { useReduceMotion } from '../../../shared/motionProvider';
import { T, useEffectiveScale, useFlowEnv, useGlyph, useTextPoints } from '../../kit';
import { Target, useStage, type PageProps } from '../contract';
import { targets, type LiftId, type RangeId } from '../model';
import { Turn } from '../turn';
import { lettering, progress as p, t, voice } from './progress.tokens';
import { ProgressHistory } from './ProgressHistory';
import {
  amount, bucketsOf, daysOf, grouped, headlineOf, hideHistory, hoursWords, plateOf, platesFor, showHistory, useHistoryOpen, valueOf,
  type Bucket, type Day,
} from './progressModel';

const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const, 'aria-hidden': true };

export function ProgressPage(props: PageProps) {
  const open = useHistoryOpen();
  const { looking } = useStage();
  // Leaving the page puts History away. The coach works on the chart, so it comes back when the coach looks at it.
  useEffect(() => hideHistory, []);
  const wanted = looking.includes(targets.chart);
  useEffect(() => { if (wanted) hideHistory(); }, [wanted]);
  return open ? <ProgressHistory app={props.app} /> : <Charts {...props} />;
}

export function ProgressSeat(_props: PageProps) {
  const open = useHistoryOpen();
  const { large } = useFlowEnv();
  const glyph = useGlyph('standard');
  const label = open ? 'Back to charts' : 'See history';
  return (
    <Pressable testID="progress-seat" accessibilityRole="button" accessibilityLabel={label}
      onPress={() => { haptic('light'); if (open) hideHistory(); else showHistory(); }}
      style={({ pressed }) => [s.seat, pressed && s.seatPressed]}>
      <Icon name={open ? 'trending-up' : 'calendar-days'} size={glyph} color={t.color.action} />
      <Turn face={label} style={s.shrink}>
        <T role="button" tone="action" numberOfLines={1}>{large ? (open ? 'Charts' : 'History') : label}</T>
      </Turn>
    </Pressable>
  );
}

/* ---------------- charts ---------------- */

const RANGES: readonly { id: RangeId; label: string; name: string }[] = [
  { id: 'week', label: 'Week', name: 'By week' }, { id: 'month', label: 'Month', name: 'By month' }, { id: 'lifetime', label: 'Lifetime', name: 'Lifetime total' },
];
const LIFTS: readonly { id: LiftId; label: string; movement: 'squat' | 'push' | 'hinge' | null }[] = [
  { id: 'all', label: 'All', movement: null }, { id: 'squat', label: 'Squats', movement: 'squat' },
  { id: 'hinge', label: 'Hinges', movement: 'hinge' }, { id: 'push', label: 'Push-ups', movement: 'push' },
];

function Charts({ app, update }: PageProps) {
  const { large, height } = useFlowEnv();
  const { range, lift } = app.progress;
  const view = `${range}-${lift}`;
  const buckets = bucketsOf(app, range);
  const [pick, setPick] = useState<{ view: string; index: number } | null>(null);
  const picked = pick?.view === view ? pick.index : null;
  const setRange = (next: RangeId) => update((now) => ({ ...now, progress: { ...now.progress, range: next } }));
  const setLift = (next: LiftId) => update((now) => ({ ...now, progress: { ...now.progress, lift: next } }));
  const headline = headlineOf(buckets, range, lift, picked);
  // At large text the sentence goes under the chart, so the chart itself stays on the first screen.
  const fact = <Fact words={headline.fact} face={`${view}-${picked}`} />;
  const total = (
    <View>
      <Headline {...headline} />
      {large ? null : fact}
    </View>
  );
  // On a short phone the coach's bubble takes half the page, so the coach watches the plates on their own.
  const short = height < p.chart.short;
  return (
    <View style={s.page} testID="progress-page">
      {short ? total : null}
      <Target id={targets.chart} style={s.block}>
        <Sheet />
        {short ? null : total}
        <RangeControl value={range} onChange={setRange} />
        <PlateChart buckets={buckets} range={range} lift={lift} picked={picked} onPick={(index) => setPick(index === picked ? null : { view, index })} />
        {large ? fact : null}
      </Target>
      <LiftControl value={lift} onChange={setLift} />
      <Minutes days={daysOf(app)} />
    </View>
  );
}

/**
 * While the coach looks at the chart it stands on a lifted sheet of paper, so the coach's warm halo shows as a
 * rim around it and the yellow plates never sit on yellow.
 */
function Sheet() {
  const { looking, working } = useStage();
  const reduce = useReduceMotion();
  const watched = looking.includes(targets.chart) || working === targets.chart;
  const lift = useSharedValue(watched ? 1 : 0);
  useEffect(() => { lift.value = withTiming(watched ? 1 : 0, fadeTiming(reduce)); }, [watched, reduce, lift]);
  const shown = useAnimatedStyle(() => ({ opacity: lift.value }));
  return <Animated.View pointerEvents="none" style={[s.sheet, shown]} {...hidden} />;
}

function Headline({ title, value, unit }: { title: string; value: number; unit: string }) {
  const { large } = useFlowEnv();
  const role = large ? 'pageTitle' : 'stat';
  const points = useTextPoints(role);
  return (
    <View>
      <Turn face={title}><T role="bodyStrong" accessibilityRole="header">{title}</T></Turn>
      <View style={s.number}>
        <AnimatedNumber value={value} format={grouped} role={role} style={points} durationMs={p.motion.number} testID="progress-total" />
        <Turn face={unit}><T role="bodyStrong" tone="secondary">{unit}</T></Turn>
      </View>
    </View>
  );
}

function Fact({ words, face }: { words: string; face: string }) {
  const { large, compact } = useFlowEnv();
  const role = compact || large ? 'meta' : 'body';
  const line = useTextPoints(role);
  // Two lines are kept for the sentence, so the chart below never jumps when the words change.
  const room = { minHeight: 2 * Number(line?.lineHeight ?? t.type[role].lineHeight) };
  return <Turn face={face} style={room}><T role={role} tone="secondary">{words}</T></Turn>;
}

function RangeControl({ value, onChange }: { value: RangeId; onChange: (range: RangeId) => void }) {
  const { width, gutter, large } = useFlowEnv();
  const reduce = useReduceMotion();
  const cell = (width - 2 * gutter - 2 * p.range.pad) / RANGES.length;
  const index = RANGES.findIndex((item) => item.id === value);
  const at = useSharedValue(index);
  useEffect(() => { at.value = reduce ? withTiming(index, timingConfig(0, true)) : withSpring(index, p.motion.thumb); }, [index, reduce, at]);
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: at.value * cell }] }));
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Show weight by" style={[s.range, large && s.rangeLarge]}>
      {large ? null : <Animated.View style={[s.thumb, { width: cell }, thumb]} {...hidden} />}
      {RANGES.map((item) => {
        const on = item.id === value;
        return (
          <Pressable key={item.id} testID={`progress-range-${item.id}`} accessibilityRole="radio" accessibilityLabel={item.name} accessibilityState={{ checked: on }}
            onPress={() => { haptic('selection'); onChange(item.id); }} style={[s.rangeItem, large ? [s.rangeItemLarge, on && s.rangeOn] : s.rangeShare]}>
            <T role={large ? 'meta' : 'bodyStrong'} tone={on ? 'ink' : 'secondary'} style={s.strong}>{item.label}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

/** The filters, and the key to the chart: each move stands on a plate of its own colour. */
function LiftControl({ value, onChange }: { value: LiftId; onChange: (lift: LiftId) => void }) {
  const { large } = useFlowEnv();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Which moves" style={[s.lifts, large && s.liftsLarge]}>
      {LIFTS.map((item) => <LiftChoice key={item.id} item={item} on={item.id === value} onPress={() => { haptic('selection'); onChange(item.id); }} />)}
    </View>
  );
}

function LiftChoice({ item, on, onPress }: { item: (typeof LIFTS)[number]; on: boolean; onPress: () => void }) {
  const { large } = useFlowEnv();
  const reduce = useReduceMotion();
  const hop = useSharedValue(0);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (on && !reduce) hop.value = withSequence(withTiming(1, timingConfig(voice.motion.turnOut, false)), withSpring(0, voice.motion.hop));
  }, [on, reduce, hop]);
  // Off, the figure rests half-way through its move, so a squat and a hinge can be told apart at a glance.
  const middle = useSharedValue<number>(p.lift.pose);
  const hopping = useAnimatedStyle(() => ({ transform: [{ translateY: hop.value * -voice.coach.bob }] }));
  return (
    <Pressable testID={`progress-lift-${item.id}`} accessibilityRole="radio" accessibilityLabel={item.label} accessibilityState={{ checked: on }} onPress={onPress}
      style={({ pressed }) => [s.lift, large && s.liftLarge, on && s.liftOn, pressed && !on && s.liftPressed]}>
      <View style={s.liftArt} {...hidden}>
        <Animated.View style={hopping}>
          {item.movement ? <PaperFigure movement={item.movement} size={p.lift.figure} state="demo" progress={on ? undefined : middle} /> : <MiniStacks />}
        </Animated.View>
        <View style={[s.swatch, item.id === 'all' ? s.swatchAll : fills[item.id]]} />
      </View>
      <T role="meta" tone={on ? 'ink' : 'secondary'} style={on ? s.strong : null} numberOfLines={1}>{item.label}</T>
    </Pressable>
  );
}

function MiniStacks() {
  return (
    <View style={s.mini}>
      {(['hinge', 'hinge', 'squat', 'squat', 'squat'] as const).map((lift, index) => <View key={index} style={[s.miniPlate, fills[lift]]} />)}
    </View>
  );
}

/* ---------------- the plate chart ---------------- */

type Series = Exclude<LiftId, 'all'>;

function PlateChart({ buckets, range, lift, picked, onPick }: { buckets: readonly Bucket[]; range: RangeId; lift: LiftId; picked: number | null; onPick: (index: number) => void }) {
  const { width, height, gutter, large, compact } = useFlowEnv();
  const reduce = useReduceMotion();
  const plate = plateOf(range, lift);
  const plot = large ? p.chart.plotLarge : Math.min(p.chart.plotMax, Math.max(p.chart.plotMin, height - p.chart.chrome));
  const column = (width - 2 * gutter) / buckets.length;
  const planned = buckets.some((bucket) => bucket.planned && valueOf(bucket.planned, lift) > 0);
  const tallest = Math.max(...buckets.map((bucket) => (valueOf(bucket.sum, lift) + (bucket.planned ? valueOf(bucket.planned, lift) : 0)) / plate));
  // A plate always stands for the same amount within a range; when fewer are shown they are drawn thicker.
  const thick = Math.min(p.plate.pitchMax, plot / Math.max(1, Math.ceil(tallest)));
  const pitch = useSharedValue(thick);
  const before = useRef(thick);
  useEffect(() => {
    // Plates leave before the rest grow thicker, so a stack never rises past the top of the chart.
    const thicker = thick > before.current;
    before.current = thick;
    pitch.value = withDelay(thicker && !reduce ? p.motion.thicken : 0, withTiming(thick, timingConfig(thicker ? p.motion.morph : p.motion.clear, reduce, thicker ? motionEasing.inOut : motionEasing.out)));
  }, [thick, reduce, pitch]);
  const focus = picked ?? buckets.length - 1;
  const legend = `Each plate is ${amount(plate, lift)}.${planned ? (compact || large ? ' Outlined: to come.' : ' Outlined ones are still to come.') : ''}`;
  const numbers = large ? p.chart.numberLarge : p.chart.number;
  return (
    <View>
      <View style={{ height: numbers + plot + (large ? p.chart.matLarge : p.chart.mat) }}>
        <View style={[s.mat, large && s.matLarge]} {...hidden} />
        {buckets.map((bucket, index) => (
          <Stack key={index} bucket={bucket} index={index} left={index * column} width={column} lift={lift} plate={plate} pitch={pitch}
            focus={index === focus} selected={index === picked} onPress={() => onPick(index)} />
        ))}
      </View>
      <Turn face={legend} style={s.legend}><T role="meta" tone="secondary">{legend}</T></Turn>
    </View>
  );
}

const SERIES: readonly Series[] = ['squat', 'hinge', 'push'];
const shows = (lift: LiftId, series: Series) => (lift === 'all' ? series !== 'push' : lift === series);

function Stack({ bucket, index, left, width, lift, plate, pitch, focus, selected, onPress }: {
  bucket: Bucket; index: number; left: number; width: number; lift: LiftId; plate: number; pitch: SharedValue<number>;
  focus: boolean; selected: boolean; onPress: () => void;
}) {
  const { large, compact } = useFlowEnv();
  const reduce = useReduceMotion();
  const target = { squat: 0, hinge: 0, push: 0 };
  for (const series of SERIES) if (shows(lift, series)) target[series] = platesFor(bucket.sum[series], plate);
  const planned = bucket.planned ? platesFor(valueOf(bucket.planned, lift), plate) : 0;
  // Plates that have been drawn once stay mounted, so they can fly off and come back.
  const most = useRef({ squat: 0, hinge: 0, push: 0, planned: 0 });
  for (const series of SERIES) most.current[series] = Math.max(most.current[series], Math.ceil(target[series]));
  most.current.planned = Math.max(most.current.planned, Math.ceil(planned));

  // The chart is there from the first frame, part grown, and the rest of the plates drop onto it.
  const start = reduce ? 1 : p.motion.from;
  const squat = useSharedValue(target.squat * start);
  const hinge = useSharedValue(target.hinge * start);
  const push = useSharedValue(target.push * start);
  const ghost = useSharedValue(reduce ? planned : 0);
  const hop = useSharedValue(0);
  const lit = useSharedValue(focus ? 1 : 0);
  const started = useRef(false);
  const lastPlanned = useRef(0);
  useEffect(() => {
    const wait = reduce ? 0 : started.current ? index * p.motion.morphStagger : p.motion.arrive + index * p.motion.stagger;
    const time = started.current ? p.motion.morph : p.motion.grow;
    started.current = true;
    const go = (to: number, later = 0) => withDelay(wait + later, withTiming(to, timingConfig(time, reduce, motionEasing.out)));
    squat.value = go(target.squat);
    hinge.value = go(target.hinge);
    push.value = go(target.push);
    const fewer = planned < lastPlanned.current;
    lastPlanned.current = planned;
    ghost.value = fewer ? withTiming(planned, timingConfig(p.motion.clear, reduce)) : go(planned, reduce ? 0 : time * p.motion.landShare);
    // The whole stack gives a little as its last plate lands.
    if (!reduce) hop.value = withDelay(wait + time * p.motion.landShare, withSequence(withTiming(1, timingConfig(voice.motion.turnOut, false)), withSpring(0, p.motion.bounce)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target.squat, target.hinge, target.push, planned, reduce]);
  useEffect(() => { lit.value = withTiming(focus ? 1 : 0, fadeTiming(reduce)); }, [focus, reduce, lit]);
  useEffect(() => {
    if (selected && !reduce) hop.value = withSequence(withTiming(1, timingConfig(voice.motion.turnOut, false)), withSpring(0, p.motion.bounce));
  }, [selected, reduce, hop]);

  const quiet = p.opacity.quiet;
  const squash = p.motion.squash;
  const body = useAnimatedStyle(() => ({ opacity: quiet + (1 - quiet) * lit.value, transform: [{ scaleY: 1 - hop.value * squash }, { scaleX: 1 + hop.value * squash }] }));
  const gap = p.chart.numberGap;
  const riding = useAnimatedStyle(() => ({ transform: [{ translateY: -(squat.value + hinge.value + push.value) * pitch.value * (1 - hop.value * squash) - gap }] }));
  const wide = Math.min(p.plate.widthMax, width * p.plate.widthShare);
  const value = valueOf(bucket.sum, lift);
  const showNumber = !large || focus;
  // Fewer labels, never smaller ones: long dates skip every other stack on a narrow phone, and large text names the ends.
  const named = focus || (large ? index === 0 : !compact || bucket.label.length < 5 || index % 2 === 0);
  const role = compact ? 'caption' : 'meta';
  const points = useTextPoints(role);
  const mat = large ? p.chart.matLarge : p.chart.mat;
  const base = { squat: 0, hinge: 1, push: 2 };
  return (
    <Pressable testID={`progress-stack-${index}`} accessibilityRole="button" accessibilityState={{ selected }}
      accessibilityLabel={`${bucket.words}, ${amount(value, lift)}`} accessibilityHint={selected ? 'Shows the total again' : 'Shows this one on its own'}
      onPress={() => { haptic('selection'); onPress(); }} style={[s.column, { left, width }]}>
      <Animated.View style={[s.stack, { bottom: mat, left: (width - wide) / 2, width: wide }, body]} {...hidden}>
        {SERIES.flatMap((series) => Array.from({ length: most.current[series] }, (_unused, item) => (
          <Plate key={`${series}${item}`} order={item} seat={base[series]} squat={squat} hinge={hinge} push={push} own={series === 'squat' ? squat : series === 'hinge' ? hinge : push}
            pitch={pitch} series={series} seed={index * 3 + item + base[series]} />
        )))}
        {Array.from({ length: most.current.planned }, (_unused, item) => (
          <Plate key={`planned${item}`} order={item} seat={3} squat={squat} hinge={hinge} push={push} own={ghost} pitch={pitch} series={null} seed={index + item} />
        ))}
      </Animated.View>
      {showNumber ? (
        <Animated.View style={[s.numberTag, { bottom: mat }, riding]} {...hidden}>
          <View style={planned > 0 ? s.numberOver : null}>
            <AnimatedNumber value={value} from={reduce ? undefined : value * start} format={grouped} role={role} tone={focus ? 'ink' : 'secondary'} style={[points, s.oneLine, focus && s.strong]} durationMs={p.motion.number} />
          </View>
        </Animated.View>
      ) : null}
      <View style={[s.labelSeat, { height: mat }]} {...hidden}>
        {named ? (
          <Turn face={bucket.label} delay={reduce ? 0 : index * p.motion.labelStagger} style={{ width }}>
            <View style={[s.label, compact && s.labelCompact, large && s.labelLarge, large && index === 0 && s.labelFirst, focus && s.labelOn]}>
              <T role="caption" tone={focus ? 'onAction' : 'ink'} numberOfLines={1} ellipsizeMode="clip" style={s.oneLine}>{bucket.label}</T>
            </View>
          </Turn>
        ) : null}
      </View>
    </Pressable>
  );
}

/** One plate. `own` counts how many of its kind are on the stack; the plate drops in as that count passes it. */
function Plate({ order, seat, squat, hinge, push, own, pitch, series, seed }: {
  order: number; seat: number; squat: SharedValue<number>; hinge: SharedValue<number>; push: SharedValue<number>; own: SharedValue<number>;
  pitch: SharedValue<number>; series: Series | null; seed: number;
}) {
  const lean = p.plate.lean[seed % p.plate.lean.length];
  const side = seed % 2 ? 1 : -1;
  const { thick, gap, drop, toss, turn, fallThick } = p.plate;
  const strength = series ? 1 : p.opacity.planned;
  const placed = useAnimatedStyle(() => {
    const here = Math.min(1, Math.max(0, own.value - order));
    const below = (seat > 0 ? squat.value : 0) + (seat > 1 ? hinge.value : 0) + (seat > 2 ? push.value : 0) + Math.min(order, own.value);
    // How far through its fall it is. A part plate (the last few kilograms) is thinner, not still falling.
    const fall = 1 - Math.min(1, here * 3);
    // A falling plate is a whole plate, not a sliver growing.
    const body = Math.max(here, fallThick * Math.min(1, fall * 3));
    return {
      opacity: Math.min(1, here * 6) * strength,
      transform: [
        { translateX: lean + fall * toss * side },
        { translateY: -below * pitch.value - fall * drop },
        { rotate: `${fall * turn * side}deg` },
        { scaleY: Math.max(0.06, (body * pitch.value - gap) / thick) },
      ],
    };
  });
  return <Animated.View style={[s.plate, series ? [fills[series], edges[series]] : s.planned, placed]} />;
}

/* ---------------- minutes ---------------- */

/** True once most of the block has come on screen. Polls only until then, and works the same on every platform. */
function useSeen() {
  const node = useRef<View | null>(null);
  const [seen, setSeen] = useState(false);
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const edge = height - insets.bottom - voice.bar.height - voice.seat.height;
  useEffect(() => {
    if (seen) return undefined;
    const id = setInterval(() => node.current?.measureInWindow((_x, y, _width, tall) => { if (tall > 0 && y + tall * p.jar.seenShare < edge) setSeen(true); }), p.motion.seenEvery);
    return () => clearInterval(id);
  }, [seen, edge]);
  return { node, seen };
}

function Minutes({ days }: { days: readonly Day[] }) {
  const { width, gutter, large } = useFlowEnv();
  const { node, seen } = useSeen();
  const [picked, setPicked] = useState<number | null>(null);
  const total = days.reduce((sum, day) => sum + day.minutes, 0);
  const snacks = days.flatMap((day) => day.snacks);
  const day = days.find((item) => item.at === picked) ?? null;
  const words = day ? `${day.words}. ${day.done || 'A rest day.'}` : `${snacks.length} exercise snacks added ${snacks.reduce((sum, item) => sum + item, 0)} of those. Little ones count too.`;
  const cell = (width - 2 * gutter + 2 * p.jar.bleed) / days.length;
  const size = Math.min(p.jar.max, cell - p.jar.clear);
  return (
    <View ref={node} collapsable={false} style={s.minutes}>
      <View style={s.minutesHead}>
        <Turn face={hoursWords(total)}><T role="sectionTitle" accessibilityRole="header">{hoursWords(total)}</T></Turn>
        <T role={large ? 'meta' : 'body'} tone="secondary">moved in the last 7 days</T>
      </View>
      <View style={s.jars}>
        {days.map((item, index) => (
          <Jar key={item.at} day={item} index={index} width={cell} size={size} seen={seen} on={item.at === picked} onPress={() => { haptic('selection'); setPicked(item.at === picked ? null : item.at); }} />
        ))}
      </View>
      <Turn face={words}>
        <View style={s.words}>
          {day ? null : <View style={s.seedKey} {...hidden} />}
          <T role="meta" tone="secondary" style={s.shrink}>{words}</T>
        </View>
      </Turn>
    </View>
  );
}

/** A day: long sessions fill the jar, and every short snack is one seed resting on top, bigger for longer. */
function Jar({ day, index, width, size, seen, on, onPress }: { day: Day; index: number; width: number; size: number; seen: boolean; on: boolean; onPress: () => void }) {
  const { large } = useFlowEnv();
  const reduce = useReduceMotion();
  const points = useTextPoints('meta');
  const share = Math.min(1, day.long / p.jar.full);
  const fill = useSharedValue(reduce ? share : 0);
  const slosh = useSharedValue(0);
  useEffect(() => {
    if (!seen) return;
    const wait = index * p.motion.jarStagger;
    fill.value = reduce ? withTiming(share, timingConfig(0, true)) : withDelay(wait, withSpring(share, p.motion.fill));
    if (!reduce && share > 0) slosh.value = withDelay(wait, withSequence(withTiming(index % 2 ? 1 : -1, timingConfig(voice.motion.turnOut, false)), withSpring(0, p.motion.fill)));
  }, [seen, share, reduce, index, fill, slosh]);
  const tilt = p.jar.slosh;
  const level = useAnimatedStyle(() => ({ transform: [{ translateY: size * (1 - fill.value) }, { rotate: `${slosh.value * tilt}deg` }] }));
  const ring = { width: size, height: size, borderRadius: size / 2 };
  const surface = p.jar.inset + Math.max(p.jar.seedFloor, share * size);
  return (
    <Pressable testID={`progress-day-${index}`} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress} style={[s.day, { width }]}
      accessibilityLabel={`${day.words}, ${day.minutes ? `${day.minutes} minutes` : 'rest day'}`}>
      <AnimatedNumber value={seen || reduce ? day.minutes : 0} role="meta" tone="ink" style={[points, s.strong, s.oneLine]} />
      <View {...hidden}>
        <View style={[s.jar, ring, day.today && s.jarToday, on && s.jarOn]}>
          <Animated.View style={[s.fill, { height: size * p.jar.fillScale, left: -size * (p.jar.fillScale - 1) / 2, width: size * p.jar.fillScale, transformOrigin: 'top' }, level]} />
        </View>
        {day.snacks.map((minutes, item) => (
          <Seed key={item} minutes={minutes} seen={seen} wait={index * p.motion.jarStagger + p.motion.seedAfter + item * p.motion.jarStagger * 2}
            bottom={surface} left={size / 2 + (item - (day.snacks.length - 1) / 2) * p.jar.seedMax} />
        ))}
      </View>
      <T role="caption" tone={on || day.today ? 'ink' : 'secondary'} style={s.oneLine}>{large ? day.label.charAt(0) : day.label}</T>
    </Pressable>
  );
}

function Seed({ minutes, seen, wait, bottom, left }: { minutes: number; seen: boolean; wait: number; bottom: number; left: number }) {
  const reduce = useReduceMotion();
  const size = Math.min(p.jar.seedMax, p.jar.seedMin + minutes / 2);
  const land = useSharedValue(reduce ? 1 : 0);
  useEffect(() => { if (seen && !reduce) land.value = withDelay(wait, withSpring(1, p.motion.drop)); }, [seen, reduce, wait, land]);
  const { drop } = p.jar;
  const falling = useAnimatedStyle(() => ({ opacity: Math.min(1, land.value * 4), transform: [{ translateY: (land.value - 1) * drop }] }));
  return <Animated.View style={[s.seed, { width: size, height: size, borderRadius: size / 2, bottom, left: left - size / 2 }, falling]} />;
}

/* ---------------- styles ---------------- */

const fills = StyleSheet.create({ squat: { backgroundColor: p.color.squat }, hinge: { backgroundColor: p.color.hinge }, push: { backgroundColor: p.color.push } });
const edges = StyleSheet.create({ squat: { borderBottomColor: p.color.edgeSquat }, hinge: { borderBottomColor: p.color.edgeHinge }, push: { borderBottomColor: p.color.edgePush } });

const s = StyleSheet.create({
  page: { gap: p.gap },
  block: { gap: p.gap },
  shrink: { flexShrink: 1, minWidth: 0 },
  strong: lettering.strong,
  oneLine: { textAlign: 'center', flexShrink: 0 },

  seat: {
    flex: 1, minWidth: 0, height: p.seat.height, borderRadius: p.seat.radius, borderCurve: 'continuous', paddingHorizontal: p.seat.paddingX, gap: p.seat.gap,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: p.color.surface, boxShadow: p.shadow.raised,
  },
  seatPressed: { backgroundColor: t.color.selection },

  sheet: {
    position: 'absolute', top: -p.sheet.out, bottom: -p.sheet.out, left: -p.sheet.out, right: -p.sheet.out, borderRadius: voice.target.radius + p.sheet.out,
    backgroundColor: p.color.page, boxShadow: p.shadow.card,
  },
  number: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: p.headline.gap },

  range: { minHeight: p.range.height, borderRadius: p.range.radius, borderCurve: 'continuous', padding: p.range.pad, flexDirection: 'row', backgroundColor: t.color.selection },
  rangeLarge: { flexWrap: 'wrap', gap: p.range.gap },
  thumb: { position: 'absolute', top: p.range.pad, bottom: p.range.pad, left: p.range.pad, borderRadius: p.range.inner, borderCurve: 'continuous', backgroundColor: p.color.surface, boxShadow: p.shadow.card },
  rangeItem: { minHeight: p.range.height - 2 * p.range.pad, alignItems: 'center', justifyContent: 'center' },
  rangeShare: { flex: 1, minWidth: 0 },
  rangeItemLarge: { flexGrow: 1, paddingHorizontal: p.small, borderRadius: p.range.inner, minHeight: p.range.height },
  rangeOn: { backgroundColor: p.color.surface, boxShadow: p.shadow.card },

  lifts: { flexDirection: 'row', gap: p.tight },
  liftsLarge: { flexWrap: 'wrap', gap: p.small },
  lift: {
    flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'flex-end', gap: p.lift.gap, paddingTop: p.lift.paddingTop, paddingBottom: p.lift.paddingBottom,
    borderRadius: p.lift.radius, borderCurve: 'continuous',
  },
  liftLarge: { flexGrow: 1, flexBasis: '45%' },
  liftOn: { backgroundColor: p.color.surface, boxShadow: p.shadow.raised },
  liftPressed: { backgroundColor: t.color.selection },
  liftArt: { alignItems: 'center' },
  swatch: { width: p.lift.plateW, height: p.lift.plateH, borderRadius: p.lift.plateH, marginTop: p.lift.figureTop },
  swatchAll: { backgroundColor: p.color.mat },
  mini: { gap: p.lift.miniGap, alignItems: 'center', paddingBottom: p.lift.miniGap - p.lift.figureTop },
  miniPlate: { width: p.lift.mini, height: p.lift.miniH, borderRadius: p.lift.miniH },

  mat: { position: 'absolute', left: 0, right: 0, bottom: 0, height: p.chart.mat, borderRadius: p.chart.matRadius, backgroundColor: p.color.mat },
  matLarge: { height: p.chart.matLarge, borderRadius: p.chart.matLargeRadius },
  column: { position: 'absolute', top: 0, bottom: 0 },
  stack: { position: 'absolute', height: 0, transformOrigin: 'bottom' },
  plate: {
    position: 'absolute', left: 0, right: 0, bottom: 0, height: p.plate.thick, borderRadius: p.plate.radius, borderBottomWidth: p.plate.edge, transformOrigin: 'bottom',
  },
  planned: { borderWidth: p.plate.outline, borderBottomWidth: p.plate.outline, borderColor: p.color.planned, backgroundColor: p.color.surface },
  numberTag: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  labelSeat: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  label: { alignSelf: 'center', paddingHorizontal: p.chart.labelX, paddingVertical: p.chart.labelY, borderRadius: p.chart.labelRadius },
  labelCompact: { paddingHorizontal: p.tight },
  labelLarge: { borderRadius: p.chart.matLargeRadius, paddingHorizontal: p.tight },
  labelFirst: { alignSelf: 'flex-start', width: 'auto' },
  numberOver: { backgroundColor: p.color.page, borderRadius: p.chart.labelRadius, paddingHorizontal: p.tight, boxShadow: p.shadow.card },
  labelOn: { backgroundColor: p.color.pill },
  legend: { marginTop: p.small },

  minutes: { gap: p.small, marginTop: p.gap },
  minutesHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: p.small },
  jars: { flexDirection: 'row', marginHorizontal: -p.jar.bleed },
  day: { alignItems: 'center', gap: p.tight },
  jar: { overflow: 'hidden', backgroundColor: p.color.jar },
  jarToday: { boxShadow: `0 0 0 ${p.jar.ring}px ${p.color.page}, 0 0 0 ${p.jar.ring * 2}px ${t.color.action}` },
  jarOn: { boxShadow: `0 0 0 ${p.jar.ring}px ${p.color.page}, 0 0 0 ${p.jar.ring * 2}px ${t.color.ink}` },
  fill: { position: 'absolute', top: 0, backgroundColor: p.color.minutes },
  seed: { position: 'absolute', backgroundColor: p.color.snack, borderWidth: p.plate.outline, borderColor: p.color.page },
  words: { flexDirection: 'row', alignItems: 'flex-start', gap: p.small },
  seedKey: { width: p.history.seed, height: p.history.seed, borderRadius: p.history.seed, backgroundColor: p.color.snack, marginTop: p.lift.plateH },
});
