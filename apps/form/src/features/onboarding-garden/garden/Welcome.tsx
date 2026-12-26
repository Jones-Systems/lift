// The invitation: a generous border in full bloom, with large flowers leaning in from both edges. When the person's
// own plot takes over, the border tucks itself down and the big flowers lean back out of the picture.
import { memo, useEffect, useState } from 'react';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { G, Path } from 'react-native-svg';
import { palettes, type FlowerKind } from '../tokens';
import { Butterfly } from './air';
import { LeafArt } from './foliage';
import { noise } from './geom';
import { HeadArt } from './heads';
import { box, clamp, curveX, curveY, ease, point, tipTurn, type Curve } from './parts';
import { scene } from './scenetokens';
import { gust, type Wind } from './wind';

const never = { reduceMotion: ReduceMotion.Never } as const;
/** across (share of width), height (share of the bed), head width (points on a 390 wide phone), kind, turn */
type Bed = readonly [number, number, number, FlowerKind, number];
const back: readonly Bed[] = [
  [0.05, 1.0, 92, 'sunflower', 8], [0.2, 0.86, 70, 'bellflower', -3], [0.34, 0.62, 74, 'dahlia', -4], [0.47, 0.5, 66, 'tulip', 3], [0.6, 0.56, 72, 'poppy', 5],
  [0.73, 0.72, 78, 'dahlia', 4], [0.86, 0.9, 72, 'bellflower', 4], [0.985, 1.02, 88, 'sunflower', -9],
];
const front: readonly Bed[] = [
  [0.12, 0.62, 80, 'poppy', -5], [0.27, 0.42, 70, 'tulip', -5], [0.4, 0.31, 66, 'sunflower', 5], [0.535, 0.27, 60, 'dahlia', -6], [0.665, 0.34, 66, 'tulip', 6], [0.79, 0.46, 78, 'sunflower', -5], [0.91, 0.6, 84, 'poppy', 7],
];
const curveFor = (i: number): Curve => ({ a: noise(i * 5 + 1) * 12, b: noise(i * 5 + 3) * 12, tip: noise(i * 5 + 4) * 10 });

export const Welcome = memo(function Welcome({ width, height, groundY, windowHeight, shown, clear, wind, reduceMotion }: { width: number; height: number; groundY: number; windowHeight: number; shown: boolean; clear: boolean; wind: Wind; reduceMotion: boolean }) {
  const stage = useSharedValue(reduceMotion && shown ? 1 : 0), tuck = useSharedValue(shown ? 0 : 1), [kept, keep] = useState(shown);
  if (shown && !kept) keep(true);
  useEffect(() => {
    if (reduceMotion) { stage.value = shown ? 1 : 0; tuck.value = shown ? 0 : 1; }
    else if (shown) { if (tuck.value >= 1) stage.value = 0; tuck.value = 0; stage.value = withTiming(1, { duration: 1500, easing: Easing.linear, ...never }); }
    else tuck.value = withTiming(1, { duration: scene.bedTuck, easing: Easing.linear, ...never });
    if (shown) return undefined;
    const timer = setTimeout(() => keep(false), reduceMotion ? 0 : scene.bedTuck + 60);
    return () => clearTimeout(timer);
  }, [shown, reduceMotion, stage, tuck]);
  // The tallest heads stop short of the words above the free window.
  const room = clamp(Math.min(groundY * 0.5, height * 0.36, windowHeight - scene.wordGap), 130, 330);
  // On the way out it keeps the size it had, while the ground is already gliding to the plot.
  const [bed, setBed] = useState(room);
  if (shown && bed !== room) setBed(room);
  if (!kept) return null;
  const k = clamp((width / 390) * (bed / 300) * 1.04, 0.62, 1.25), some = (list: readonly Bed[], few: readonly number[]) => (clear ? few.map(i => list[i]!) : list);
  return <>
    {some(back, [0, 3, 5, 6]).map((b, i) => <Stand key={`b${i}`} spec={b} i={i} width={width} bed={bed} k={k} stage={stage} tuck={tuck} clear={clear} wind={wind} late={0.05 + Math.abs(b[0] - 0.5) * 0.4} />)}
    {some(front, [0, 2, 4, 6]).map((b, i) => <Stand key={`f${i}`} spec={b} i={i + 20} width={width} bed={bed} k={k} stage={stage} tuck={tuck} clear={clear} wind={wind} late={0.18 + Math.abs(b[0] - 0.5) * 0.4} />)}
    <Butterfly x={width * 0.44} y={-bed * 0.76} sort={0} scale={1.35 * k} across={0.44} wind={wind} away={!shown} reduceMotion={reduceMotion} />
    <Butterfly x={width * 0.63} y={-bed * 0.9} sort={1} scale={1.05 * k} across={0.63} wind={wind} away={!shown} reduceMotion={reduceMotion} />
  </>;
});

