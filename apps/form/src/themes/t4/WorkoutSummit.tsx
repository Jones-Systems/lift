// The viewpoint at the end of a workout: ridges open out, the trail you walked draws itself up the hill, the flag goes up
// and the sun comes over. Then the numbers, and a way to see it in your history.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import Reanimated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useDemo } from '../t3t4-core/app';
import type { P } from '../t3t4-core/draw';
import { grouped, plural, sessionTotals, sessionWorkout, weekdayOf, type Entry } from '../t3t4-core/model';
import { TrailFigure } from './Figure';
import { breeze, pinePath, Press, ridgePath, SignButton, Txt } from './kit';
import { DrawnPath, Landmark } from './land';
import { StatusBand } from './stage';
import { c, size, sp } from './tokens';
import { useOutdoors } from './WorkoutLive';
import { Birds } from './WorkoutWorld';

const TITLES = ['You made it', 'Well done today', 'What a view'];
export function WorkoutSummit() {
  const { state, act, go } = useDemo();
  const out = useOutdoors();
  const session = state.session!;
  const totals = sessionTotals(state);
  const entry = state.history.find((row) => row.id === session.savedId);
  const minutes = entry?.minutes ?? 1;
  const panel = out.compact ? 224 : 240;
  const scene = out.large ? Math.min(400, out.body * 0.62) : out.body - panel;
  const early = totals.sets < totals.ofSets;
  const leave = (to: () => void) => { to(); act({ type: 'leave' }); };
  const line = warmth(state.history, entry, early);
  const words = (
    <View style={s.words}>
      <Txt role="hero" accessibilityRole="header" accessibilityLiveRegion="polite">{early ? 'Good work today' : TITLES[totals.sets % TITLES.length]}</Txt>
      {out.large ? null : <Txt style={s.line}>{line}</Txt>}
    </View>
  );
  const numbers = (
    <View style={s.numbers}>
      <Counted to={totals.kg || totals.sets} label={totals.kg ? 'kg lifted' : 'sets done'} big />
      <View style={s.pair}>{totals.kg ? <Counted to={totals.sets} label={totals.sets === 1 ? 'set' : 'sets'} /> : null}<Counted to={minutes} label={minutes === 1 ? 'minute' : 'minutes'} /></View>
    </View>
  );
  const history = <SignButton label={out.large ? 'See it in history' : 'See it in your history'} onPress={() => leave(() => go('history', session.savedId ?? undefined))} />;
  const today = <Press label="Back to Today" onPress={() => leave(() => go('today'))}><View style={s.today}><Txt role="button" color={c.onForest}>Back to Today</Txt></View></Press>;
  const view = <View pointerEvents="none" style={{ marginTop: -out.top }}><Viewpoint width={out.width} height={scene + out.top} exercises={sessionWorkout(state).items.length} /></View>;
  if (out.large) {
    return (
      <View testID="t4-workout" style={s.fill}>
        <StatusBand color={c.lakePale} />
        <ScrollView contentContainerStyle={s.grow}>{view}<View pointerEvents="none" style={s.over}>{words}</View><View style={s.ground}><Txt color={c.onForest}>{line}</Txt>{numbers}{today}</View></ScrollView>
        <View style={s.foot}>{history}</View>
      </View>
    );
  }
  return <View testID="t4-workout" style={s.fill}>{view}<View pointerEvents="none" style={s.over}>{words}</View><View style={[s.ground, s.fill]}>{numbers}<View style={s.ways}>{history}{today}</View></View></View>;
}

function warmth(history: readonly Entry[], entry: Entry | undefined, early: boolean): string {
  const before = history.find((row) => row.kind === 'workout' && row.id !== entry?.id && row.kg > 0);
  const more = entry && before ? entry.kg - before.kg : 0;
  if (early) return 'Everything you did is saved.';
  if (before && more > 0) return `${grouped(more)} kg more than ${weekdayOf(before.ms)}. That’s real progress.`;
  return 'Every set done. Take a moment to enjoy it.';
}

