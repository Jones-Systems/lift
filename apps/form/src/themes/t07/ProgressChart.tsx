// The one big chart: bars made of the movements' colours, standing on the field, every part as tall as its share. They shoot
// up and settle; a change of range, filter or measure sends the same bars to their new places.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Reanimated, {
  Easing, interpolateColor, ReduceMotion, useAnimatedProps, useAnimatedStyle, useDerivedValue, useSharedValue, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { barText, type ChartPoint, type Metric, type Range } from '../core/history';
import { numberText, type ExerciseId } from '../core/library';
import { useThemeText } from '../core/useFormApp';
import { springOf, Squash, Txt, useCalm } from './kit';
import { barsAt, draw, pair, SETTLE_MS, STAGGER_MS, type Bar, type Drawing, type Morph } from './ProgressMath';
import { c, fade, hue, hueOf, radius, sp, type } from './tokens';

const APath = Reanimated.createAnimatedComponent(Path);
/** Width inside a card under the chart. */
export const useRoom = () => Math.min(useWindowDimensions().width, 402) - sp[64];
const FOOT = sp[6];
const LABEL = sp[32];
const STEP: Record<Range, number> = { week: sp[48], month: sp[56], lifetime: sp[56] };
/** The least a full-height bar stands for, so two minutes of moving is a step and not a tower. */
const LEAST: Record<Metric, number> = { weight: 200, minutes: 12 };
/** Two hues are too deep to stand out from the ink field, so there they go halfway to their light versions: over 4 to 1. */
const DEEP: readonly string[] = [hue.cobalt.base, hue.violet.base];
export const onInk = (id: ExerciseId) => { const tone = hueOf(id); return DEEP.includes(tone.base) ? interpolateColor(0.5, [0, 1], [tone.base, tone.tint]) : tone.base; };
/** Share of the type size that one digit of a bar's number takes. */
const DIGIT = 0.64;
/** The number over a bar: to the nearest hundred once it is in the thousands, shortened only where that would not fit. */
function above(value: number, room: number, scale: number): string {
  const full = numberText(value < 1000 ? Math.round(value) : Math.round(value / 100) * 100);
  return full.length * DIGIT * type.smallStrong.fontSize * scale < room ? full : barText(value);
}

export type ChartProps = {
  points: readonly ChartPoint[];
  /** The movements that can appear, in stacking order from the bottom; the same order in every bar. */
  order: readonly ExerciseId[];
  metric: Metric;
  range: Range;
  /** Height the tallest bar may take, and the width there is. */
  tall: number;
  width: number;
  ink: string;
  ground: string;
  /** Movements keep their own colours; off, every bar is `ink`. */
  colours: boolean;
  chosen: string | null;
  onChoose: (point: ChartPoint) => void;
  /** Spoken description of one bar. */
  say: (point: ChartPoint) => string;
  /** What an empty place is waiting for. */
  empty: (point: ChartPoint) => 'planned' | 'rest';
};

function layOut({ points, order, metric, tall }: ChartProps, step: number): Bar[] {
  const top = Math.max(LEAST[metric], ...points.map((point) => point.value));
  return points.map((point, i) => {
    const of = (key: string) => ((point.parts.find((part) => part.key === key)?.value ?? 0) / top) * tall;
    return { x: step * (i + 0.5), w: Math.min(step * 0.74, sp[52]), parts: [...order.map(of), of('workouts'), of('snacks')] };
  });
}

