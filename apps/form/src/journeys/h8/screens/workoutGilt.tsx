import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Reanimated, { Easing, ReduceMotion, cancelAnimation, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { useApp, useTheme } from '../app';
import type { Ornamental } from '../data/state';
import { placeLeaves } from '../parts/Ornament';
import { mix } from '../parts/paint';
import { base } from '../theme.tokens';
import { finishPage as s } from './workout.tokens';

type Metal = { light: string; high: string; low: string; shade: string; line: string };
const BOX = 200, MID = BOX / 2;
/** Each leaf is folded along its vein, so one half catches the light and the other turns from it. */
const half = (n: number, w: number) => `M0 0C${w} ${-n * 0.34} ${w * 0.92} ${-n * 0.72} 0 ${-n}Z`;
const LIGHT = -40;
const facing = (angle: number, m: Metal) => {
  const f = 0.5 + 0.5 * Math.cos((angle - LIGHT) * Math.PI / 180);
  return f > 0.62 ? mix(m.high, m.light, (f - 0.62) / 0.38) : f > 0.3 ? mix(m.low, m.high, (f - 0.3) / 0.32) : mix(m.shade, m.low, f / 0.3);
};
/** When the last leaf has opened, for anything that should follow the bloom. */
export const bloomed = (of: Ornamental) => 320 + of.done.reduce((a, b) => a + b, 0) * 82 + 420;

/** The finished ornament, stamped in gilt. Leaves unfurl set by set in the order they were done, then the light passes over them. */
export function Gilt({ of, size, label }: { of: Ornamental; size: number; label: string }) {
  const { calm, current } = useApp();
  const { composed, c } = useTheme();
  const m: Metal = composed ? s.gilt : s.petal;
  const leaves = placeLeaves(of.plan), step = 360 / of.plan.length;
  const done = leaves.filter(l => l.set < of.done[l.move]), end = bloomed(of);
  const sweep = useSharedValue(-0.3), core = useSharedValue(calm ? 1 : 0);
  useEffect(() => {
    if (calm || !current) { core.value = 1; sweep.value = -0.3; return undefined; }
    core.value = 0; core.value = withDelay(80, composed ? withTiming(1, { duration: 700, easing: Easing.bezier(0.2, 0.8, 0.2, 1), reduceMotion: ReduceMotion.Never }) : withSpring(1, { stiffness: 140, damping: 11, reduceMotion: ReduceMotion.Never }));
    sweep.value = -0.3;
    const pass = withTiming(1.3, { duration: 2100, easing: Easing.inOut(Easing.quad), reduceMotion: ReduceMotion.Never });
    sweep.value = withDelay(end, withRepeat(withSequence(pass, withDelay(4200, withTiming(-0.3, { duration: 0 }))), 3, false));
    return () => { cancelAnimation(core); cancelAnimation(sweep); };
  }, [calm, current, composed, end, core, sweep]);
  const heart = useAnimatedStyle(() => ({ transform: [{ scale: core.value }, { rotate: -50 * (1 - core.value) + 'deg' }] }));
  const outline = composed ? c.deepHi : c.chartFaint;
  return <View style={{ width: size, height: size }} accessible role="img" aria-label={label} pointerEvents="none">
    <Svg width={size} height={size} viewBox={`0 0 ${BOX} ${BOX}`} style={base.cover}><G x={MID} y={MID}>
      {leaves.filter(l => l.set >= of.done[l.move]).map(l => <G key={l.move + '-' + l.set} rotation={l.angle}><G y={-l.root}>
        <Path d={half(l.length, l.width)} fill="none" stroke={outline} strokeWidth={1.4} /><Path d={half(l.length, -l.width)} fill="none" stroke={outline} strokeWidth={1.4} /></G></G>)}
    </G></Svg>
    <Reanimated.View style={[base.cover, heart]}><Svg width={size} height={size} viewBox={`0 0 ${BOX} ${BOX}`}><G x={MID} y={MID}>
      {of.plan.map((count, i) => { const full = of.done[i] >= count, ink = full ? m.line : outline; return <G key={i} rotation={(i + 0.5) * step}>
        <Path d="M0 -20C-1 -36 5 -48 0 -62" stroke={ink} strokeWidth={1.7} fill="none" strokeLinecap="round" />
        <Path d="M0 -62C-7 -66 -15 -63 -15 -56C-15 -51 -9 -50 -8 -54M0 -62C7 -66 15 -63 15 -56C15 -51 9 -50 8 -54" stroke={ink} strokeWidth={1.5} fill="none" strokeLinecap="round" />
        <Path d="M0 -66C-4 -71 -3 -77 0 -82C3 -77 4 -71 0 -66Z" fill={ink} />
        <Circle cy={-88} r={2} fill={ink} /></G>; })}
      <Circle r={12.5} fill="none" stroke={m.line} strokeWidth={1.8} /><Circle r={16} fill="none" stroke={m.line} strokeWidth={0.8} /><Circle r={6} fill={m.line} />
    </G></Svg></Reanimated.View>
    {done.map((l, i) => <Petal key={l.move + '-' + l.set} angle={l.angle} length={l.length} width={l.width} root={l.root} size={size} metal={m} delay={320 + i * 82} sweep={sweep} />)}
  </View>;
}

function Petal({ angle, length, width, root, size, metal, delay, sweep }: { angle: number; length: number; width: number; root: number; size: number; metal: Metal; delay: number; sweep: SharedValue<number> }) {
  const { calm, current } = useApp();
  const { composed } = useTheme();
  const open = useSharedValue(calm ? 1 : 0), at = angle / 360;
  useEffect(() => {
    if (calm || !current) { open.value = 1; return undefined; }
    open.value = 0;
    open.value = withDelay(delay, composed ? withTiming(1, { duration: 780, easing: Easing.bezier(0.2, 0.9, 0.25, 1), reduceMotion: ReduceMotion.Never })
      : withSpring(1, { stiffness: 150, damping: 10, reduceMotion: ReduceMotion.Never }));
    return () => cancelAnimation(open);
  }, [calm, current, composed, delay, open]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: angle - 34 * (1 - open.value) + 'deg' }, { scale: 0.01 + 0.99 * open.value }] }));
  const glint = useAnimatedStyle(() => ({ opacity: 0.85 * Math.max(0, 1 - Math.abs(sweep.value - at) / 0.13) }));
  const right = facing(angle + 62, metal), left = facing(angle - 62, metal);
  const draw = (a: string, b: string) => <Svg width={size} height={size} viewBox={`0 0 ${BOX} ${BOX}`} style={base.cover}><G x={MID} y={MID - root}>
    <Path d={half(length, width)} fill={a} /><Path d={half(length, -width)} fill={b} /><Path d={`M0 -4V${-length * 0.86}`} stroke={metal.shade} strokeWidth={0.8} strokeLinecap="round" /></G></Svg>;
  return <Reanimated.View style={[base.cover, style]}>{draw(right, left)}
    <Reanimated.View style={[base.cover, glint]}>{draw(metal.light, mix(metal.light, metal.high, 0.5))}</Reanimated.View></Reanimated.View>;
}

