// One plant. The stem draws itself up along its own curve, leaves swing out of it one after another, the head opens
// last. The same plant stretches, gains leaves, opens and bends in the wind; it never swaps drawings.
import { memo, useEffect, useMemo, useState } from 'react';
import Animated, { Easing, ReduceMotion, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { G, Path } from 'react-native-svg';
import { motion, palettes, type FlowerKind } from '../tokens';
import { LeafArt, RootArt, SeedLeafArt, leafCuts } from './foliage';
import { noise } from './geom';
import { HeadLive, heads } from './heads';
import { box, clamp, curveX, curveY, ease, point, tipTurn, type Curve } from './parts';
import { scene } from './scenetokens';
import { CaneArt, DewArt, TieArt } from './things';
import { gust, patter, type Wind } from './wind';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const never = { reduceMotion: ReduceMotion.Never } as const;
const DRAWN = 200;
const MAX_LEAVES = 7;

/** Heads differ in size and in how much of the height they take. */
const headScale: Readonly<Record<FlowerKind, number>> = { sunflower: 1.2, bellflower: 0.92, poppy: 1.12, dahlia: 1.08, tulip: 0.98 };
const leafScale: Readonly<Record<FlowerKind, number>> = { sunflower: 0.62, bellflower: 0.62, poppy: 0.68, dahlia: 0.68, tulip: 0.92 };

export type PlantLook = Readonly<{ kind: FlowerKind; index: number; reach: number; head: number; rootDepth: number; leaves: number; bloom: number; canes: number; dew: number; clear: boolean; reduceMotion: boolean; across: number; wind: Wind; startDelay: number }>;

const curveOf = (index: number): Curve => ({ a: noise(index * 3 + 1) * 10, b: noise(index * 3 + 2) * 11, tip: noise(index * 3 + 5) * 9 });
/** Where leaf `i` of `count` sits on the stem. Tulip leaves start near the ground. */
function nodeOf(kind: FlowerKind, i: number, count: number): number {
  const lo = kind === 'tulip' ? 0.03 : 0.12, hi = kind === 'tulip' ? 0.62 : 0.84;
  return count <= 1 ? (lo + hi) / 2.4 : lo + ((hi - lo) * i) / (count - 1);
}
const go = (still: boolean, to: number, spring: { damping: number; stiffness: number; mass: number }, delay = 0) => (still ? to : delay ? withDelay(delay, withSpring(to, { ...spring, ...never })) : withSpring(to, { ...spring, ...never }));

type Stem = Readonly<{ grow: SharedValue<number>; tall: SharedValue<number>; curve: Curve }>;

const Leaf = memo(function Leaf({ kind, i, count, length, stem, across, wind, clear, reduceMotion, startDelay, seedLeaf }: { kind: FlowerKind; i: number; count: number; length: number; stem: Stem; across: number; wind: Wind; clear: boolean; reduceMotion: boolean; startDelay: number; seedLeaf?: boolean }) {
  const { grow, tall, curve } = stem, side = i % 2 ? 1 : -1, here = i < count, target = seedLeaf ? 0.16 : nodeOf(kind, Math.min(i, count - 1), count);
  const node = useSharedValue(target), out = useSharedValue(reduceMotion && here ? 1 : 0), size = useSharedValue(length), drawn = 44;
  useEffect(() => { node.value = go(reduceMotion, target, motion.settle); }, [target, reduceMotion, node]);
  useEffect(() => { size.value = go(reduceMotion, length, motion.settle); }, [length, reduceMotion, size]);
  useEffect(() => { out.value = go(reduceMotion, here ? 1 : 0, motion.leaf, here ? startDelay + (startDelay ? 0 : 0) : 0); }, [here, reduceMotion, startDelay, out]);
  const rest = kind === 'tulip' && !seedLeaf ? -66 + i * 2.5 : -30 - noise(i * 5 + count) * 9 + (i === 0 ? 8 : 0);
  const unfold = useAnimatedStyle(() => {
    const fold = out.value * clamp((grow.value - node.value + 0.04) / 0.16, 0, 1), k = (Math.max(0.001, fold) * size.value) / drawn;
    const blown = gust(wind, across, 0.1 + i * 0.02) * 9, drip = patter(wind, ((i * 37) % 10) / 10) * 16;
    return { transform: [
      { translateX: curveX(curve, node.value) }, { translateY: -tall.value * curveY(node.value) },
      { rotate: `${side * (rest - (1 - fold) * 58 + drip) + blown}deg` }, { scaleX: side * k }, { scaleY: k },
    ] };
  }, [curve, side, rest, across, wind, drawn, i]);
  const h = seedLeaf ? 48 : leafCuts[kind].tall, u = drawn / 100;
  return <Animated.View style={[point(0, 0), unfold]}><Svg style={box(-2 * u, (-h / 2) * u)} width={106 * u} height={h * u} viewBox={`-2 ${-h / 2} 106 ${h}`}>
    {seedLeaf ? <SeedLeafArt palette={palettes[clear ? 'clear' : 'standard']} /> : <LeafArt kind={kind} palette={palettes[clear ? 'clear' : 'standard']} fine={!clear} />}
  </Svg></Animated.View>;
});

const Cane = memo(function Cane({ n, tall, stem, clear, reduceMotion }: { n: number; tall: number; stem: Stem; clear: boolean; reduceMotion: boolean }) {
  const side = n % 2 ? -1 : 1, up = useSharedValue(reduceMotion ? 1 : 0), tie = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => { up.value = go(reduceMotion, 1, motion.leaf); tie.value = go(reduceMotion, 1, { damping: 8, stiffness: 160, mass: 0.6 }, 320); }, [reduceMotion, up, tie]);
  const rise = useAnimatedStyle(() => ({ transform: [{ translateX: side * 12 }, { rotate: `${side * 3.4}deg` }, { scaleY: Math.max(0.001, up.value) }] }), [side]);
  const { curve } = stem, at = n > 1 ? 0.34 : 0.56;
  const knot = useAnimatedStyle(() => ({ transform: [{ translateX: side * (12 + tall * at * 0.055) }, { translateY: -tall * at }, { scale: Math.max(0.001, tie.value) * (clear ? 1.25 : 1.1) }] }), [side, tall, at, clear]);
  return <><Animated.View style={[point(0, 0), rise]}><Svg style={box(-6, -tall - 6)} width={12} height={tall + 14} viewBox={`-6 ${-tall - 6} 12 ${tall + 14}`}><CaneArt tall={tall} /></Svg></Animated.View>
    <Animated.View style={[point(0, 0), knot]}><Svg style={box(-26, -18)} width={52} height={36} viewBox="-26 -18 52 36"><TieArt reach={-side * 12 + curveX(curve, at)} /></Svg></Animated.View></>;
});

