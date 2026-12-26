// The invitation: a deep summer border. A pale, hazy back row, a clear middle planted in drifts, and two large blooms
// close to the viewer at the edges, with grasses and seed heads between them. When the person's own plot takes over, the
// border sinks back into the ground, edges first.
import { memo, useEffect, useMemo, useState } from 'react';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { palettes, type FlowerKind } from '../tokens';
import { LeafArt, WildArt, type Wild, wildInk } from './foliage';
import { dots, noise, str, taper } from './geom';
import { HeadArt, type Aim } from './heads';
import { box, clamp, curveX, curveY, ease, point, tipTurn, type Curve } from './parts';
import { scene, tones } from './scenetokens';
import { gust, type Wind } from './wind';

const never = { reduceMotion: ReduceMotion.Never } as const;
/** across (share of width), height (share of the bed), head width (points on a 390 wide phone), kind, lean, open, facing (degrees), how much of the face we see */
type Bloom = readonly [number, number, number, FlowerKind, number, number, number, number];
const middle: readonly Bloom[] = [
  [0.035, 0.8, 74, 'bellflower', -4, 1, 0, 1], [0.135, 1, 84, 'sunflower', 5, 1, 34, 0.84], [0.225, 0.86, 72, 'bellflower', 3, 1, 1, 1], [0.315, 0.67, 46, 'poppy', -6, 0.4, 0, 1],
  [0.375, 0.6, 58, 'dahlia', -7, 1, -42, 0.76], [0.485, 0.5, 60, 'poppy', 4, 1, 0, 1], [0.59, 0.6, 42, 'poppy', 7, 0.4, 1, 1], [0.665, 0.66, 62, 'dahlia', 6, 1, 46, 0.8],
  [0.765, 0.84, 72, 'bellflower', -3, 1, 0, 1], [0.865, 0.97, 78, 'sunflower', -8, 1, -52, 0.74], [0.965, 0.78, 70, 'bellflower', 4, 1, 1, 1],
];
const front: readonly Bloom[] = [
  [0.225, 0.53, 66, 'tulip', -6, 1, 0, 1], [0.305, 0.42, 58, 'tulip', 4, 0.8, 1, 1], [0.405, 0.35, 54, 'dahlia', 6, 1, 28, 0.86], [0.505, 0.28, 44, 'sunflower', -5, 1, -30, 0.82],
  [0.6, 0.38, 60, 'tulip', -4, 1, 1, 1], [0.685, 0.47, 64, 'tulip', 6, 1, 0, 1], [0.775, 0.56, 70, 'poppy', 5, 1, 1, 1],
];
const close: readonly Bloom[] = [[0.02, 0.5, 148, 'dahlia', 6, 1, 52, 0.84], [0.985, 0.47, 142, 'poppy', -9, 1, 1, 1]];
/** across, height, kind, seed, spread. The dry and airy plants between the flowers. */
type Clump = readonly [number, number, Wild, number, number];
const between: readonly Clump[] = [[0.08, 0.62, 'blades', 3, 0.8], [0.27, 0.74, 'umbel', 5, 0.8], [0.44, 0.5, 'plume', 2, 0.9], [0.56, 0.52, 'pods', 7, 0.9], [0.72, 0.66, 'plume', 9, 0.8], [0.925, 0.6, 'blades', 11, 0.8]];
const nearer: readonly Clump[] = [[0.15, 0.4, 'blades', 6, 1], [0.35, 0.3, 'blades', 14, 1.1], [0.455, 0.34, 'umbel', 17, 1], [0.55, 0.26, 'blades', 21, 1.2], [0.66, 0.31, 'blades', 25, 1.1], [0.85, 0.42, 'blades', 28, 1]];
/** The hazy row: thin shapes in the colours of the flowers in front of them. */
const pale: readonly (readonly [number, number, Wild | 'spire', number, keyof typeof tones])[] = [
  [-0.01, 0.98, 'plume', 1, 'paleWarm'], [0.065, 0.9, 'spire', 2, 'paleBlue'], [0.11, 0.8, 'umbel', 3, 'umbelShade'], [0.185, 0.96, 'plume', 4, 'paleWarm'], [0.28, 0.82, 'spire', 6, 'paleBlue'], [0.32, 0.72, 'pods', 7, 'pale'],
  [0.41, 0.66, 'umbel', 8, 'umbelShade'], [0.47, 0.6, 'spire', 9, 'palePeach'], [0.54, 0.62, 'plume', 10, 'paleWarm'], [0.62, 0.7, 'umbel', 12, 'umbelShade'],
  [0.7, 0.8, 'spire', 13, 'paleBlue'], [0.75, 0.72, 'pods', 14, 'pale'], [0.81, 0.94, 'plume', 15, 'paleWarm'], [0.9, 0.84, 'umbel', 16, 'umbelShade'], [0.94, 0.92, 'spire', 17, 'paleBlue'], [1.01, 0.98, 'plume', 18, 'paleWarm'],
];
const curveFor = (i: number): Curve => ({ a: noise(i * 5 + 1) * 13, b: noise(i * 5 + 3) * 12, tip: noise(i * 5 + 4) * 11 });
const aimFor = ([, , , , , , toward, seen]: Bloom): Aim => ({ flip: toward === 1 ? -1 : 1, toward, seen });

