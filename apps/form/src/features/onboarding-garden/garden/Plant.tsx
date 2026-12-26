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
const dewSize = 4.4;
const MAX_LEAVES = 7;

/** Heads differ in size and in how much of the height they take. */
const headScale: Readonly<Record<FlowerKind, number>> = { sunflower: 1.2, bellflower: 0.92, poppy: 1.12, dahlia: 1.08, tulip: 0.98 };
const leafScale: Readonly<Record<FlowerKind, number>> = { sunflower: 0.62, bellflower: 0.62, poppy: 0.68, dahlia: 0.68, tulip: 0.92 };

export type PlantLook = Readonly<{ kind: FlowerKind; index: number; reach: number; head: number; roots: 1 | 2 | 3; leaves: number; bloom: number; canes: number; caneSide: 1 | -1; dew: number; clear: boolean; reduceMotion: boolean; across: number; wind: Wind; startDelay: number }>;

const curveOf = (index: number): Curve => ({ a: noise(index * 3 + 1) * 10, b: noise(index * 3 + 2) * 11, tip: noise(index * 3 + 5) * 9 });
/** Where leaf `i` of `count` sits on the stem. Tulip leaves start near the ground. */
function nodeOf(kind: FlowerKind, i: number, count: number): number {
  const lo = kind === 'tulip' ? 0.02 : 0.12, hi = kind === 'tulip' ? 0.36 : 0.84;
  return count <= 1 ? (lo + hi) / 2.4 : lo + ((hi - lo) * i) / (count - 1);
}
const go = (still: boolean, to: number, spring: { damping: number; stiffness: number; mass: number }, delay = 0) => (still ? to : delay ? withDelay(delay, withSpring(to, { ...spring, ...never })) : withSpring(to, { ...spring, ...never }));

type Stem = Readonly<{ grow: SharedValue<number>; tall: SharedValue<number>; worn: SharedValue<number>; curve: Curve }>;

const Leaf = memo(function Leaf({ kind, i, count, length, stem, across, wind, clear, reduceMotion, startDelay, seedLeaf, dew, late }: { kind: FlowerKind; i: number; count: number; length: number; stem: Stem; across: number; wind: Wind; clear: boolean; reduceMotion: boolean; startDelay: number; seedLeaf?: boolean; dew?: boolean; late?: number }) {
  const { grow, tall, worn, curve } = stem, side = i % 2 ? 1 : -1, here = i < count, target = seedLeaf ? 0.16 : nodeOf(kind, Math.min(i, count - 1), count);
  const node = useSharedValue(target), out = useSharedValue(reduceMotion && here ? 1 : 0), size = useSharedValue(length), drawn = 44;
  useEffect(() => { node.value = go(reduceMotion, target, motion.settle); }, [target, reduceMotion, node]);
  useEffect(() => { size.value = go(reduceMotion, length, motion.settle); }, [length, reduceMotion, size]);
  useEffect(() => { out.value = go(reduceMotion, here ? 1 : 0, motion.leaf, here ? startDelay + (startDelay ? 0 : 0) : 0); }, [here, reduceMotion, startDelay, out]);
  const rest = kind === 'tulip' && !seedLeaf ? -(count <= 1 ? 62 : 38 + (40 * i) / (count - 1)) : -30 - noise(i * 5 + count) * 9 + (i === 0 ? 8 : 0);
  const unfold = useAnimatedStyle(() => {
    const fold = out.value * worn.value * clamp((grow.value - node.value + 0.04) / 0.16, 0, 1), k = (Math.max(0.001, fold) * size.value) / drawn;
    const blown = gust(wind, across, 0.1 + i * 0.02) * 9, drip = patter(wind, ((i * 37) % 10) / 10) * 16;
    return { transform: [
      { translateX: curveX(curve, node.value) }, { translateY: -tall.value * curveY(node.value) },
      { rotate: `${side * (rest - (1 - fold) * 58 + drip) + blown}deg` }, { scaleX: side * k }, { scaleY: k },
    ] };
  }, [curve, side, rest, across, wind, drawn, i]);
  const h = seedLeaf ? 48 : leafCuts[kind].tall, u = drawn / 100;
  return <Animated.View style={[point(0, 0), unfold]}><Svg style={box(-2 * u, (-h / 2) * u)} width={106 * u} height={h * u} viewBox={`-2 ${-h / 2} 106 ${h}`}>
    {seedLeaf ? <SeedLeafArt palette={palettes[clear ? 'clear' : 'standard']} /> : <LeafArt kind={kind} palette={palettes[clear ? 'clear' : 'standard']} fine={!clear} />}
  </Svg>{dew && here ? <Bead x={drawn * 0.74} late={late ?? 0} reduceMotion={reduceMotion} /> : null}</Animated.View>;
});