const Dew = memo(function Dew({ n, stem, length, side, reduceMotion, late }: { n: number; stem: Stem; length: number; side: number; reduceMotion: boolean; late: number }) {
  const { grow, tall, curve } = stem, v = useSharedValue(reduceMotion ? 1 : 0), node = 0.2 + n * 0.17, r = n % 2 ? 2.6 : 3.4;
  useEffect(() => { v.value = go(reduceMotion, 1, { damping: 7, stiffness: 190, mass: 0.5 }, late); }, [late, reduceMotion, v]);
  const hang = useAnimatedStyle(() => ({ transform: [{ translateX: curveX(curve, node) + side * length * 0.62 }, { translateY: -tall.value * curveY(node) - length * 0.3 }, { scale: Math.max(0.001, v.value * ease((grow.value - 0.8) * 5)) }] }), [curve, node, side, length]);
  return <Animated.View style={[point(0, 0), hang]}><Svg style={box(-5, -5)} width={10} height={10} viewBox="-5 -5 10 10"><DewArt r={r} /></Svg></Animated.View>;
});

/** The plant and its roots, standing with its foot at the parent's origin. `alive` false tucks it back down. */
export const Plant = memo(function Plant({ alive, kind, index, reach, head, rootDepth, leaves, bloom, canes, dew, clear, reduceMotion, across, wind, startDelay }: PlantLook & { alive: boolean }) {
  const palette = palettes[clear ? 'clear' : 'standard'], curve = useMemo(() => curveOf(index), [index]);
  const wide = head * headScale[kind], spec = heads[kind], drawnWide = scene.head * headScale[kind];
  const stemTall = Math.max(22, reach - (spec.above * wide) / 100);
  const grow = useSharedValue(reduceMotion && alive ? 1 : 0), tall = useSharedValue(stemTall), open = useSharedValue(reduceMotion ? bloom : 0), size = useSharedValue(wide / drawnWide), depth = useSharedValue(rootDepth);
  const stem = useMemo<Stem>(() => ({ grow, tall, curve }), [grow, tall, curve]);
  const [born] = useState(startDelay);

  useEffect(() => {
    const to = alive ? 1 : 0;
    grow.value = reduceMotion ? to : alive ? withDelay(born, withTiming(1, { duration: motion.stem, easing: Easing.out(Easing.quad), ...never })) : withTiming(0, { duration: scene.tuck, easing: Easing.in(Easing.quad), ...never });
  }, [alive, reduceMotion, born, grow]);
  useEffect(() => { tall.value = go(reduceMotion, stemTall, { damping: 12, stiffness: 90, mass: 0.9 }); }, [stemTall, reduceMotion, tall]);
  useEffect(() => { size.value = go(reduceMotion, wide / drawnWide, motion.settle); }, [wide, drawnWide, reduceMotion, size]);
  useEffect(() => { depth.value = go(reduceMotion, rootDepth, { damping: 18, stiffness: 60, mass: 1 }); }, [rootDepth, reduceMotion, depth]);
  const [first, setFirst] = useState(true);
  useEffect(() => { open.value = go(reduceMotion, bloom, motion.petal, first ? born + motion.stem * 0.72 : 0); if (first) setFirst(false); /* the first opening waits for the stem */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bloom, reduceMotion, open]);

  const sway = useAnimatedStyle(() => ({ transform: [{ rotate: `${gust(wind, across, 0) * scene.lean}deg` }] }), [wind, across]);
  const draw = useAnimatedProps(() => ({ strokeDashoffset: DRAWN * 1.12 * (1 - grow.value) }), [grow]);
  const stretch = useAnimatedStyle(() => ({ transform: [{ scaleY: Math.max(0.001, tall.value / DRAWN) }], opacity: grow.value > 0.01 ? 1 : 0 }), [tall, grow]);
  const nod = spec.nod * (noise(index + 4) > 0 ? 1 : -1) + noise(index * 2) * 4;
  const carry = useAnimatedStyle(() => {
    const g = grow.value, blown = gust(wind, across, 0.16);
    return { transform: [
      { translateX: curveX(curve, g) }, { translateY: -tall.value * curveY(g) },
      { rotate: `${tipTurn(curve, tall.value) * 0.5 + nod + blown * scene.lean * 1.5}deg` },
      { scale: Math.max(0.001, size.value * (0.34 * ease(g * 6) + 0.66 * ease((g - 0.5) * 2))) },
    ] };
  }, [curve, nod, across, wind]);
  const dig = useAnimatedStyle(() => ({ transform: [{ scaleX: Math.max(0.001, grow.value * (0.55 + depth.value * 0.0062)) }, { scaleY: Math.max(0.001, (grow.value * depth.value) / 100) }] }), [grow, depth]);

  const [most, setMost] = useState(Math.min(MAX_LEAVES, leaves));
  if (leaves > most) setMost(Math.min(MAX_LEAVES, leaves));
  const length = leafScale[kind] * Math.min(head, Math.max(20, (stemTall / Math.max(3, leaves)) * 3.1));
  return <>
    <Animated.View style={[point(0, 0), dig]}><Svg style={box(-50, -6)} width={100} height={110} viewBox="-50 -6 100 110"><RootArt seed={index} palette={palette} fine={!clear} /></Svg></Animated.View>
    <Animated.View style={[point(0, 0), sway]}>
      {[...Array(canes)].map((_, n) => <Cane key={n} n={n} tall={Math.round(stemTall * (n ? 0.72 : 0.94))} stem={stem} clear={clear} reduceMotion={reduceMotion} />)}
      <Animated.View style={[point(0, 0), stretch]}><Svg style={box(-20, -DRAWN - 4)} width={40} height={DRAWN + 12} viewBox={`-20 ${-DRAWN - 4} 40 ${DRAWN + 12}`}>
        <G><AnimatedPath animatedProps={draw} d={`M0 5L0 0C${curve.a} ${-DRAWN * 0.33} ${curve.b} ${-DRAWN * 0.67} ${curve.tip} ${-DRAWN}`} stroke={palette.stem} strokeWidth={scene.stemWidth} strokeDasharray={[DRAWN * 1.12, DRAWN * 1.12]} fill="none" /></G>
      </Svg></Animated.View>
      {[0, 1].map(i => <Leaf key={`s${i}`} seedLeaf kind={kind} i={i} count={leaves === 0 ? 2 : 0} length={24} stem={stem} across={across} wind={wind} clear={clear} reduceMotion={reduceMotion} startDelay={0} />)}
      {[...Array(most)].map((_, i) => <Leaf key={i} kind={kind} i={i} count={leaves} length={length * (1 - (i / Math.max(6, most)) * 0.26)} stem={stem} across={across} wind={wind} clear={clear} reduceMotion={reduceMotion} startDelay={i * motion.leafStep} />)}
      <Animated.View style={[point(0, 0), carry]}><HeadLive kind={kind} size={drawnWide} open={open} clear={clear} /></Animated.View>
      {[...Array(dew)].map((_, n) => <Dew key={n} n={n} stem={stem} length={length || 24} side={n % 2 ? 1 : -1} reduceMotion={reduceMotion} late={500 + n * 90 + index * 40} />)}
    </Animated.View>
  </>;
});
