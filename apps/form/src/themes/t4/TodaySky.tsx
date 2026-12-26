// The view on Today is the person's own country: each far mountain is a week of lifting, as high as the weight in it, and
// this week's, on the right, is still rising. `SkyWeeks` is the way from the view to Progress.
import { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useDemo, useRoom } from '../t3t4-core/app';
import { rng } from '../t3t4-core/draw';
import { DAYS, grouped, type State } from '../t3t4-core/model';
import { breeze, Icon, pinePath, Press, Txt } from './kit';
import { keepProgressView } from './ProgressMemory';
import { c, motion, size, sp } from './tokens';

const WEEKS = 8;
const WEEK_MS = 7 * 86_400_000;
/** Kilograms lifted in each of the last weeks, this one last. */
const weeksOf = (state: State): number[] => Array.from({ length: WEEKS }, (_, i) => {
  const from = DAYS[0].ms - (WEEKS - 1 - i) * WEEK_MS;
  return state.history.reduce((sum, entry) => (entry.ms >= from && entry.ms < from + WEEK_MS ? sum + entry.kg : sum), 0);
});

/** A mountain standing on `ground`: its outline, and the side away from the sun. */
function mountain(x: number, ground: number, h: number, half: number, seed: number): { land: string; shade: string } {
  const next = rng(seed);
  const at = (across: number, up: number) => `${Math.round(x + half * across)} ${Math.round(ground - h * up)}`;
  const [a, b] = [0.06 + next() * 0.08, 0.05 + next() * 0.1];
  const right = `L${at(0.17 + b, 0.7)} L${at(0.38, 0.52 - a)} L${at(0.66, 0.2 + b)} L${at(1, 0)}`;
  return { land: `M${at(-1, 0)} L${at(-0.62, 0.2 + a)} L${at(-0.42, 0.38 + b)} L${at(-0.2, 0.74)} L${at(0, 1)} ${right} Z`, shade: `M${at(0, 1)} ${right} L${at(0.26, 0)} L${at(0.02, 0.36)} L${at(0.12, 0.66)} Z` };
}

type SkyProps = { width: number; height: number; dusk: boolean; /** Larger text needs the near hill to itself: no pine beside the words. */ bare: boolean };
/** `height` is what shows above the meadow; the land carries on a little below it. */
export function TodaySky({ width, height, dusk, bare }: SkyProps) {
  const { state, reduceMotion } = useDemo();
  const weeks = weeksOf(state);
  const total = height + sp[40];
  const ground = height * 0.83;
  const cell = width / WEEKS;
  const most = Math.max(1, ...weeks);
  const tall = Math.min(ground * 0.64, sp[72] + sp[40]);
  const range = weeks.map((kg, i) => ({ i, h: Math.max(4, (kg / most) * tall), ...mountain(cell * (i + 0.5), ground, Math.max(4, (kg / most) * tall), cell * (1.05 + (i % 3) * 0.12), i * 5 + 3) }));
  const now = range[WEEKS - 1];
  const past = range.slice(0, -1).sort((a, b) => b.h - a.h);
  const [high, low] = dusk ? [c.clayPale, c.dawn] : [c.dawn, c.day];
  const up = useSharedValue(reduceMotion ? 1 : 0);
  const grow = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => {
    up.value = reduceMotion ? 1 : withTiming(1, { duration: motion.drift, easing: breeze });
    grow.value = reduceMotion ? 1 : withDelay(motion.rise, withTiming(1, { duration: motion.drift * 1.6, easing: breeze }));
  }, [up, grow, reduceMotion]);
  const far = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * 26 }] }));
  const near = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * 44 }] }));
  const rising = useAnimatedStyle(() => ({ transform: [{ scaleY: 0.15 + grow.value * 0.85 }] }));
  const hill = `M0 ${height * 0.79} C${width * 0.2} ${height * 0.74} ${width * 0.42} ${height * 0.84} ${width * 0.62} ${height * 0.8} C${width * 0.78} ${height * 0.77} ${width * 0.9} ${height * 0.83} ${width} ${height * 0.81} L${width} ${total} L0 ${total} Z`;
  const pines = useMemo(() => [[0.045, 0.94, 0.42], [0.115, 0.98, 0.26], [0.43, 0.94, 0.2]].slice(0, bare ? 2 : 3).map(([x, foot, h]) => pinePath(width * x, height * foot, height > 150 ? height * h : height * h * 0.72)), [width, height, bare]);
  return (
    <View style={{ width, height: total, overflow: 'hidden' }}>
      <Svg width={width} height={total} style={StyleSheet.absoluteFill}>
        <Defs><LinearGradient id="t4today" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={high} /><Stop offset="1" stopColor={low} /></LinearGradient></Defs>
        <Rect width={width} height={total} fill="url(#t4today)" />
        <Circle cx={width * 0.89} cy={ground - tall * 0.98} r={tall * 0.36} fill={c.glow} opacity={0.8} /><Circle cx={width * 0.89} cy={ground - tall * 0.98} r={tall * 0.22} fill={c.sun} />
      </Svg>
      <Reanimated.View style={[StyleSheet.absoluteFill, far]}>
        <Svg width={width} height={total}><Rect y={ground - 1} width={width} height={total} fill={c.sage} />{past.map((one) => <Path key={one.i} d={one.land} fill={c.sage} />)}{past.map((one) => <Path key={`s${one.i}`} d={one.shade} fill={c.moss} opacity={0.5} />)}</Svg>
      </Reanimated.View>
      <Reanimated.View style={[s.now, { height: ground }, rising]}><Svg width={width} height={ground}><Path d={now.land} fill={c.ochre} /><Path d={now.shade} fill={c.ochreDeep} opacity={0.7} /></Svg></Reanimated.View>
      <Reanimated.View style={[StyleSheet.absoluteFill, near]}><Svg width={width} height={total}><Path d={hill} fill={c.moss} />{pines.map((d, i) => <Path key={i} d={d} fill={i === 1 ? c.fern : c.forest} />)}</Svg></Reanimated.View>
    </View>
  );
}

/** The words on the near hill. They say what the mountains are and open them in Progress. */
export function SkyWeeks() {
  const { state, act, go } = useDemo();
  const { fontScale } = useRoom();
  const weeks = weeksOf(state);
  const open = () => { keepProgressView(act, { range: 'month', metric: 'kg', area: 'all', picked: null }); go('progress'); };
  return (
    <Press onPress={open} label={`The mountains are your last ${WEEKS} weeks of lifting. ${grouped(weeks[WEEKS - 1])} kg so far this week. Opens Progress`} style={s.weeks}>
      <View style={s.words}><Txt role="strong" color={c.night}>{fontScale > 1.4 ? `Last ${WEEKS} weeks` : `Your last ${WEEKS} weeks`}</Txt><Icon name="chevron-right" size={18} color={c.night} /></View>
    </Press>
  );
}

const s = StyleSheet.create({
  now: { position: 'absolute', left: 0, right: 0, top: 0, transformOrigin: 'bottom' },
  weeks: { position: 'absolute', right: 0, bottom: -sp[8] }, words: { minHeight: size.touch, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'flex-end', gap: sp[4], paddingRight: size.gutter - sp[4], paddingLeft: sp[40], paddingBottom: sp[10] },
});
