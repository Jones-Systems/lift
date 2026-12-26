// Bars painted upward with one loaded brush: the bristles leave an uneven top, pigment gathers at the edges, and the
// number, pencilled in at first, is gone over in ink when the paint reaches it. Exercise snacks sit on top as small blots.
import { memo, useEffect, useId, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Path, Stop } from 'react-native-svg';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { barText, metricText, type ChartPoint, type Metric } from '../core/history';
import { useInView } from '../core/inview';
import { numberText } from '../core/library';
import { useThemeText } from '../core/useFormApp';
import { blot, c, DECIDED, Doodle, InkDraw, jitter, noise, paint, PencilCircle, smooth, sp, Tap, Txt, useBox, useGrow, useMotion, wobbleLine, type PaintName, type Point } from './kit';

/** Room over the mean height for the bristles, under the baseline for the foot of the stroke, and at the sides for the paint to wander. */
const BRISTLES = 14;
const FOOT = 10;
const LOOSE = 5;
const WIDEST = 48;
const NARROW = 9;

/** The outline of one upward stroke `w` wide. `inset` and `drop` make the smaller second layer. */
function strokeUp(w: number, h: number, seed: number, inset = 0, drop = 0): string {
  const thin = w < 24;
  const inner = w - inset * 2;
  const lean = jitter(seed, 77) * (thin ? 2 : 7);
  // Bristles lift a few at a time: broad tongues of paint with a narrow gap here and there, lower towards the sides.
  const tongues = thin ? 2 : inner > 34 ? 4 : 3;
  const cuts = Array.from({ length: tongues + 1 }, (_, i) => (i === 0 || i === tongues ? i / tongues : (i + jitter(seed, i + 90) * 0.42) / tongues));
  const at = (t: number, more: number): Point => [inset + inner * t, BRISTLES + drop + Math.abs(t - 0.5) ** 3 * (thin ? 16 : 30) + lean * (t - 0.5) + more];
  const top = cuts.slice(0, -1).flatMap((from, i): Point[] => {
    const to = cuts[i + 1];
    const rise = 1 - noise(seed, i) * (thin ? 3 : 8);
    return [at(from + (to - from) * 0.3, rise), at(from + (to - from) * 0.72, rise + jitter(seed, i + 6) * 1.6), ...(i === tongues - 1 ? [] : [at(to, rise + 1.4 + noise(seed, i + 12) ** 2 * (thin ? 3 : 10))])];
  });
  const steps = Math.max(2, Math.round(h / 26));
  const loose = thin ? 0.8 : 1.8;
  const side = (x: number, k: number, up: boolean) => Array.from({ length: steps }, (_, i): Point => [x + jitter(seed + k, i) * loose, BRISTLES + drop + 14 + ((h + FOOT - drop - 14) * (up ? steps - i : i + 1)) / steps]);
  return smooth([at(0, 5), ...top, at(1, 4), ...side(inset + inner, 11, false), ...side(inset, 23, true)], true);
}

