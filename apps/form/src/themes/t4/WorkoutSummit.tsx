// The viewpoint at the end of a workout: ridges open out, the trail you walked draws itself up the hill, the flag goes up
// and the sun comes over. Ending early is a different view: you stand where you got to, in evening light, with the rest of
// the ridge ahead. Then the numbers, and a way to see it in History.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import Reanimated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';
import { useDemo } from '../t3t4-core/app';
import { smooth, type P } from '../t3t4-core/draw';
import { doneSetsOf, grouped, plural, sessionTotals, sessionWorkout, weekdayOf, type Entry } from '../t3t4-core/model';
import { TrailFigure } from './Figure';
import { breeze, pinePath, Press, ridgePath, SignButton, Txt } from './kit';
import { DrawnPath, Landmark } from './land';
import { c, size, sp } from './tokens';
import { useOutdoors } from './WorkoutLive';
import { stretchClip } from './WorkoutPoses';
import { Birds } from './WorkoutWorld';

const TITLES = ['You made it', 'Well done today', 'What a view'];
/** Finished workouts whose view has already opened. Coming back shows it as it was left, without counting again. */
const opened = new Set<number>();
export function WorkoutSummit() {
  const { state, act, go, reduceMotion } = useDemo();
  const out = useOutdoors();
  const session = state.session!;
  const [seen] = useState(() => opened.has(session.startedAt));
  const settled = seen || reduceMotion;
  useEffect(() => { opened.add(session.startedAt); }, [session.startedAt]);
  const totals = sessionTotals(state);
  const entry = state.history.find((row) => row.id === session.savedId);
  const minutes = entry?.minutes ?? 1;
  const panel = out.compact ? 224 : 240;
  const scene = out.large ? Math.min(400, out.body * 0.56) : out.body - panel;
  const early = totals.sets < totals.ofSets;
  const leave = (to: () => void) => { to(); act({ type: 'leave' }); };
  const line = early ? `${plural(totals.sets, 'set')} done and saved. The rest can wait.` : warmth(state.history, entry);
  const words = (
    <View style={s.words}>
      <Txt role="hero" accessibilityRole="header" accessibilityLiveRegion="polite">{early ? 'Good work today' : TITLES[totals.sets % TITLES.length]}</Txt>
      {out.large ? null : <Txt style={s.line}>{line}</Txt>}
    </View>
  );
  const numbers = (
    <View style={s.numbers}>
      <Counted settled={settled} to={totals.kg || totals.sets} label={totals.kg ? 'kg lifted' : 'sets done'} big />
      <View style={s.pair}>{totals.kg ? <Counted settled={settled} to={totals.sets} label={totals.sets === 1 ? 'set' : 'sets'} /> : null}<Counted settled={settled} to={minutes} label={minutes === 1 ? 'minute' : 'minutes'} /></View>
    </View>
  );
  const history = <SignButton label="See it in History" onPress={() => leave(() => go('history', session.savedId ?? undefined))} />;
  const today = <Press label="Back to Today" onPress={() => leave(() => go('today'))}><View style={s.today}><Txt role="button" color={c.onForest}>Back to Today</Txt></View></Press>;
  const done = sessionWorkout(state).items.map((row) => doneSetsOf(session, row).some(Boolean));
  const [w, h] = [out.width, scene + out.top];
  const view = early ? <Reached width={w} height={h} done={done} settled={settled} /> : <Viewpoint width={w} height={h} exercises={done.length} settled={settled} />;
  if (out.large) {
    return (
      <View testID="t4-workout" style={s.fill}>
        <ScrollView style={{ marginTop: -out.top }} contentContainerStyle={s.grow}><View pointerEvents="none">{view}</View><View pointerEvents="none" style={[s.over, { top: out.top }]}>{words}</View><View style={[s.ground, s.grow]}><Txt color={c.onForest}>{line}</Txt>{numbers}{today}</View></ScrollView>
        <View style={s.foot}>{history}</View>
      </View>
    );
  }
  return <View testID="t4-workout" style={s.fill}><View pointerEvents="none" style={{ marginTop: -out.top }}>{view}</View><View pointerEvents="none" style={s.over}>{words}</View><View style={[s.ground, s.fill]}>{numbers}<View style={s.ways}>{history}{today}</View></View></View>;
}

function warmth(history: readonly Entry[], entry: Entry | undefined): string {
  const before = history.find((row) => row.kind === 'workout' && row.id !== entry?.id && row.kg > 0);
  const more = entry && before ? entry.kg - before.kg : 0;
  if (before && more > 0) return `${grouped(more)} kg more than ${weekdayOf(before.ms)}. That’s real progress.`;
  return 'Every set done. Take a moment to enjoy it.';
}