/** Counts up once, then stays. The full number is always what a screen reader hears. */
function Counted({ to, label, big }: { to: number; label: string; big?: boolean }) {
  const { reduceMotion } = useDemo();
  const [shown, setShown] = useState(reduceMotion ? to : 0);
  useEffect(() => {
    if (reduceMotion) { setShown(to); return undefined; }
    const began = performance.now() + (big ? 500 : 800);
    let frame = requestAnimationFrame(function tick(now) {
      const t = Math.min(1, Math.max(0, (now - began) / 1500));
      setShown(Math.round(to * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [to, big, reduceMotion]);
  return (
    <View accessible accessibilityLabel={`${grouped(to)} ${label}`} style={big ? s.big : s.small}>
      <Txt role={big ? 'figure' : 'number'} color={big ? c.sun : c.onForest}>{grouped(shown)}</Txt><Txt role={big ? 'strong' : 'body'} color={c.onForestSoft}>{label}</Txt>
    </View>
  );
}

/** `height` includes the space behind the status bar. The peak carries the walker; the trail climbs to it. */
function Viewpoint({ width: w, height: h, exercises }: { width: number; height: number; exercises: number }) {
  const { reduceMotion } = useDemo();
  const peak: P = [w * 0.7, h * 0.665];
  const walker = Math.min(h * 0.47, 222);
  const trail = useMemo((): P[] => [[-12, h * 0.95], [w * 0.16, h * 0.93], [w * 0.46, h * 0.945], [w * 0.78, h * 0.925], [w * 0.86, h * 0.875], [w * 0.6, h * 0.845], [w * 0.34, h * 0.83], [w * 0.3, h * 0.785], [w * 0.5, h * 0.745], [w * 0.62, h * 0.69]], [w, h]);
  const stops = useMemo(() => along(trail, Math.min(exercises, 7)), [trail, exercises]);
  const rise = useSharedValue(reduceMotion ? 1 : 0);
  const flag = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => {
    if (reduceMotion) return;
    rise.value = withDelay(350, withTiming(1, { duration: 2400, easing: Easing.out(Easing.cubic) }));
    flag.value = withDelay(900, withTiming(1, { duration: 1300, easing: breeze }));
  }, [reduceMotion, rise, flag]);
  const sun = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - rise.value) * h * 0.36 }, { scale: 0.8 + rise.value * 0.2 }] }), [h]);
  const halo = useAnimatedStyle(() => ({ opacity: rise.value, transform: [{ scale: 0.45 + rise.value * 0.55 }] }));
  const light = useAnimatedStyle(() => ({ opacity: 1 - rise.value }));
  const hoist = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - flag.value) * 74 }] }));
  const pole: P = [Math.min(w - 40, peak[0] + walker * 0.3), peak[1]];
  return (
    <View style={{ width: w, height: h, overflow: 'hidden' }}>
      <Sky id="after" w={w} h={h} high={c.lakePale} low={c.dawn} />
      <Reanimated.View style={[StyleSheet.absoluteFill, light]}><Sky id="before" w={w} h={h} high={c.sage} low={c.clayPale} /></Reanimated.View>
      <Reanimated.View style={[{ position: 'absolute', left: peak[0] - RAY / 2 - w * 0.06, top: h * 0.44 - RAY / 2 }, sun]}>
        <Reanimated.View style={halo}><Svg width={RAY} height={RAY} viewBox="-100 -100 200 200">{[98, 76, 56].map((r) => <Circle key={r} r={r} fill={c.sun} opacity={0.13} />)}</Svg></Reanimated.View>
        <View style={StyleSheet.absoluteFill}><Svg width={RAY} height={RAY} viewBox="-100 -100 200 200"><Defs><RadialGradient id="wksummit" cx="50%" cy="50%" r="50%"><Stop offset="0.4" stopColor={c.glow} stopOpacity={0.9} /><Stop offset="1" stopColor={c.glow} stopOpacity={0} /></RadialGradient></Defs><Circle r={74} fill="url(#wksummit)" /><Circle r={36} fill={c.sun} /></Svg></View>
      </Reanimated.View>
      <Opening order={0} from={h * 0.3}><Svg width={w} height={h}><Path d={ridgePath(31, w, h * 0.16, h, 5, 0.5)} fill={c.mist} transform={`translate(0 ${h * 0.5})`} /></Svg></Opening>
      <Opening order={1} from={h * 0.34}><Svg width={w} height={h}><Path d={ridgePath(8, w, h * 0.13, h, 4, 0.7)} fill={c.sage} transform={`translate(0 ${h * 0.58})`} /></Svg></Opening>
      <Opening order={2} from={h * 0.3}><Svg width={w} height={h}><Path d={ridgePath(17, w, h * 0.1, h, 6, 0.9)} fill={c.moss} transform={`translate(0 ${h * 0.69})`} opacity={0.75} />{[0.06, 0.13, 0.22, 0.31, 0.93].map((x, i) => <Path key={x} d={pinePath(w * x, h * 0.81, h * (0.07 + (i % 3) * 0.02))} fill={c.fern} />)}</Svg></Opening>
      <Opening order={3} from={h * 0.24}>
        <Svg width={w} height={h}>
          <Path d={`M-4 ${h * 0.9} C${w * 0.12} ${h * 0.82} ${w * 0.2} ${h * 0.76} ${w * 0.34} ${h * 0.735} C${w * 0.48} ${h * 0.71} ${w * 0.5} ${peak[1] + 4} ${w * 0.58} ${peak[1] + 2} L${w * 0.86} ${peak[1] - 1} C${w * 0.92} ${h * 0.68} ${w * 0.94} ${h * 0.74} ${w + 4} ${h * 0.77} L${w + 4} ${h + 4} L-4 ${h + 4} Z`} fill={c.fern} />
          <DrawnPath points={trail} color={c.dayDeep} width={13} delay={650} />
        </Svg>
        {stops.map((stop, i) => <Opening key={i} order={i + 4} from={26} still><View style={{ position: 'absolute', left: stop.x - MARK / 2, top: stop.y - MARK * 0.9 }}><Landmark index={i} size={MARK} /></View></Opening>)}
        <View style={{ position: 'absolute', left: pole[0] - 4, top: pole[1] - POLE + 2, height: POLE, width: FLAG, overflow: 'hidden' }}>
          <Svg width={FLAG} height={POLE} style={StyleSheet.absoluteFill}><Path d={`M4 3 L4 ${POLE}`} stroke={c.bark} strokeWidth={5} strokeLinecap="round" /></Svg>
          <Reanimated.View style={hoist}><Svg width={FLAG} height={36}><Path d="M6 4 C18 0 26 10 44 6 L38 17 L44 28 C28 32 18 22 6 27 Z" fill={c.clay} /></Svg></Reanimated.View>
        </View>
        <View style={{ position: 'absolute', left: peak[0] - walker * 0.52, top: peak[1] - walker * 0.935 }}><TrailFigure state="celebrate" size={walker} /></View>
      </Opening>
      <Birds x={w * 0.42} y={h * 0.6} to={[w * 0.5, -h * 0.5]} />
      <View style={s.crest}><Svg width={w} height={26}><Path d={`M0 12 C${w * 0.2} 2 ${w * 0.4} 6 ${w * 0.56} 14 C${w * 0.72} 22 ${w * 0.88} 8 ${w} 5 L${w} 27 L0 27 Z`} fill={c.pine} /></Svg></View>
    </View>
  );
}
/** `count` places spaced evenly by distance along the trail, short of both ends. */
function along(trail: readonly P[], count: number): { x: number; y: number }[] {
  const legs = trail.slice(1).map((to, i) => Math.hypot(to[0] - trail[i][0], to[1] - trail[i][1]));
  const total = legs.reduce((sum, leg) => sum + leg, 0);
  return Array.from({ length: count }, (_, i) => {
    let left = total * (0.12 + (0.76 * i) / Math.max(1, count - 1));
    let leg = 0;
    while (leg < legs.length - 1 && left > legs[leg]) { left -= legs[leg]; leg += 1; }
    const k = left / legs[leg]; const [a, b] = [trail[leg], trail[leg + 1]];
    return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k };
  });
}
const RAY = 330;
const MARK = 36;
const POLE = 106;
const FLAG = 48;
/** One layer of the view. Nearer layers come up later and from a little further down. */
function Opening({ order, from, still, children }: { order: number; from: number; still?: boolean; children: ReactNode }) {
  const { reduceMotion } = useDemo();
  const up = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => { if (!reduceMotion) up.value = withDelay(still ? 300 + order * 150 : (3 - order) * 130, withTiming(1, { duration: still ? 700 : 1500, easing: breeze })); }, [order, still, reduceMotion, up]);
  const moved = useAnimatedStyle(() => ({ opacity: still ? Math.min(1, up.value * 4) : 1, transform: [{ translateY: (1 - up.value) * from }] }), [from, still]);
  return <Reanimated.View style={[StyleSheet.absoluteFill, moved]}>{children}</Reanimated.View>;
}
function Sky({ id, w, h, high, low }: { id: string; w: number; h: number; high: string; low: string }) {
  return <Svg width={w} height={h} style={StyleSheet.absoluteFill}><Defs><LinearGradient id={`wks-${id}`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={high} /><Stop offset="0.8" stopColor={low} /></LinearGradient></Defs><Rect width={w} height={h} fill={`url(#wks-${id})`} /></Svg>;
}

const s = StyleSheet.create({
  fill: { flex: 1 }, grow: { flexGrow: 1 }, over: { position: 'absolute', left: 0, right: 0, top: 0 },
  words: { paddingHorizontal: size.gutter, paddingTop: sp[10], gap: sp[4] }, line: { width: size.words, minWidth: sp[72] * 3 },
  ground: { backgroundColor: c.pine, paddingHorizontal: size.gutter, gap: sp[14], marginTop: -size.hair }, foot: { backgroundColor: c.pine, paddingHorizontal: size.gutter, paddingTop: sp[8], paddingBottom: sp[14] },
  numbers: { flexDirection: 'row', alignItems: 'flex-end', flexWrap: 'wrap', columnGap: sp[24], rowGap: sp[8] }, big: { flexGrow: 1 }, small: { flexDirection: 'row', alignItems: 'baseline', gap: sp[6] }, pair: { gap: sp[2] },
  ways: { gap: sp[6] }, today: { minHeight: size.touch, alignItems: 'center', justifyContent: 'center' }, crest: { position: 'absolute', left: 0, bottom: 0 },
});
