// Bars painted upward with one loaded brush, dry by the time it reaches the top. The number, pencilled in at first, is gone
// over in ink when the paint reaches it. Exercise snacks are a thin honey band laid on top.
import { memo, useEffect, useId, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { barText, metricText, type ChartPoint, type Metric } from '../core/history';
import { useInView } from '../core/inview';
import { numberText } from '../core/library';
import { useThemeText } from '../core/useFormApp';
import { c, DECIDED, Doodle, InkDraw, jitter, paint, PencilCircle, smooth, sp, Tap, Txt, useBox, useGrow, useMotion, wobbleLine, type PaintName, type Point } from './kit';
import { BRISTLES, dryStroke } from './ProgressPaint';

/** Room under the baseline for the foot of a stroke, and at the sides for the paint to wander. */
const FOOT = 10;
const LOOSE = 3;
const WIDEST = 48;
const NARROW = 9;
/** How far the snack band reaches down over the bar beneath it. */
const OVER = 4;

const upward = (h: number) => (along: number, across: number): Point => [LOOSE + across, BRISTLES + h - along];

const Stroke = memo(function Stroke({ w, h, seed, tone }: { w: number; h: number; seed: number; tone: PaintName }) {
  const id = `t08-wash-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const { mid, deep, wash } = paint[tone];
  const art = useMemo(() => dryStroke(h, w, seed, upward(h), FOOT), [w, h, seed]);
  return (
    <Svg width={w + LOOSE * 2} height={h + BRISTLES + FOOT}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={mid} stopOpacity={0.62} /><Stop offset="0.3" stopColor={mid} stopOpacity={0.78} /><Stop offset="1" stopColor={mid} stopOpacity={0.98} /></LinearGradient>
        <LinearGradient id={`${id}-edge`} gradientUnits="userSpaceOnUse" x1="0" y1={BRISTLES} x2="0" y2={BRISTLES + 46}><Stop offset="0" stopColor={deep} stopOpacity={0} /><Stop offset="1" stopColor={deep} stopOpacity={0.42} /></LinearGradient>
      </Defs>
      <Path d={art.body} fill={wash} />
      <Path d={art.body} fill={`url(#${id})`} />
      <Path d={art.hairs} fill="none" stroke={deep} strokeWidth={1.5} strokeOpacity={0.13} strokeLinecap="round" />
      <Path d={art.edges} fill="none" stroke={`url(#${id}-edge)`} strokeWidth={1.3} />
      <Path d={art.dry} fill="none" stroke={c.paper} strokeWidth={w < 24 ? 0.9 : 1.4} strokeOpacity={0.55} strokeLinecap="round" />
    </Svg>
  );
});

/** A second coat, brushed up over the chosen bar and ending where the first one did. */
function Coat({ w, h, seed, tone }: { w: number; h: number; seed: number; tone: PaintName }) {
  const { reduceMotion } = useMotion();
  const up = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => { up.value = reduceMotion ? 1 : withTiming(1, { duration: 420, easing: DECIDED }); }, [reduceMotion, up]);
  const rise = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * h }] }));
  const art = useMemo(() => dryStroke(h, w, seed, upward(h), FOOT), [w, h, seed]);
  return (
    <Reanimated.View style={[StyleSheet.absoluteFill, rise]}>
      <Svg width={w + LOOSE * 2} height={h + BRISTLES + FOOT}>
        <Path d={art.body} fill={paint[tone].deep} fillOpacity={0.56} />
        <Path d={art.dry} fill="none" stroke={c.paper} strokeWidth={w < 24 ? 0.8 : 1.3} strokeOpacity={0.3} strokeLinecap="round" />
      </Svg>
    </Reanimated.View>
  );
}

/** Exercise snacks: honey laid over the end of the bar, as deep as their minutes. */
function Band({ w, minutes, perMinute, seed }: { w: number; minutes: number; perMinute: number; seed: number }) {
  const tall = Math.max(5, minutes * perMinute);
  const { body, foot, dry } = useMemo(() => {
    const steps = Math.max(4, Math.round(w / 7));
    const across = (y: number, k: number, loose: number) => Array.from({ length: steps + 1 }, (_, i): Point => [LOOSE - 1 + ((w + 2) * i) / steps, y + jitter(seed + k, i) * loose]);
    const top = across(2, 1, 0.9);
    // It runs a little past the end of the bar, and its lower edge wanders where the honey ran.
    const low = across(2 + tall + OVER, 4, 1.1);
    const line = (t: number) => `M${LOOSE + w * t} ${3.4 + tall * 0.3}L${LOOSE + w * (t + 0.3)} ${3.2 + tall * 0.3}`;
    return { body: smooth([...top, ...low.slice().reverse()], true), foot: smooth(low), dry: tall > 8 ? `${line(0.12)}${line(0.56)}` : '' };
  }, [w, tall, seed]);
  return (
    <Svg width={w + LOOSE * 2} height={tall + OVER + 4}>
      <Path d={body} fill={paint.honey.mid} />
      <Path d={dry} fill="none" stroke={c.paper} strokeWidth={1.3} strokeOpacity={0.5} strokeLinecap="round" />
      <Path d={foot} fill="none" stroke={paint.honey.deep} strokeWidth={1} strokeOpacity={0.5} strokeLinecap="round" />
    </Svg>
  );
}

function Bar({ point, index, w, h, most, tone, chosen, label, planned, seen }: { point: ChartPoint; index: number; w: number; h: number; most: number; tone: PaintName; chosen: boolean; label: string; /** A workout is pencilled in for a day still to come. */ planned: boolean; seen: boolean }) {
  const { reduceMotion } = useMotion();
  // Beside workouts, snacks are a band on top; on their own they are the bar.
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
  const rise = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - level.value) * h + (level.value < 0.004 ? BRISTLES + FOOT : 0) }] }));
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
        {snackMinutes ? <View style={share > 0 ? styles.band : null}><Band w={w} minutes={snackMinutes} perMinute={h / most} seed={index * 3 + 7} /></View> : null}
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
  const room = sp[36] * grow + (metric === 'minutes' ? sp[6] : 0);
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
  rider: { position: 'absolute', bottom: 0, left: -sp[24], right: -sp[24], alignItems: 'center' },
  planned: { marginBottom: sp[4] },
  written: { alignItems: 'center' },
  number: { paddingHorizontal: sp[4], marginBottom: sp[8] },
  band: { marginBottom: -sp[6] },
  tick: { marginTop: sp[8], minWidth: sp[12] },
  year: { alignSelf: 'stretch', minHeight: sp[18], marginTop: sp[4] },
  yearText: { width: sp[60] },
  ground: { position: 'absolute', left: 0 },
});