/** One set of roots, spreading out from the foot of the stem. */
const Roots = memo(function Roots({ set, shown, seed, clear, reduceMotion }: { set: 0 | 1 | 2; shown: boolean; seed: number; clear: boolean; reduceMotion: boolean }) {
  const v = useSharedValue(reduceMotion && shown ? 1 : 0), flip = noise(seed * 7 + 2) > 0 ? 1 : -1;
  useEffect(() => { v.value = go(reduceMotion, shown ? 1 : 0, { damping: 17, stiffness: 70, mass: 1 }, shown ? set * 160 : 0); }, [shown, set, reduceMotion, v]);
  const spread = useAnimatedStyle(() => ({ opacity: v.value < 0.02 ? 0 : 1, transform: [{ scaleX: flip * Math.max(0.001, v.value) }, { scaleY: Math.min(1, 0.3 + 0.7 * v.value) }] }), [flip]);
  return <Animated.View style={[point(0, 0), spread]}><Svg style={box(-50, -6)} width={100} height={30} viewBox="-50 -6 100 30"><RootArt set={set} palette={palettes[clear ? 'clear' : 'standard']} /></Svg></Animated.View>;
});

const Cane = memo(function Cane({ side, tall, reduceMotion }: { side: 1 | -1; tall: number; reduceMotion: boolean }) {
  const off = 14, up = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => { up.value = go(reduceMotion, 1, motion.leaf); }, [reduceMotion, up]);
  const rise = useAnimatedStyle(() => ({ transform: [{ translateX: side * off }, { rotate: `${side * 1.6}deg` }, { scaleY: Math.max(0.001, up.value) }] }), [side]);
  return <Animated.View style={[point(0, 0), rise]}><Svg style={box(-6, -tall - 6)} width={12} height={tall + 14} viewBox={`-6 ${-tall - 6} 12 ${tall + 14}`}><CaneArt tall={tall} /></Svg></Animated.View>;
});
const Tie = memo(function Tie({ n, side, tall, curve, clear, reduceMotion }: { n: number; side: 1 | -1; tall: number; curve: Curve; clear: boolean; reduceMotion: boolean }) {
  const at = n ? 0.36 : 0.6, stemX = curveX(curve, at), caneX = side * (14 + tall * at * 0.028), v = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => { v.value = go(reduceMotion, 1, { damping: 8, stiffness: 160, mass: 0.6 }, 320); }, [reduceMotion, v]);
  const knot = useAnimatedStyle(() => ({ transform: [{ translateX: (stemX + caneX) / 2 }, { translateY: -tall * at }, { scale: Math.max(0.001, v.value) * (clear ? 1.15 : 1) }] }), [stemX, caneX, tall, at, clear]);
  return <Animated.View style={[point(0, 0), knot]}><Svg style={box(-22, -12)} width={44} height={32} viewBox="-22 -12 44 32"><TieArt half={Math.abs(caneX - stemX) / 2} /></Svg></Animated.View>;
});

/** A bead of dew near a leaf's tip. It belongs to the leaf, so it moves when the leaf does. */
const Bead = memo(function Bead({ x, late, reduceMotion }: { x: number; late: number; reduceMotion: boolean }) {
  const v = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => { v.value = go(reduceMotion, 1, { damping: 7, stiffness: 190, mass: 0.5 }, late); }, [late, reduceMotion, v]);
  const land = useAnimatedStyle(() => ({ transform: [{ scale: Math.max(0.001, v.value) }] }), [v]);
  return <Animated.View style={[point(x, -1), land]}><Svg style={box(-7, -7)} width={14} height={14} viewBox="-7 -7 14 14"><DewArt r={dewSize} /></Svg></Animated.View>;
});