const Stroke = memo(function Stroke({ w, h, seed, tone }: { w: number; h: number; seed: number; tone: PaintName }) {
  const id = `t08-wash-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const { mid, deep, wash } = paint[tone];
  const thin = w < 24;
  const art = useMemo(() => {
    const down = (t: number, from: number, to: number, k: number) => smooth([0, 0.3, 0.62, 1].map((s): Point => [w * (t + jitter(seed + k, s * 9) * 0.05), BRISTLES + from + (h * to - from) * s]));
    const bloom = (k: number, y: number, wide: number, tall: number) => ({ d: blot(w * wide, h * tall, seed + k, 0.24, 16), at: `translate(${LOOSE + w * (1 - wide) * noise(seed, k + 3)} ${BRISTLES + h * y})` });
    return {
      body: strokeUp(w, h, seed), second: strokeUp(w, h, seed + 5, w * (0.1 + noise(seed, 4) * 0.12), 12 + noise(seed, 5) * 18),
      blooms: [bloom(1, 0.12 + noise(seed, 6) * 0.1, 0.86, 0.3), bloom(2, 0.5 + noise(seed, 7) * 0.12, 0.7, 0.36)],
      dry: down(0.34 + noise(seed, 8) * 0.3, 9, 0.34 + noise(seed, 9) * 0.2, 1), load: down(noise(seed, 10) > 0.5 ? 0.8 : 0.2, 14, 1, 3),
      grains: Array.from({ length: thin ? 2 : 6 }, (_, i) => ({ x: w * (0.12 + noise(seed, i + 20) * 0.76), y: BRISTLES + 12 + noise(seed, i + 30) * h * 0.8, r: 0.7 + noise(seed, i + 40) * 1 })),
      drops: thin ? [] : [0, 1].map((i) => ({ x: i ? w + 2.4 : -2.2, y: BRISTLES + 6 + noise(seed, i + 60) * 40, r: 1.1 + noise(seed, i + 64) * 0.9 })),
    };
  }, [w, h, seed, thin]);
  const at = `translate(${LOOSE} 0)`;
  return (
    <Svg width={w + LOOSE * 2} height={h + BRISTLES + FOOT}>
      <Defs><LinearGradient id={id} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={mid} stopOpacity={0.92} /><Stop offset="0.3" stopColor={mid} stopOpacity={0.5} /><Stop offset="0.72" stopColor={mid} stopOpacity={0.34} /><Stop offset="1" stopColor={mid} stopOpacity={0.5} /></LinearGradient></Defs>
      <G transform={at}>
        <Path d={art.body} fill={wash} />
        <Path d={art.body} fill={`url(#${id})`} />
        <Path d={art.second} fill={mid} fillOpacity={0.38} />
      </G>
      {thin ? null : art.blooms.map((one, i) => <G key={i} transform={one.at}><Path d={one.d} fill={c.paper} fillOpacity={0.15} /><Path d={one.d} fill="none" stroke={c.paper} strokeWidth={9} strokeOpacity={0.06} /></G>)}
      <G transform={at}>
        <Path d={art.load} fill="none" stroke={deep} strokeWidth={w * 0.2} strokeOpacity={0.1} strokeLinecap="round" />
        <Path d={art.dry} fill="none" stroke={c.paper} strokeWidth={w * 0.13} strokeOpacity={0.16} strokeLinecap="round" />
        <Path d={art.body} fill="none" stroke={deep} strokeWidth={thin ? 2.4 : 4.4} strokeOpacity={0.13} />
        <Path d={art.body} fill="none" stroke={deep} strokeWidth={1.2} strokeOpacity={0.55} />
        {art.grains.map((grain, i) => <Circle key={i} cx={grain.x} cy={grain.y} r={grain.r} fill={deep} fillOpacity={0.22} />)}
        {art.drops.map((drop, i) => <Circle key={i} cx={drop.x} cy={drop.y} r={drop.r} fill={mid} fillOpacity={0.7} />)}
      </G>
    </Svg>
  );
});

/** A second coat, brushed up over the chosen bar. */
function Coat({ w, h, seed, tone }: { w: number; h: number; seed: number; tone: PaintName }) {
  const { reduceMotion } = useMotion();
  const up = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => { up.value = reduceMotion ? 1 : withTiming(1, { duration: 420, easing: DECIDED }); }, [reduceMotion, up]);
  const rise = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * h }] }));
  const { d, dry } = useMemo(() => ({ d: strokeUp(w, h, seed + 3, w * 0.05, 4), dry: smooth([[w * 0.62, BRISTLES + 14], [w * 0.58, BRISTLES + h * 0.2], [w * 0.63, BRISTLES + h * 0.46]]) }), [w, h, seed]);
  return (
    <Reanimated.View style={[StyleSheet.absoluteFill, rise]}>
      <Svg width={w + LOOSE * 2} height={h + BRISTLES + FOOT}>
        <G transform={`translate(${LOOSE} 0)`}>
          <Path d={d} fill={paint[tone].deep} fillOpacity={0.44} />
          <Path d={d} fill="none" stroke={paint[tone].deep} strokeWidth={1.3} strokeOpacity={0.7} />
          <Path d={dry} fill="none" stroke={c.paper} strokeWidth={w * 0.12} strokeOpacity={0.13} strokeLinecap="round" />
        </G>
      </Svg>
    </Reanimated.View>
  );
}