const AnimatedPath = Reanimated.createAnimatedComponent(Path);
/** Two gilt rules that draw themselves round the cover, close at the spine and open at the fore edge. */
export function Frame() {
  const { calm } = useApp();
  const [box, measure] = useState({ width: 0, height: 0 });
  const { width: w, height: h } = box, f = s.frame;
  const shape = (inset: number) => { const a = Math.max(2, f.spine - inset / 2), b = f.open - inset, x = w - inset, y = h - inset, i = inset;
    return `M${i + a} ${i}H${x - b}Q${x} ${i} ${x} ${i + b}V${y - b}Q${x} ${y} ${x - b} ${y}H${i + a}Q${i} ${y} ${i} ${y - a}V${i + a}Q${i} ${i} ${i + a} ${i}Z`; };
  const round = (w + h) * 2;
  return <View pointerEvents="none" aria-hidden style={base.cover} onLayout={e => measure({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}>
    {w > 0 && <Svg width={w} height={h}><Rule d={shape(1)} round={round} width={f.outer} calm={calm} delay={0} /><Rule d={shape(1 + f.gap)} round={round} width={f.inner} calm={calm} delay={220} /></Svg>}
  </View>;
}
function Rule({ d, round, width, calm, delay }: { d: string; round: number; width: number; calm: boolean; delay: number }) {
  const drawn = useSharedValue(calm ? 1 : 0);
  useEffect(() => {
    if (calm) { drawn.value = 1; return undefined; }
    drawn.value = 0; drawn.value = withDelay(delay, withTiming(1, { duration: 1700, easing: Easing.bezier(0.4, 0, 0.2, 1), reduceMotion: ReduceMotion.Never }));
    return () => cancelAnimation(drawn);
  }, [calm, delay, drawn]);
  const props = useAnimatedProps(() => ({ strokeDashoffset: round * (1 - drawn.value) }));
  return <AnimatedPath animatedProps={props} d={d} fill="none" stroke={s.gilt.line} strokeWidth={width} strokeDasharray={[round, round]} />;
}