type Life = Readonly<{ stage: SharedValue<number>; tuck: SharedValue<number>; wind: Wind }>;
/** How grown something is: it rises in its own time and sinks again when the border leaves, the edges first. */
function useGrown({ stage, tuck, wind }: Life, x: number, late: number, bend: number) {
  const wait = 0.42 * clamp(1 - Math.abs(x - 0.5) * 2, 0, 1);
  return useAnimatedStyle(() => {
    const t = clamp((stage.value - late) / 0.6, 0, 1), g = (1 - Math.pow(1 - t, 3)) * (1 - ease((tuck.value - wait) / 0.55));
    return { opacity: Math.min(1, g * 5), transform: [{ rotate: `${gust(wind, x, 0) * scene.lean * bend}deg` }, { scaleX: Math.max(0.001, 0.72 + 0.28 * g) }, { scaleY: Math.max(0.001, g) }] };
  }, [stage, tuck, wait, wind, x, late, bend]);
}
const lateFor = (x: number, from: number) => from + Math.abs(x - 0.5) * 0.2;

export const Welcome = memo(function Welcome({ width, height, groundY, windowHeight, shown, clear, wind, reduceMotion }: { width: number; height: number; groundY: number; windowHeight: number; shown: boolean; clear: boolean; wind: Wind; reduceMotion: boolean }) {
  const stage = useSharedValue(reduceMotion && shown ? 1 : 0), tuck = useSharedValue(shown ? 0 : 1), [kept, keep] = useState(shown);
  if (shown && !kept) keep(true);
  useEffect(() => {
    if (reduceMotion) { stage.value = shown ? 1 : 0; tuck.value = shown ? 0 : 1; }
    else if (shown) { if (tuck.value >= 1) stage.value = 0; tuck.value = 0; stage.value = withTiming(1, { duration: scene.bedRise, easing: Easing.linear, ...never }); }
    else tuck.value = withTiming(1, { duration: scene.bedTuck, easing: Easing.linear, ...never });
    if (shown) return undefined;
    const timer = setTimeout(() => keep(false), reduceMotion ? 0 : scene.bedTuck + 60);
    return () => clearTimeout(timer);
  }, [shown, reduceMotion, stage, tuck]);
  const life = useMemo<Life>(() => ({ stage, tuck, wind }), [stage, tuck, wind]);
  // The tallest heads stop short of the words above the free window.
  const room = clamp(Math.min(groundY * 0.5, height * 0.36, windowHeight - scene.wordGap), 130, 340);
  // On the way out it keeps the size it had, while the ground is already gliding to the plot.
  const [bed, setBed] = useState(room);
  if (shown && bed !== room) setBed(room);
  if (!kept) return null;
  const k = clamp((width / 390) * (bed / 300) * 1.04, 0.62, 1.25), shared = { width, bed, k, clear, life };
  const pick = <T,>(list: readonly T[], few: readonly number[]) => (clear ? few.map(i => list[i]!) : list);
  return <>
    {clear ? null : <Backdrop {...shared} />}
    {clear ? null : between.map((c, i) => <Tuft key={`g${i}`} spec={c} late={lateFor(c[0], 0.08)} {...shared} />)}
    {pick(middle, [1, 2, 5, 7, 9]).map((b, i) => <Stand key={`b${i}`} spec={b} i={i} late={lateFor(b[0], 0.1)} {...shared} />)}
    {clear ? null : nearer.map((c, i) => <Tuft key={`n${i}`} spec={c} late={lateFor(c[0], 0.16)} {...shared} />)}
    {pick(front, [1, 3, 5]).map((b, i) => <Stand key={`f${i}`} spec={b} i={i + 20} late={lateFor(b[0], 0.18)} {...shared} />)}
    {close.map((b, i) => <Stand key={`c${i}`} spec={b} i={i + 40} late={0.26} near {...shared} />)}
  </>;
});