/** Snacks in a second colour: one dab each while there is room, as tall as their minutes once those are taller than a dab. */
function Snacks({ count, minutes, room, perMinute }: { count: number; minutes: number; room: number; perMinute: number }) {
  const tall = minutes * perMinute;
  const wide = Math.max(12, Math.min(18, tall));
  const shown = Math.max(1, Math.min(count, Math.floor((room + 5) / (wide * 0.82))));
  const high = Math.max(wide, tall);
  // A column that is mostly snacks is painted like any other bar.
  if (tall > wide * 1.8) return <View style={[styles.clip, { width: room + LOOSE * 2, height: tall + BRISTLES }]}><Stroke w={room} h={tall} seed={count + 3} tone="honey" /></View>;
  return (
    <View style={styles.snacks}>
      {Array.from({ length: shown }, (_, i) => (
        <Svg key={i} width={wide} height={high} viewBox={`-1 -1 ${wide + 2} ${high + 2}`} style={i ? { marginLeft: -wide * 0.18 } : null}>
          <Path d={blot(wide, high, i + shown + 4, 0.1, 11)} fill={paint.honey.mid} fillOpacity={0.9} stroke={paint.honey.deep} strokeWidth={1.3} strokeOpacity={0.75} />
        </Svg>
      ))}
    </View>
  );
}

function Bar({ point, index, w, h, most, tone, chosen, label, planned, seen }: { point: ChartPoint; index: number; w: number; h: number; most: number; tone: PaintName; chosen: boolean; label: string; /** A workout is pencilled in for a day still to come. */ planned: boolean; seen: boolean }) {
  const { reduceMotion } = useMotion();
  // Beside workouts, snacks are dabs on top; on their own they are the bar.
  const snackMinutes = tone === 'honey' ? 0 : point.parts.find((part) => part.key === 'snacks')?.value ?? 0;
  const share = (point.value - snackMinutes) / most;
  const level = useSharedValue(reduceMotion ? share : 0);
  const inked = useSharedValue(reduceMotion ? 1 : 0);
  const painted = useRef(false);
  useEffect(() => {
    if (reduceMotion) { level.value = share; inked.value = 1; return; }
    if (!seen) return;
    const wait = painted.current ? 0 : 140 + index * Math.min(80, 640 / Math.max(5, index + 1));
    const long = painted.current ? 420 : 640;
    painted.current = true;
    inked.value = 0;
    level.value = withDelay(wait, withTiming(share, { duration: long, easing: DECIDED }));
    inked.value = withDelay(wait + long * 0.7, withTiming(1, { duration: 180 }));
  }, [share, seen, reduceMotion, index, level, inked]);
  const rise = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - level.value) * h + (level.value < 0.004 ? BRISTLES : 0) }] }));
  const ride = useAnimatedStyle(() => ({ transform: [{ translateY: -level.value * h }] }));
  const write = useAnimatedStyle(() => ({ opacity: inked.value, transform: [{ rotate: `${(1 - inked.value) * -9}deg` }, { scale: 1.22 - inked.value * 0.22 }] }));
  return (
    <View pointerEvents="none" style={styles.bar}>
      <View style={[styles.clip, { width: w + LOOSE * 2, height: h + BRISTLES }]}>
        <Reanimated.View style={rise}>
          <Stroke w={w} h={h} seed={index * 3 + 2} tone={tone} />
          {chosen ? <Coat w={w} h={h} seed={index * 3 + 2} tone={tone} /> : null}
        </Reanimated.View>
      </View>
      <Reanimated.View style={[styles.rider, ride]}>
        {planned ? <Doodle name="dumbbell" size={24} color={c.pencil} style={styles.planned} /> : null}
        {label ? (
          <View>
            <Txt role="handSmall" color={c.pencil} align="center" style={styles.number}>{label}</Txt>
            <Reanimated.View style={[StyleSheet.absoluteFill, styles.written, write]}><Txt role="handSmall" align="center" style={styles.number}>{label}</Txt></Reanimated.View>
          </View>
        ) : null}
        {snackMinutes ? <Snacks count={point.snacks} minutes={snackMinutes} room={w} perMinute={h / most} /> : null}
      </Reanimated.View>
    </View>
  );
}