export function Chart(props: ChartProps) {
  const { points, order, range, tall, width, ink, ground, colours, chosen, onChoose, say, empty } = props;
  const calm = useCalm();
  const { large, scale } = useThemeText();
  const step = Math.max(width / points.length, large ? sp[96] : STEP[range]);
  const wide = step * points.length;
  // Room above the tallest bar for its number.
  const base = (large ? sp[52] : sp[40]) + tall;
  const bars = layOut(props, step);
  const signature = JSON.stringify(bars);

  const run = SETTLE_MS + STAGGER_MS * 8;
  const clock = useSharedValue(calm ? run : 0);
  const [first] = useState<Morph>(() => ({ from: calm ? bars : bars.map(seed), to: bars, at: 0, lead: firstShown(bars, wide - width) }));
  const morph = useSharedValue<Morph>(first);
  const scroll = useRef<ScrollView | null>(null);
  const offset = useRef(Math.max(0, wide - width));
  const shown = useRef({ signature, range, wide, count: bars.length });

  useLayoutEffect(() => {
    const was = shown.current;
    if (was.signature === signature) return;
    const now = clock.value;
    const end = Math.max(0, wide - width);
    const moved = was.range !== range || was.wide !== wide;
    // Bars keep their place on the screen while the page under them changes width.
    const slid = moved ? end - offset.current : 0;
    if (moved) { offset.current = end; scroll.current?.scrollTo({ x: end, animated: false }); }
    const live = barsAt(morph.value, now).slice(0, was.count).map(({ x, w, parts }) => ({ x: x + slid, w, parts }));
    const next = pair(live, bars, range === 'lifetime' || was.range === 'lifetime');
    shown.current = { signature, range, wide, count: bars.length };
    morph.value = { from: calm ? next.to : next.from, to: next.to, at: now, lead: firstShown(bars, offset.current) };
    if (!calm) clock.value = withTiming(now + run, { duration: run, easing: Easing.linear, reduceMotion: ReduceMotion.Never });
    // The signature stands for everything the bars are made from.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, range, wide, width]);
  useEffect(() => {
    if (!calm) clock.value = withTiming(run, { duration: run, easing: Easing.linear, reduceMotion: ReduceMotion.Never });
    // Once, for the first growth.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [still] = useState<Drawing>(() => draw(first, clock.value, base));
  const drawing = useDerivedValue(() => draw(morph.value, clock.value, base), [base]);
  const at = points.findIndex((point) => point.id === chosen);

  return (
    <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false} scrollEnabled={wide > width + 1} scrollEventThrottle={32}
      contentOffset={{ x: offset.current, y: 0 }} onScroll={(e) => { offset.current = e.nativeEvent.contentOffset.x; }}
      onLayout={() => scroll.current?.scrollTo({ x: offset.current, animated: false })}>
      <View style={{ width: wide }}>
        <Spot at={at} step={step} color={ground === c.ink ? c.white : c.ink} />
        <View style={[s.floor, { backgroundColor: ink, top: base + FOOT }]} />
        <Svg width={wide} height={base + FOOT} style={s.marks} aria-hidden>
          {still.d.map((d, k) => (
            <Series key={k} index={k} drawing={drawing} still={d} fill={k > order.length ? c.white : colours && k < order.length ? onInk(order[k]) : ink} />
          ))}
        </Svg>
        <View style={s.columns} accessibilityRole="tablist">
          {points.map((point, i) => (
            <Squash key={point.id} role="tab" give={0.03} label={say(point)} state={{ selected: i === at }} onPress={() => onChoose(point)}
              style={[s.column, { width: step, minHeight: base + FOOT + LABEL }]}>
              <View style={[s.label, i === at && { backgroundColor: ink }]}>
                <Txt role="tiny" color={i === at ? ground : ink}>{point.current && range === 'week' ? 'Today' : point.label}</Txt>
              </View>
            </Squash>
          ))}
        </View>
        {points.map((point, i) => (point.value > 0 ? (
          <Rider key={i} index={i} drawing={drawing} still={still.tops[i]} step={step}><Txt role="smallStrong" color={ink} align="center" hidden>{above(point.value, step, scale)}</Txt></Rider>
        ) : (
          <View key={i} pointerEvents="none" style={[s.empty, { left: step * i, width: step, bottom: LABEL + FOOT }]}>
            <View style={empty(point) === 'planned' ? [s.planned, { borderColor: ink }] : [s.rest, { backgroundColor: ink }]} />
          </View>
        )))}
      </View>
    </ScrollView>
  );
}
/** Where a bar starts the first time: already standing a little off the floor, so nothing waits for the motion to exist. */
const seed = (bar: Bar): Bar => ({ ...bar, parts: bar.parts.map((part) => part * 0.12) });
const firstShown = (bars: readonly Bar[], offset: number) => Math.max(0, bars.findIndex((bar) => bar.x > offset));

function Series({ index, drawing, still, fill }: { index: number; drawing: SharedValue<Drawing>; still: string; fill: string }) {
  const props = useAnimatedProps(() => ({ d: drawing.value.d[index] ?? '' }));
  return <APath animatedProps={props} d={still} fill={fill} />;
}

/** A number that rides on top of its bar. */
function Rider({ index, drawing, still, step, children }: { index: number; drawing: SharedValue<Drawing>; still: { x: number; y: number } | undefined; step: number; children: React.ReactNode }) {
  const ride = useAnimatedStyle(() => {
    const top = drawing.value.tops[index] ?? still ?? { x: 0, y: 0 };
    return { transform: [{ translateX: top.x - step / 2 }, { translateY: top.y }] };
  });
  return <Reanimated.View pointerEvents="none" style={[s.rider, { width: step }, ride]}><View style={s.riderIn}>{children}</View></Reanimated.View>;
}

/** The soft column behind the chosen bar; it slides from one bar to the next. */
function Spot({ at, step, color }: { at: number; step: number; color: string }) {
  const calm = useCalm();
  const x = useSharedValue(Math.max(0, at) * step);
  const on = useSharedValue(at >= 0 ? 1 : 0);
  useEffect(() => {
    if (at < 0) { on.value = calm ? 0 : withTiming(0, { duration: 140, reduceMotion: ReduceMotion.Never }); return; }
    x.value = calm || on.value < 0.1 ? at * step : withSpring(at * step, springOf('heavy'));
    on.value = calm ? 1 : withSpring(1, springOf('swing'));
  }, [at, step, calm, x, on]);
  const slide = useAnimatedStyle(() => ({ opacity: Math.min(1, on.value) * fade.faint, transform: [{ translateX: x.value }, { scaleX: 0.6 + 0.4 * on.value }] }));
  return <Reanimated.View pointerEvents="none" style={[s.spot, { width: step - sp[2], backgroundColor: color }, slide]} />;
}

const s = StyleSheet.create({
  floor: { position: 'absolute', left: 0, right: 0, height: sp[4], borderRadius: radius.pill, opacity: fade.faint },
  marks: { position: 'absolute', left: 0, top: 0 },
  columns: { flexDirection: 'row' },
  column: { alignItems: 'center', justifyContent: 'flex-end' },
  label: { minHeight: sp[24], marginTop: sp[8], paddingHorizontal: sp[8], borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  rider: { position: 'absolute', left: 0, top: 0, height: 0 },
  riderIn: { position: 'absolute', left: 0, right: 0, bottom: sp[2] },
  empty: { position: 'absolute', alignItems: 'center' },
  planned: { width: sp[24], height: sp[24], borderRadius: sp[12], borderWidth: sp[5] },
  rest: { width: sp[10], height: sp[10], borderRadius: sp[5] },
  spot: { position: 'absolute', top: sp[20], bottom: 0, left: sp[1], borderRadius: radius.chip },
});
