// Under the chart: weeks in a row as balls on a winding ribbon, this week's minutes one dot at a time, and how far each
// movement's weight has come. Each arrives in its own way when it comes into view.
import { useEffect, useMemo } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Reanimated, { Easing, ReduceMotion, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { chartPoints, entryVolume, mondayOf, weekStreak, type HistoryEntry } from '../core/history';
import { useInView } from '../core/inview';
import { EXERCISES, loadText, numberText, type ExerciseId } from '../core/library';
import { useThemeText } from '../core/useFormApp';
import { Glyph, MoveBall, Roll, springOf, Txt, useCalm } from './kit';
import { growth, partsOf, springAt } from './ProgressMath';
import { c, hue as hues, hueOf, sp, time } from './tokens';

const APath = Reanimated.createAnimatedComponent(Path);
const useRoom = () => Math.min(useWindowDimensions().width, 402) - sp[48];

/* ---------------- weeks in a row ---------------- */

const BALL = sp[40];
const TURN = sp[30];
const PITCH = sp[48];
const SHOWN = 13;

/** A point `at` along a ribbon that winds right, turns, winds left, and so on. */
function along(at: number, width: number): { x: number; y: number } {
  'worklet';
  const edge = BALL / 2 + 4;
  const right = width - edge - TURN;
  const left = edge + TURN;
  const first = right - edge;
  if (at <= first) return { x: edge + at, y: edge };
  const lap = right - left + Math.PI * TURN;
  const past = at - first;
  const row = Math.floor(past / lap);
  const rest = past - row * lap;
  const y = edge + row * TURN * 2;
  const way = row % 2 ? -1 : 1;
  if (rest <= Math.PI * TURN) {
    const angle = rest / TURN;
    return { x: (row % 2 ? left : right) + way * Math.sin(angle) * TURN, y: y + TURN - Math.cos(angle) * TURN };
  }
  const run = rest - Math.PI * TURN;
  return { x: way === 1 ? right - run : left + run, y: y + TURN * 2 };
}

export function Streak({ history }: { history: readonly HistoryEntry[] }) {
  const { ref, onLayout, seen } = useInView();
  const width = useRoom();
  const weeks = weekStreak(history);
  const shown = Math.min(weeks, SHOWN);
  const balls = useMemo(() => Array.from({ length: shown }, (_, i) => {
    const monday = -2 - (shown - 1 - i) * 7;
    const inside = history.filter((entry) => entry.kind === 'workout' && mondayOf(entry.day) === monday);
    const load = new Map<ExerciseId, number>();
    inside.forEach((entry) => entry.items.forEach((item) => load.set(item.exerciseId, (load.get(item.exerciseId) ?? 0) + entryVolume({ ...entry, items: [item] }))));
    return { count: inside.length, id: [...load].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'goblet-squat' };
  }), [history, shown]);
  if (!weeks) return null;
  // The road runs on past the last ball: next week has a place already.
  const end = shown * PITCH;
  const road = Array.from({ length: Math.ceil(end / 6) + 1 }, (_, i) => { const p = along(Math.min(end, i * 6), width); return `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`; }).join('');
  const height = Math.max(along(end, width).y, along(end - PITCH, width).y) + BALL / 2 + sp[6];
  return (
    <View ref={ref} onLayout={onLayout} style={s.section}>
      <View style={s.headline} accessible accessibilityRole="header" accessibilityLabel={`${weeks} ${weeks === 1 ? 'week' : 'weeks'} in a row`}>
        <Roll text={String(weeks)} start /><Txt role="heading" hidden>{weeks === 1 ? 'week in' : 'weeks in a row'}</Txt>
      </View>
      <Txt role="body" color={c.soft}>Each ball is a week: how many workouts, in the colour you lifted most.</Txt>
      <View style={[s.road, { height }]} accessible accessibilityLabel={`Workouts each week, oldest first: ${balls.map((ball) => ball.count).join(', ')}`}>
        <Svg width={width} height={height} style={s.art}><Path d={road} stroke={c.mist} strokeWidth={BALL + 8} strokeLinecap="round" strokeLinejoin="round" fill="none" /></Svg>
        {balls.map((ball, i) => <Week key={i} index={i} last={i === shown - 1} width={width} go={seen} {...ball} />)}
      </View>
    </View>
  );
}

function Week({ index, last, width, go, count, id }: { index: number; last: boolean; width: number; go: boolean; count: number; id: ExerciseId }) {
  const calm = useCalm();
  const tone = hueOf(id);
  const at = useSharedValue(calm ? index * PITCH : index * PITCH * 0.45);
  useEffect(() => { if (go) at.value = calm ? index * PITCH : withDelay((SHOWN - index) * 40, withSpring(index * PITCH, springOf('swing'))); }, [go, calm, index, at]);
  const ride = useAnimatedStyle(() => {
    const p = along(Math.max(0, at.value), width);
    return { transform: [{ translateX: p.x - BALL / 2 }, { translateY: p.y - BALL / 2 }, { rotate: `${(at.value - index * PITCH) / (BALL / 2)}rad` }] };
  });
  return (
    <Reanimated.View style={[s.week, { backgroundColor: tone.base }, last && s.now, ride]} aria-hidden>
      <Txt role="smallStrong" color={tone.on}>{`${count}`}</Txt>
    </Reanimated.View>
  );
}

/* ---------------- minutes, one dot each ---------------- */

const POUR_MS = 2200;
/** Room above the first row for dots still on their way down. */
const DROP = sp[22];
type Dot = { x: number; y: number };
function pour(dots: readonly Dot[], r: number, clock: number, from: number): string {
  'worklet';
  let d = '';
  dots.forEach((dot, i) => {
    const p = springAt(clock - (from + i) * 16);
    const y = dot.y - (1 - p) * 26;
    const size = r * (0.55 + 0.45 * Math.min(1.1, p));
    d += `M${(dot.x - size).toFixed(1)} ${y.toFixed(1)}a${size.toFixed(1)} ${size.toFixed(1)} 0 1 0 ${(size * 2).toFixed(1)} 0a${size.toFixed(1)} ${size.toFixed(1)} 0 1 0 ${(-size * 2).toFixed(1)} 0Z`;
  });
  return d;
}

export function Minutes({ history }: { history: readonly HistoryEntry[] }) {
  const { ref, onLayout, seen } = useInView();
  const calm = useCalm();
  const width = useRoom();
  const parts = useMemo(() => partsOf(chartPoints(history, 'minutes', 'week')), [history]);
  const workout = parts.find((part) => part.key === 'workouts')?.value ?? 0;
  const snack = parts.find((part) => part.key === 'snacks')?.value ?? 0;
  const total = workout + snack;
  const across = total <= 40 ? 10 : total <= 90 ? 15 : 20;
  const pitch = width / across;
  const r = Math.min(pitch * 0.4, sp[12]);
  const down = Math.min(pitch, sp[30]);
  const dots = Array.from({ length: total }, (_, i) => ({ x: pitch * ((i % across) + 0.5), y: down * (Math.floor(i / across) + 0.5) + DROP }));
  const clock = useSharedValue(calm ? POUR_MS * 2 : 0);
  useEffect(() => { if (seen && !calm) clock.value = withTiming(POUR_MS, { duration: POUR_MS, easing: Easing.linear, reduceMotion: ReduceMotion.Never }); }, [seen, calm, clock]);
  if (!total) return null;
  const height = Math.ceil(total / across) * down + DROP + sp[4];
  return (
    <View ref={ref} onLayout={onLayout} style={s.section}>
      <View style={s.headline} accessible accessibilityRole="header" accessibilityLabel={`${total} minutes this week`}>
        <Roll text={String(total)} start /><Txt role="heading" hidden>{total === 1 ? 'minute this week' : 'minutes this week'}</Txt>
      </View>
      <View accessible accessibilityLabel={`${workout} from workouts, ${snack} from exercise snacks`}>
        <Svg width={width} height={height} style={s.dots}>
          <Pour dots={dots.slice(0, workout)} from={0} r={r} clock={clock} fill={c.ink} />
          <Pour dots={dots.slice(workout)} from={workout} r={r - 1} clock={clock} fill={hues.sun.base} />
        </Svg>
        <View style={s.legend}>
          {workout ? <View style={s.key}><View style={[s.dot, s.dotWorkout]} /><Txt role="body" style={s.shrink}>{`${workout} from workouts`}</Txt></View> : null}
          {snack ? <View style={s.key}><View style={[s.dot, s.dotSnack]} /><Txt role="body" style={s.shrink}>{`${snack} from exercise snacks`}</Txt></View> : null}
        </View>
      </View>
    </View>
  );
}
function Pour({ dots, from, r, clock, fill }: { dots: readonly Dot[]; from: number; r: number; clock: SharedValue<number>; fill: string }) {
  const props = useAnimatedProps(() => ({ d: pour(dots, r, clock.value, from) }), [dots, r, from]);
  return <APath animatedProps={props} d={pour(dots, r, clock.value, from)} fill={fill} stroke={c.ink} strokeWidth={2.5} />;
}

/* ---------------- how each weight has grown ---------------- */

const THICK = sp[36];
const HEAD = sp[60];
/** How far the ball rolls to its place. */
const AWAY = sp[44];

export function Growth({ history, order }: { history: readonly HistoryEntry[]; order: readonly ExerciseId[] }) {
  const rows = useMemo(() => order.flatMap((id) => { const grown = growth(history, id); return grown ? [{ id, ...grown }] : []; }), [history, order]);
  if (!rows.length) return null;
  const up = rows.every((row) => row.latest >= row.first);
  return (
    <View style={s.section}>
      <View>
        <Txt role="heading" header>{up ? 'Stronger than you started' : 'How your weights have moved'}</Txt>
        <Txt role="body" color={c.soft}>{`Your heaviest set in ${rows[0].since}, and now.`}</Txt>
      </View>
      <View style={s.rows}>{rows.map((row) => <Grown key={row.id} {...row} />)}</View>
    </View>
  );
}

/** A ribbon as thick as the load. It starts as thin as the first weight all along, then swells as its ball rolls up to size. */
function Grown({ id, first, latest }: { id: ExerciseId; first: number; latest: number }) {
  const { ref, onLayout, seen } = useInView();
  const calm = useCalm();
  const { large } = useThemeText();
  const width = useRoom();
  const tone = hueOf(id);
  const at = useSharedValue(calm ? 1 : 0);
  useEffect(() => { if (seen) at.value = calm ? 1 : withDelay(time.stagger * 2, withSpring(1, springOf('swing'))); }, [seen, calm, at]);
  const most = Math.max(first, latest);
  const thin = Math.max(sp[8], (THICK * first) / most);
  const thick = Math.max(sp[8], (THICK * latest) / most);
  const end = width - HEAD / 2;
  const small = Math.min(1, first / most);
  const full = latest / most;
  const shape = (p: number) => {
    'worklet';
    const t = Math.max(4, thin + (thick - thin) * p);
    const floor = HEAD - 4;
    const x = end + (Math.min(1, p) - 1) * AWAY;
    return `M${thin / 2} ${floor}A${thin / 2} ${thin / 2} 0 0 1 ${thin / 2} ${floor - thin}C${x * 0.5} ${floor - thin} ${x * 0.5} ${floor - t} ${x} ${floor - t}V${floor}Z`;
  };
  const props = useAnimatedProps(() => ({ d: shape(at.value) }), [thin, thick, end]);
  // The ball grows from the first load's share of the heaviest, always resting on the ribbon's floor.
  const roll = useAnimatedStyle(() => {
    const size = Math.max(0.7, small + (full - small) * at.value);
    return { transform: [{ translateX: (at.value - 1) * AWAY }, { translateY: ((1 - size) * HEAD) / 2 }, { scale: size }, { rotate: `${((at.value - 1) * AWAY) / (HEAD / 2)}rad` }] };
  });
  const each = EXERCISES[id].each ? ' each' : '';
  const loads = first === latest ? `${loadText(id, latest)}, steady` : `${numberText(first)} to ${loadText(id, latest)}`;
  return (
    <View ref={ref} onLayout={onLayout} accessible accessibilityLabel={`${EXERCISES[id].name}: from ${numberText(first)} to ${numberText(latest)} kilograms${each}`}>
      <View style={[s.said, large ? s.saidLarge : null]}><Txt role="strong">{EXERCISES[id].short}</Txt><Txt role="body" color={c.soft}>{loads}</Txt></View>
      <View style={large ? null : s.under}>
        <Svg width={width} height={HEAD}><APath animatedProps={props} d={shape(at.value)} fill={tone.base} /></Svg>
        <Reanimated.View style={[s.puller, roll]}><MoveBall id={id} size={HEAD} /></Reanimated.View>
        {latest > first && !large ? <View style={s.rise} aria-hidden><Glyph name="up" size={18} color={tone.on} weight={4} /></View> : null}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  shrink: { flexShrink: 1 },
  section: { paddingHorizontal: sp[24], paddingTop: sp[32], gap: sp[12] },
  headline: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: sp[8] },
  road: { marginTop: sp[4] },
  art: { position: 'absolute', left: 0, top: 0 },
  week: { position: 'absolute', left: 0, top: 0, width: BALL, height: BALL, borderRadius: BALL / 2, alignItems: 'center', justifyContent: 'center' },
  now: { borderWidth: sp[4], borderColor: c.ink },
  dots: { marginTop: -sp[14] },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: sp[20], rowGap: sp[4], paddingTop: sp[6] },
  key: { flexDirection: 'row', flexShrink: 1, alignItems: 'center', gap: sp[8] },
  dot: { width: sp[18], height: sp[18], borderRadius: sp[10], borderWidth: sp[3], borderColor: c.ink },
  dotWorkout: { backgroundColor: c.ink },
  dotSnack: { backgroundColor: hues.sun.base },
  rows: { gap: sp[18] },
  said: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: sp[10] },
  saidLarge: { flexDirection: 'column' },
  under: { marginTop: -sp[24] },
  puller: { position: 'absolute', right: 0, top: 0 },
  rise: { position: 'absolute', right: HEAD + sp[8], bottom: sp[12] },
});