const Stand = memo(function Stand({ spec, i, width, bed, k, stage, tuck, clear, wind, late }: { spec: Bed; i: number; width: number; bed: number; k: number; stage: SharedValue<number>; tuck: SharedValue<number>; clear: boolean; wind: Wind; late: number }) {
  const [x, share, head, kind, turn] = spec, palette = palettes[clear ? 'clear' : 'standard'], tall = Math.max(34, bed * share - head * k * 0.5), curve = curveFor(i), size = head * k;
  const n = Math.max(2, Math.round(tall / 44)), leafSize = (kind === 'tulip' ? 0.92 : 0.66) * size;
  const grown = (v: number) => { 'worklet'; const t = clamp((v - late) / 0.62, 0, 1); return t >= 1 ? 1 : 1 - Math.pow(1 - t, 3) * Math.cos(t * 7); };
  // Leaving: the tall ones at the edges go first, so they never stand in front of the next question.
  const wait = 0.42 * clamp(1 - Math.abs(x - 0.5) * 2, 0, 1), left = (v: number) => { 'worklet'; return 1 - ease((v - wait) / 0.55); };
  const rise = useAnimatedStyle(() => { const g = grown(stage.value) * left(tuck.value); return { transform: [{ rotate: `${gust(wind, x, 0) * scene.lean * 0.8}deg` }, { scaleX: Math.max(0.001, 0.55 + 0.45 * g) }, { scaleY: Math.max(0.001, g) }] }; }, [stage, tuck, wait, wind, x, late]);
  const nod = useAnimatedStyle(() => { const g = ease((stage.value - late - 0.2) / 0.4) * left(tuck.value); return { transform: [{ rotate: `${tipTurn(curve, tall) * 0.6 + turn + gust(wind, x, 0.16) * scene.lean * 1.4}deg` }, { scale: Math.max(0.001, 0.3 + 0.7 * g + 0.12 * Math.sin(g * Math.PI)) }] }; }, [stage, tuck, wait, wind, x, late, curve.a, tall, turn]);
  const reach = Math.max(70, size * 1.2), pad = 60;
  return <Animated.View style={[point(x * width, 0), rise]}>
    <Svg style={box(-pad - 20, -tall - 40)} width={(pad + 20) * 2} height={tall + 50} viewBox={`${-pad - 20} ${-tall - 40} ${(pad + 20) * 2} ${tall + 50}`}>
      <Path d={`M0 2L0 0C${curve.a} ${-tall * 0.33} ${curve.b} ${-tall * 0.67} ${curve.tip} ${-tall}`} stroke={palette.stem} strokeWidth={5.4 * k} strokeLinecap="round" fill="none" />
      {[...Array(n)].map((_, l) => { const t = kind === 'tulip' ? 0.04 + (l / n) * 0.5 : 0.14 + (l / n) * 0.78, side = (l + i) % 2 ? 1 : -1, u = (leafSize * (1.05 - l * 0.07)) / 100; return <G key={l} transform={`translate(${curveX(curve, t)} ${-tall * curveY(t)}) scale(${side * u} ${u}) rotate(${kind === 'tulip' ? -64 : -28 + noise(l * 3 + i) * 12})`}><LeafArt kind={kind} palette={palette} fine={!clear} /></G>; })}
    </Svg>
    <Animated.View style={[point(curve.tip, -tall), nod]}><Svg style={box(-reach, -reach * 1.2)} width={reach * 2} height={reach * 2} viewBox={`${-reach} ${-reach * 1.2} ${reach * 2} ${reach * 2}`}><G transform={`scale(${size / 100})`}><HeadArt kind={kind} open={1} palette={palette} fine={!clear} /></G></Svg></Animated.View>
  </Animated.View>;
});