/** Counts up once, then stays. The full number is always what a screen reader hears. */
function Counted({ to, label, big, settled }: { to: number; label: string; big?: boolean; settled: boolean }) {
  const [shown, setShown] = useState(settled ? to : 0);
  useEffect(() => {
    if (settled) { setShown(to); return undefined; }
    const began = performance.now() + (big ? 500 : 800);
    let frame = requestAnimationFrame(function tick(now) {
      const t = Math.min(1, Math.max(0, (now - began) / 1500));
      setShown(Math.round(to * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [to, big, settled]);
  return (
    <View accessible accessibilityLabel={`${grouped(to)} ${label}`} style={big ? s.big : s.small}>
      <Txt role={big ? 'figure' : 'number'} color={big ? c.sun : c.onForest}>{grouped(shown)}</Txt><Txt role={big ? 'strong' : 'body'} color={c.onForestSoft}>{label}</Txt>
    </View>
  );
}

type ViewProps = { width: number; /** Includes the space behind the status bar. */ height: number; /** Shown already: everything is in place from the start. */ settled: boolean };
/** 0 to 1 once, after a moment. */
function useOpening(settled: boolean, delay: number, duration: number): SharedValue<number> {
  const at = useSharedValue(settled ? 1 : 0);
  useEffect(() => { at.value = settled ? 1 : withDelay(delay, withTiming(1, { duration, easing: Easing.out(Easing.cubic) })); }, [settled, delay, duration, at]);
  return at;
}
/** The top. The peak carries the walker; the trail climbs to it past every place you were. */
function Viewpoint({ width: w, height: h, exercises, settled }: ViewProps & { exercises: number }) {
  const peak: P = [w * 0.7, h * 0.665];
  const walker = Math.min(h * 0.47, 222);
  const mark = markSize(h);
  const trail = useMemo((): P[] => [[-12, h * 0.95], [w * 0.16, h * 0.935], [w * 0.46, h * 0.955], [w * 0.78, h * 0.93], [w * 0.88, h * 0.875], [w * 0.62, h * 0.835], [w * 0.34, h * 0.81], [w * 0.3, h * 0.77], [w * 0.5, h * 0.735], [w * 0.62, h * 0.69]], [w, h]);
  const stops = useMemo(() => along(trail, Math.min(exercises, 7)), [trail, exercises]);
  const rise = useOpening(settled, 350, 2400);
  const flag = useOpening(settled, 900, 1300);
  const sun = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - rise.value) * h * 0.36 }, { scale: 0.8 + rise.value * 0.2 }] }), [h]);
  const low = useAnimatedStyle(() => ({ opacity: rise.value }));
  const before = useAnimatedStyle(() => ({ opacity: 1 - rise.value }));
  const hoist = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - flag.value) * 74 }] }));
  const pole: P = [Math.min(w - 40, peak[0] + walker * 0.3), peak[1]];
  return (
    <View style={{ width: w, height: h, overflow: 'hidden' }}>
      <Sky id="after" w={w} h={h} high={c.lakePale} low={c.dawn} />
      <Reanimated.View style={[StyleSheet.absoluteFill, before]}><Sky id="before" w={w} h={h} high={c.sage} low={c.clayPale} /></Reanimated.View>
      <Reanimated.View style={[{ position: 'absolute', left: peak[0] - GLOW / 2 - w * 0.06, top: h * 0.44 - GLOW / 2 }, sun]}><Sun id="wksummit" /></Reanimated.View>
      <Opening settled={settled} order={0} from={h * 0.3}><Svg width={w} height={h}><Path d={ridgePath(31, w, h * 0.16, h, 5, 0.5)} fill={c.mist} stroke={c.day} strokeWidth={2} transform={`translate(0 ${h * 0.5})`} /></Svg></Opening>
      <Opening settled={settled} order={1} from={h * 0.34}><Svg width={w} height={h}><Path d={ridgePath(8, w, h * 0.13, h, 4, 0.7)} fill={c.sage} stroke={c.glow} strokeWidth={2} transform={`translate(0 ${h * 0.58})`} /></Svg></Opening>
      <Reanimated.View style={[StyleSheet.absoluteFill, low]}><LowLight id="wklow" w={w} h={h} x={peak[0] - w * 0.06} y={h * 0.6} /></Reanimated.View>
      <Opening settled={settled} order={2} from={h * 0.3}><Svg width={w} height={h}><Path d={ridgePath(17, w, h * 0.1, h, 6, 0.9)} fill={c.moss} transform={`translate(0 ${h * 0.69})`} opacity={0.75} />{[0.06, 0.13, 0.22, 0.31, 0.93].map((x, i) => <Path key={x} d={pinePath(w * x, h * 0.81, h * (0.07 + (i % 3) * 0.02))} fill={c.fern} />)}</Svg></Opening>
      <Opening settled={settled} order={3} from={h * 0.24}>
        <Svg width={w} height={h}>
          <Path d={`M-4 ${h * 0.9} C${w * 0.12} ${h * 0.82} ${w * 0.2} ${h * 0.76} ${w * 0.34} ${h * 0.735} C${w * 0.48} ${h * 0.71} ${w * 0.5} ${peak[1] + 4} ${w * 0.58} ${peak[1] + 2} L${w * 0.86} ${peak[1] - 1} C${w * 0.92} ${h * 0.68} ${w * 0.94} ${h * 0.74} ${w + 4} ${h * 0.77} L${w + 4} ${h + 4} L-4 ${h + 4} Z`} fill={c.fern} />
          <Walked points={trail} settled={settled} />
        </Svg>
        {stops.map((stop, i) => <Opening settled={settled} key={i} order={i + 4} from={26} still><View style={{ position: 'absolute', left: stop.x - mark / 2, top: stop.y - mark * 0.9 }}><Landmark index={i} size={mark} /></View></Opening>)}
        <View style={{ position: 'absolute', left: pole[0] - 4, top: pole[1] - POLE + 2, height: POLE, width: FLAG, overflow: 'hidden' }}>
          <Svg width={FLAG} height={POLE} style={StyleSheet.absoluteFill}><Path d={`M4 3 L4 ${POLE}`} stroke={c.bark} strokeWidth={5} strokeLinecap="round" /></Svg>
          <Reanimated.View style={hoist}><Svg width={FLAG} height={36}><Path d="M6 4 C18 0 26 10 44 6 L38 17 L44 28 C28 32 18 22 6 27 Z" fill={c.clay} /></Svg></Reanimated.View>
        </View>
        <View style={{ position: 'absolute', left: peak[0] - walker * 0.52, top: peak[1] - walker * 0.935 }}><TrailFigure state="celebrate" size={walker} /></View>
      </Opening>
      {settled ? null : <Birds x={w * 0.42} y={h * 0.6} to={[w * 0.5, -h * 0.5]} />}
      <Front w={w} />
    </View>
  );
}
/** Ended early: you stand at the last place you reached, only what you did is marked, and the way on is there for another day. */
function Reached({ width: w, height: h, done, settled }: ViewProps & { done: readonly boolean[] }) {
  const here = Math.max(0, done.lastIndexOf(true));
  const x = w * Math.min(0.64, 0.3 + here * 0.09);
  const feet = h * 0.86;
  const walker = Math.min(h * 0.44, 208);
  const mark = markSize(h);
  const gap = Math.min(58, (x - mark * 1.7) / Math.max(1, here));
  const behind = useMemo((): P[] => [[-12, h * 0.915], [x * 0.5, h * 0.9], [x + walker * 0.08, h * 0.885]], [x, h, walker]);
  const ahead = useMemo((): P[] => [[x + walker * 0.16, h * 0.875], [w * 0.9, h * 0.815], [w * 0.95, h * 0.755], [w * 0.78, h * 0.68], [w * 0.88, h * 0.59], [w * 0.83, h * 0.5]], [x, w, h, walker]);
  const later = useMemo(() => along(ahead, done.length - here - 1, 0.3), [ahead, done.length, here]);
  const set = useOpening(settled, 350, 3200);
  const sun = useAnimatedStyle(() => ({ transform: [{ translateY: set.value * h * 0.12 }] }), [h]);
  const low = useAnimatedStyle(() => ({ opacity: set.value }));
  return (
    <View style={{ width: w, height: h, overflow: 'hidden' }}>
      <Sky id="evening" w={w} h={h} high={c.clayPale} low={c.dawn} />
      <Reanimated.View style={[{ position: 'absolute', left: w * 0.6 - GLOW / 2, top: h * 0.4 - GLOW / 2 }, sun]}><Sun id="wkset" /></Reanimated.View>
      <Opening settled={settled} order={0} from={h * 0.16}><Svg width={w} height={h}><Path d={ridgePath(31, w, h * 0.13, h, 5, 0.5)} fill={c.sage} stroke={c.glow} strokeWidth={2} transform={`translate(0 ${h * 0.56})`} /></Svg></Opening>
      <Reanimated.View style={[StyleSheet.absoluteFill, low]}><LowLight id="wklate" w={w} h={h} x={w * 0.6} y={h * 0.64} /></Reanimated.View>
      <Opening settled={settled} order={1} from={h * 0.2}>
        <Svg width={w} height={h}>
          <Path d={`M-4 ${h * 0.84} C${w * 0.2} ${h * 0.8} ${w * 0.34} ${h * 0.82} ${w * 0.5} ${h * 0.74} C${w * 0.62} ${h * 0.68} ${w * 0.7} ${h * 0.48} ${w * 0.82} ${h * 0.47} C${w * 0.92} ${h * 0.47} ${w * 0.95} ${h * 0.56} ${w + 4} ${h * 0.58} L${w + 4} ${h + 4} L-4 ${h + 4} Z`} fill={c.moss} stroke={c.dawn} strokeWidth={2} />
          <DrawnPath points={ahead} color={c.mist} width={5} dash />
        </Svg>
        {later.map((stop, i) => <View key={i} style={{ position: 'absolute', left: stop.x - mark / 2, top: stop.y - mark / 2 }}><Landmark index={here + 1 + i} size={mark} quiet /></View>)}
      </Opening>
      <Opening settled={settled} order={2} from={h * 0.2}>
        <Svg width={w} height={h}><Path d={`M-4 ${h * 0.84} C${w * 0.2} ${h * 0.815} ${x} ${h * 0.845} ${x + w * 0.1} ${h * 0.855} C${x + w * 0.24} ${h * 0.87} ${w * 0.96} ${h * 0.92} ${w + 4} ${h * 0.93} L${w + 4} ${h + 4} L-4 ${h + 4} Z`} fill={c.fern} /><Walked points={behind} settled={settled} /></Svg>
        <View style={{ position: 'absolute', left: x - walker * 0.43, top: feet - walker * 0.94 }}><TrailFigure clip={stretchClip} size={walker} /></View>
        {done.slice(0, here + 1).map((did, i) => <Opening settled={settled} key={i} order={i + 2} from={26} still><View style={{ position: 'absolute', left: x - mark * 1.15 - (here - i) * gap, top: h * 0.9 - mark / 2 }}><Landmark index={i} size={mark} quiet={!did} /></View></Opening>)}
      </Opening>
      <Front w={w} />
    </View>
  );
}
const markSize = (h: number) => (h < 400 ? 30 : 36);
const Walked = ({ points, settled }: { points: readonly P[]; settled: boolean }) => (settled ? <Path d={smooth(points, false)} stroke={c.dayDeep} strokeWidth={13} strokeLinecap="round" fill="none" /> : <DrawnPath points={points} color={c.dayDeep} width={13} delay={650} />);
/** The sun with a wide soft glow. */
const Sun = ({ id }: { id: string }) => <Svg width={GLOW} height={GLOW} viewBox="-120 -120 240 240"><Defs><RadialGradient id={id} cx="50%" cy="50%" r="50%"><Stop offset="0.25" stopColor={c.sun} stopOpacity={0.6} /><Stop offset="0.55" stopColor={c.dawn} stopOpacity={0.5} /><Stop offset="1" stopColor={c.glow} stopOpacity={0} /></RadialGradient></Defs><Circle r={120} fill={`url(#${id})`} /><Circle r={34} fill={c.sun} /></Svg>;
/** Light lying low along the ridges. */
const LowLight = ({ id, w, h, x, y }: { id: string; w: number; h: number; x: number; y: number }) => <Svg width={w} height={h}><Defs><RadialGradient id={id} cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor={c.glow} stopOpacity={0.95} /><Stop offset="1" stopColor={c.glow} stopOpacity={0} /></RadialGradient></Defs><Ellipse cx={x} cy={y} rx={w * 0.8} ry={h * 0.1} fill={`url(#${id})`} /></Svg>;
const Front = ({ w }: { w: number }) => <View style={s.crest}><Svg width={w} height={26}><Path d={`M0 12 C${w * 0.2} 2 ${w * 0.4} 6 ${w * 0.56} 14 C${w * 0.72} 22 ${w * 0.88} 8 ${w} 5 L${w} 27 L0 27 Z`} fill={c.pine} /></Svg></View>;
/** `count` places spaced evenly by distance along the trail, short of both ends. */
function along(trail: readonly P[], count: number, from = 0.12): { x: number; y: number }[] {
  const legs = trail.slice(1).map((to, i) => Math.hypot(to[0] - trail[i][0], to[1] - trail[i][1]));
  const total = legs.reduce((sum, leg) => sum + leg, 0);
  return Array.from({ length: count }, (_, i) => {
    let left = total * (count === 1 ? 0.5 : from + ((0.88 - from) * i) / (count - 1));
    let leg = 0;
    while (leg < legs.length - 1 && left > legs[leg]) { left -= legs[leg]; leg += 1; }
    const k = left / legs[leg]; const [a, b] = [trail[leg], trail[leg + 1]];
    return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k };
  });
}
const GLOW = 430;
const POLE = 106;
const FLAG = 48;
/** One layer of the view. Nearer layers come up later and from a little further down. */
function Opening({ order, from, still, settled, children }: { order: number; from: number; still?: boolean; settled: boolean; children: ReactNode }) {
  const up = useSharedValue(settled ? 1 : 0);
  useEffect(() => { up.value = settled ? 1 : withDelay(still ? 300 + order * 150 : (3 - order) * 130, withTiming(1, { duration: still ? 700 : 1500, easing: breeze })); }, [order, still, settled, up]);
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