type Shared = Readonly<{ width: number; bed: number; k: number; clear: boolean; life: Life }>;
/** The back row and the light lying over it, in three pieces so the breeze still travels through it. */
const Backdrop = memo(function Backdrop(shared: Shared) {
  return <>{[0, 1, 2].map(i => <Hazy key={i} part={i} {...shared} />)}<Glow {...shared} /></>;
});
const Hazy = memo(function Hazy({ part, width, bed, life }: Shared & { part: number }) {
  const x = 0.17 + part * 0.33, style = useGrown(life, x, 0, 0.6), wide = width * 0.52;
  const art = useMemo(() => pale.filter(([at]) => Math.min(2, Math.max(0, Math.floor(at * 3))) === part).map(([at, share, kind, seed, tone]) => {
    const tall = bed * share, color = tones[tone] as string;
    return <G key={seed} transform={`translate(${((at - x) * width).toFixed(1)} 0)`} opacity={0.82}>{kind === 'spire' ? <Spire tall={tall} seed={seed} color={color} /> : <WildArt kind={kind} tall={tall} seed={seed} spread={0.55} ink={{ stem: tones.pale, body: color, lit: kind === 'plume' ? tones.plumeLit : kind === 'umbel' ? tones.umbel : tones.bladeLit }} />}</G>;
  }), [bed, part, width, x]);
  return <Animated.View style={[point(x * width, 0), style]}><Svg style={box(-wide / 2, -bed - 10)} width={wide} height={bed + 14} viewBox={`${-wide / 2} ${-bed - 10} ${wide} ${bed + 14}`}>{art}</Svg></Animated.View>;
});
/** A distant flower spike: loose florets, full at the foot and thinning to a fine tip. */
const Spire = ({ tall, seed, color }: { tall: number; seed: number; color: string }) => {
  const lean = noise(seed) * 9, side = 9 + noise(seed + 3) * 3;
  const florets = (dx: number, h: number, s: number, from: number, to: number) => dots([...Array(Math.round((to - from) * 34))].map((_, i, all) => { const t = from + ((to - from) * i) / all.length, a = (i % 3) - 1; return [dx * (0.4 + t * 0.6) + lean * (0.5 + t * 0.5) + a * 3.6 * (1.1 - t) + noise(i * 3 + s) * 1.6, -h * (0.5 + 0.49 * t)] as const; }));
  const set = (from: number, to: number) => florets(0, tall, seed, from, to) + florets(side, tall * 0.78, seed + 40, from, to);
  return <><Path d={`M0 0Q0 ${-tall * 0.5} ${lean} ${-tall}M0 0Q${side * 0.4} ${-tall * 0.4} ${side + lean} ${-tall * 0.77}`} stroke={tones.pale} strokeWidth={1.4} fill="none" /><Path d={set(0, 0.5)} stroke={color} strokeWidth={4.6} strokeLinecap="round" /><Path d={set(0.5, 1)} stroke={color} strokeWidth={2.8} strokeLinecap="round" /></>;
};
const Glow = memo(function Glow({ width, bed, life }: Shared) {
  const { stage, tuck } = life, tall = bed * 0.94;
  const on = useAnimatedStyle(() => ({ opacity: ease(stage.value * 1.6) * (1 - ease(tuck.value * 1.6)) }), [stage, tuck]);
  return <Animated.View style={[point(0, -tall), on]}><Svg width={width} height={tall}>
    <Defs><LinearGradient id="bed-mist" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={tones.mist} stopOpacity={0} /><Stop offset="0.45" stopColor={tones.mist} stopOpacity={0.42} /><Stop offset="1" stopColor={tones.hillNear[1]} stopOpacity={0.9} /></LinearGradient></Defs>
    <Rect width={width} height={tall} fill="url(#bed-mist)" />
  </Svg></Animated.View>;
});