export function PaintedBars({ points, metric, tone, chosen, onChoose, planned, height }: { points: readonly ChartPoint[]; metric: Metric; tone: PaintName; chosen: string; onChoose: (id: string) => void; /** Points with a workout still to come. */ planned: readonly string[]; /** Tallest bar. */ height: number }) {
  const [box, measure] = useBox();
  const { ref, onLayout, seen } = useInView();
  const { large } = useThemeText();
  const grow = useGrow(1.5);
  const many = points.length > NARROW;
  const slot = box.w / points.length;
  const w = Math.round(Math.min(WIDEST, slot * (many ? 0.82 : 0.7)));
  const most = Math.max(1, ...points.map((point) => point.value));
  const best = points.reduce((top, point) => (point.value > top.value ? point : top), points[0]);
  const room = sp[28] * grow + (metric === 'minutes' ? sp[14] : 0);
  const years = many ? points.map((point, i) => (i === 0 || point.id.split('-')[0] !== points[i - 1].id.split('-')[0] ? point.id.split('-')[0].slice(1) : null)) : [];
  // Sixteen numbers in a row would be noise: the fullest month and the chosen one speak for the rest.
  const numberFor = (point: ChartPoint) => (!point.value || (many && point.id !== chosen && point.id !== best.id) ? '' : many || large ? barText(point.value) : numberText(point.value));
  return (
    <View ref={ref} onLayout={(event) => { measure(event); onLayout(); }} accessibilityRole="radiogroup" accessibilityLabel={metric === 'weight' ? 'Weight lifted, painted as bars' : 'Minutes, painted as bars'}>
      <View style={[styles.slots, { minHeight: height + room }]}>
        {box.w ? points.map((point, i) => {
          const here = point.id === chosen;
          return (
            <Tap key={point.id} accessibilityRole="radio" aria-checked={here} accessibilityState={{ checked: here }} onPress={() => onChoose(point.id)} style={styles.slot}
              accessibilityLabel={`${point.longLabel}: ${point.future ? (planned.includes(point.id) ? 'workout planned' : 'still to come') : point.value ? metricText(metric, point.value) : 'nothing written'}`}>
              <View style={[styles.plot, { height: height + room }]}>
                <Bar key={points.length} point={point} index={i} w={w} h={height} most={most} tone={tone} chosen={here} label={numberFor(point)} planned={point.future && planned.includes(point.id)} seen={seen} />
              </View>
              <PencilCircle on={here} seed={i + 3} spread={many ? 3 : 4} width={2} color={paint[tone].deep} style={styles.tick}>
                <Txt role="axis" color={here ? c.ink : c.pencil} align="center">{many ? point.label[0] : large ? point.label.replace(' ', '\n') : point.label}</Txt>
              </PencilCircle>
              {many ? <View style={styles.year}>{years[i] ? <Txt role="axis" color={c.pencil} style={styles.yearText}>{years[i]}</Txt> : null}</View> : null}
            </Tap>
          );
        }) : null}
      </View>
      {box.w ? (
        <View pointerEvents="none" style={[styles.ground, { top: height + room - sp[4] }]}>
          <Svg width={box.w} height={8}><InkDraw d={wobbleLine(box.w, 14, 1.3, 4)} color={c.pencil} width={1.8} on={seen} duration={700} /></Svg>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  slots: { flexDirection: 'row' },
  slot: { flex: 1, minWidth: 0, alignItems: 'center' },
  plot: { justifyContent: 'flex-end', alignItems: 'center' },
  bar: { justifyContent: 'flex-end', alignItems: 'center' },
  clip: { overflow: 'hidden' },
  rider: { position: 'absolute', bottom: sp[4], left: -sp[24], right: -sp[24], alignItems: 'center' },
  planned: { marginBottom: sp[4] },
  written: { alignItems: 'center' },
  number: { paddingHorizontal: sp[4] },
  snacks: { flexDirection: 'row', marginTop: -sp[2], marginBottom: -sp[2] },
  tick: { marginTop: sp[8], minWidth: sp[12] },
  year: { alignSelf: 'stretch', minHeight: sp[18], marginTop: sp[4] },
  yearText: { width: sp[60] },
  ground: { position: 'absolute', left: 0 },
});