/** The plant and its roots, standing with its foot at the parent's origin. `alive` false tucks it back down. */
export const Plant = memo(function Plant({ alive, kind: wanted, index, reach, head, roots, leaves, bloom, canes, caneSide, dew, clear, reduceMotion, across, wind, startDelay }: PlantLook & { alive: boolean }) {
  // When the goal behind this spot changes, the head and leaves fold to the stem, change, and open again.
  const [kind, setKind] = useState(wanted), worn = useSharedValue(1);
  if (reduceMotion && kind !== wanted) setKind(wanted);
  useEffect(() => {
    if (kind === wanted) { worn.value = go(reduceMotion, 1, motion.petal); return undefined; }
    worn.value = withTiming(0, { duration: scene.change, easing: Easing.in(Easing.quad), ...never });
    const timer = setTimeout(() => setKind(wanted), scene.change);
    return () => clearTimeout(timer);
  }, [kind, wanted, reduceMotion, worn]);
  const palette = palettes[clear ? 'clear' : 'standard'], curve = useMemo(() => curveOf(index), [index]);
  const wide = head * headScale[kind], spec = heads[kind], drawnWide = scene.head * headScale[kind];
  const stemTall = Math.max(22, reach - (spec.above * wide) / 100);
  const grow = useSharedValue(reduceMotion && alive ? 1 : 0), tall = useSharedValue(stemTall), open = useSharedValue(reduceMotion ? bloom : 0), size = useSharedValue(wide / drawnWide);
  const stem = useMemo<Stem>(() => ({ grow, tall, worn, curve }), [grow, tall, worn, curve]);
  const [born] = useState(startDelay);

  useEffect(() => {
    const to = alive ? 1 : 0;
    grow.value = reduceMotion ? to : alive ? withDelay(born, withTiming(1, { duration: motion.stem, easing: Easing.out(Easing.quad), ...never })) : withTiming(0, { duration: scene.tuck, easing: Easing.in(Easing.quad), ...never });
  }, [alive, reduceMotion, born, grow]);
  useEffect(() => { tall.value = go(reduceMotion, stemTall, { damping: 12, stiffness: 90, mass: 0.9 }); }, [stemTall, reduceMotion, tall]);
  useEffect(() => { size.value = go(reduceMotion, wide / drawnWide, motion.settle); }, [wide, drawnWide, reduceMotion, size]);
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
      { scale: Math.max(0.001, size.value * (0.2 + 0.8 * worn.value) * (0.34 * ease(g * 6) + 0.66 * ease((g - 0.5) * 2))) },
    ] };
  }, [curve, nod, across, wind]);

  const [most, setMost] = useState(Math.min(MAX_LEAVES, leaves));
  if (leaves > most) setMost(Math.min(MAX_LEAVES, leaves));
  const length = leafScale[kind] * Math.min(head, Math.max(20, (stemTall / Math.max(3, leaves)) * 3.1));
  return <>
    {([0, 1, 2] as const).map(set => <Roots key={set} set={set} shown={alive && roots > set} seed={index} clear={clear} reduceMotion={reduceMotion} />)}
    <Animated.View style={[point(0, 0), sway]}>
      {[0, 1].map(i => <Leaf key={`s${i}`} seedLeaf kind={kind} i={i} count={leaves === 0 ? 2 : 0} length={24} stem={stem} across={across} wind={wind} clear={clear} reduceMotion={reduceMotion} startDelay={0} dew={dew > 0} late={700 + i * 120} />)}
      {[...Array(most)].map((_, i) => <Leaf key={i} kind={kind} i={i} count={leaves} length={length * (1 - (i / Math.max(6, most)) * 0.26)} stem={stem} across={across} wind={wind} clear={clear} reduceMotion={reduceMotion} startDelay={i * motion.leafStep} dew={dew > 0 && i % (dew > 1 ? 2 : 3) === index % 2} late={620 + i * 90 + index * 50} />)}
      {[...Array(canes)].map((_, n) => <Cane key={n} side={n ? (caneSide === 1 ? -1 : 1) : caneSide} tall={Math.round(stemTall * (n ? 0.66 : 0.92))} reduceMotion={reduceMotion} />)}
      <Animated.View style={[point(0, 0), stretch]}><Svg style={box(-20, -DRAWN - 4)} width={40} height={DRAWN + 12} viewBox={`-20 ${-DRAWN - 4} 40 ${DRAWN + 12}`}>
        <G><AnimatedPath animatedProps={draw} d={`M0 5L0 0C${curve.a} ${-DRAWN * 0.33} ${curve.b} ${-DRAWN * 0.67} ${curve.tip} ${-DRAWN}`} stroke={palette.stem} strokeWidth={scene.stemWidth} strokeDasharray={[DRAWN * 1.12, DRAWN * 1.12]} fill="none" /></G>
      </Svg></Animated.View>
      {[...Array(canes)].map((_, n) => <Tie key={n} n={n} side={n ? (caneSide === 1 ? -1 : 1) : caneSide} tall={Math.round(stemTall * 0.92)} curve={curve} clear={clear} reduceMotion={reduceMotion} />)}
      <Animated.View style={[point(0, 0), carry]}><HeadLive kind={kind} size={drawnWide} open={open} clear={clear} /></Animated.View>
    </Animated.View>
  </>;
});