const Tuft = memo(function Tuft({ spec, late, width, bed, life }: Shared & { spec: Clump; late: number }) {
  const [x, share, kind, seed, spread] = spec, tall = bed * share, half = tall * 0.62, style = useGrown(life, x, late, 1.3);
  return <Animated.View style={[point(x * width, 0), style]}><Svg style={box(-half, -tall * 1.14)} width={half * 2} height={tall * 1.14 + 4} viewBox={`${-half} ${-tall * 1.14} ${half * 2} ${tall * 1.14 + 4}`}><WildArt kind={kind} tall={tall} seed={seed} spread={spread} ink={wildInk[kind]} /></Svg></Animated.View>;
});

const Stand = memo(function Stand({ spec, i, late, near = false, width, bed, k, clear, life }: Shared & { spec: Bloom; i: number; late: number; near?: boolean }) {
  const [x, share, head, kind, turn, open] = spec, palette = palettes[clear ? 'clear' : 'standard'], { stage, tuck, wind } = life, size = head * k * 0.92;
  const above = { sunflower: 0.42, bellflower: 0.98, poppy: 0.6, dahlia: 0.48, tulip: 0.72 }[kind] * (open < 0.5 ? 0.6 : 1), tall = Math.max(34, bed * share - size * above), curve = useMemo(() => curveFor(i), [i]);
  const rise = useGrown(life, x, late, near ? 0.6 : 0.8);
  const nod = useAnimatedStyle(() => { const g = ease((stage.value - late - 0.16) / 0.5) * (1 - ease(tuck.value / 0.7)); return { transform: [{ rotate: `${tipTurn(curve, tall) * 0.6 + turn + gust(wind, x, 0.16) * scene.lean * 1.3}deg` }, { scale: Math.max(0.001, 0.4 + 0.6 * g) }] }; }, [stage, tuck, wind, x, late, curve, tall, turn]);
  const stem = useMemo(() => {
    const n = near ? 3 : Math.max(2, Math.round(tall / 46)), leafSize = ({ sunflower: 0.66, bellflower: 0.66, poppy: 0.74, dahlia: 0.68, tulip: 1.22 }[kind]) * (open < 0.5 ? head * 1.5 : head) * k * (near ? 0.86 : 1);
    return <>
      <Path d={str(taper(curve, tall, (near ? 4.6 : 3.4) * k, (near ? 3 : 1.9) * k))} fill={clear ? palette.stem : tones.stem} />
      {clear ? null : <Path d={`M${-0.8 * k} 0C${curve.a - 0.8 * k} ${-tall * 0.33} ${curve.b - 0.5 * k} ${-tall * 0.67} ${curve.tip - 0.3 * k} ${-tall}`} stroke={tones.stemLit} strokeWidth={0.9 * k} fill="none" opacity={0.7} />}
      {[...Array(n)].map((_, l) => { const t = kind === 'tulip' ? 0.02 + (l / n) * 0.34 : 0.16 + (l / n) * 0.76, side = (l + i) % 2 ? 1 : -1, u = (leafSize * (1.08 - (l / n) * 0.4) * (1 + noise(l * 7 + i) * 0.1)) / 100; return <G key={l} transform={`translate(${curveX(curve, t)} ${-tall * curveY(t)}) scale(${side * u} ${u}) rotate(${kind === 'tulip' ? -84 + l * 13 + noise(l * 5 + i) * 9 : -26 + noise(l * 3 + i) * 16})`}><LeafArt kind={kind} palette={palette} fine={!clear} /></G>; })}
    </>;
  }, [clear, curve, head, i, k, kind, near, open, palette, tall]);
  const reach = Math.max(60, size * 1.16), pad = Math.max(74, size * 0.8), aim = aimFor(spec);
  return <Animated.View style={[point(x * width, 0), rise]}>
    <Svg style={box(-pad, -tall - 40)} width={pad * 2} height={tall + 50} viewBox={`${-pad} ${-tall - 40} ${pad * 2} ${tall + 50}`}>{stem}</Svg>
    <Animated.View style={[point(curve.tip, -tall), nod]}><Svg style={box(-reach, -reach * 1.2)} width={reach * 2} height={reach * 2} viewBox={`${-reach} ${-reach * 1.2} ${reach * 2} ${reach * 2}`}><G transform={`scale(${size / 100})`}><HeadArt kind={kind} open={open} palette={palette} fine={!clear} aim={aim} /></G></Svg></Animated.View>
  </Animated.View>;
});
