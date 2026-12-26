// One plant. The stem draws itself up along its own curve, leaves swing out of it one after another, the head opens
// last. The same plant stretches, gains leaves, opens and bends in the wind; it never swaps drawings.
import { memo, useEffect, useMemo, useState } from 'react';
import Animated, { Easing, ReduceMotion, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { G, Path } from 'react-native-svg';
import { motion, palettes, type FlowerKind } from '../tokens';
import { LeafArt, RootArt, SeedLeafArt, leafCuts } from './foliage';
import { noise } from './geom';
import { HeadLive, aimOf, heads } from './heads';
import { box, clamp, curveX, curveY, ease, point, tipTurn, type Curve } from './parts';
import { scene, springs, tones } from './scenetokens';
import { ButterflyBody, ButterflyWing, CaneArt, DewArt, TieArt } from './things';
import { gust, patter, type Wind } from './wind';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const never = { reduceMotion: ReduceMotion.Never } as const;
const DRAWN = 200;
const dewSize = 1.5;
const MAX_LEAVES = 7;

/** Heads differ in size and in how much of the height they take. */
const headScale: Readonly<Record<FlowerKind, number>> = { sunflower: 1.2, bellflower: 0.92, poppy: 1.12, dahlia: 1.08, tulip: 0.98 };
const leafScale: Readonly<Record<FlowerKind, number>> = { sunflower: 0.62, bellflower: 0.62, poppy: 0.68, dahlia: 0.68, tulip: 0.86 };

export type PlantLook = Readonly<{ kind: FlowerKind; index: number; reach: number; head: number; roots: 1 | 2 | 3; leaves: number; bloom: number; canes: number; caneSide: 1 | -1; dew: number; /** A butterfly resting on this flower: 0 or 1 picks its colours. */ guest: 0 | 1 | null; clear: boolean; reduceMotion: boolean; across: number; wind: Wind; startDelay: number }>;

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
  useEffect(() => { node.value = go(reduceMotion, target, springs.move); }, [target, reduceMotion, node]);
  useEffect(() => { size.value = go(reduceMotion, length, springs.move); }, [length, reduceMotion, size]);
  useEffect(() => { out.value = go(reduceMotion, here ? 1 : 0, springs.leaf, here ? startDelay : 0); }, [here, reduceMotion, startDelay, out]);
  const rest = kind === 'tulip' && !seedLeaf ? -(count <= 1 ? 62 : 38 + (40 * i) / (count - 1)) : -30 - noise(i * 5 + count) * 9 + (i === 0 ? 8 : 0);
  const unfold = useAnimatedStyle(() => {
    // A leaf lengthens first, held close to the stem, and only then opens to its full breadth.
    const fold = out.value * worn.value * clamp((grow.value - node.value + 0.04) / 0.3, 0, 1), k = size.value / drawn, long = Math.max(0.001, fold * (1.7 - 0.7 * fold)), broad = Math.max(0.001, fold * (0.35 + 0.65 * fold));
    const blown = gust(wind, across, 0.1 + i * 0.02) * 7, drip = patter(wind, ((i * 37) % 10) / 10) * 9;
    return { transform: [
      { translateX: curveX(curve, node.value) }, { translateY: -tall.value * curveY(node.value) },
      { rotate: `${side * (rest - (1 - fold) * 46 + drip) + blown}deg` }, { scaleX: side * k * long }, { scaleY: k * broad },
    ] };
  }, [curve, side, rest, across, wind, drawn, i]);
  const h = seedLeaf ? 34 : leafCuts[kind].tall, u = drawn / 100;
  return <Animated.View style={[point(0, 0), unfold]}><Svg style={box(-2 * u, (-h / 2) * u)} width={106 * u} height={h * u} viewBox={`-2 ${-h / 2} 106 ${h}`}>
    {seedLeaf ? <SeedLeafArt palette={palettes[clear ? 'clear' : 'standard']} fine={!clear} /> : <LeafArt kind={kind} palette={palettes[clear ? 'clear' : 'standard']} fine={!clear} />}
  </Svg>{dew && here ? <Bead x={drawn * 0.62} late={late ?? 0} reduceMotion={reduceMotion} /> : null}</Animated.View>;
});

/** One set of roots, spreading out from the foot of the stem. */
const Roots = memo(function Roots({ set, shown, seed, clear, reduceMotion }: { set: 0 | 1 | 2; shown: boolean; seed: number; clear: boolean; reduceMotion: boolean }) {
  const v = useSharedValue(reduceMotion && shown ? 1 : 0), flip = noise(seed * 7 + 2) > 0 ? 1 : -1;
  useEffect(() => { v.value = go(reduceMotion, shown ? 1 : 0, springs.grow, shown ? set * 160 : 0); }, [shown, set, reduceMotion, v]);
  const spread = useAnimatedStyle(() => ({ opacity: v.value < 0.02 ? 0 : 1, transform: [{ scaleX: flip * Math.max(0.001, v.value) }, { scaleY: Math.min(1, 0.3 + 0.7 * v.value) }] }), [flip]);
  return <Animated.View style={[point(0, 0), spread]}><Svg style={box(-50, -6)} width={100} height={30} viewBox="-50 -6 100 30"><RootArt set={set} palette={palettes[clear ? 'clear' : 'standard']} /></Svg></Animated.View>;
});

/** Canes stand in pairs either side of the stem, each further pair a step outwards and a step shorter, so each can be counted. */
const caneOff = (n: number) => 12 + Math.floor(n / 2) * 8.5;
const caneTall = (stem: number, n: number) => Math.round(Math.max(26, stem * Math.max(0.34, 0.9 - n * 0.11)));
const Cane = memo(function Cane({ n, side, tall, reduceMotion }: { n: number; side: 1 | -1; tall: number; reduceMotion: boolean }) {
  const off = caneOff(n), up = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => { up.value = go(reduceMotion, 1, springs.grow, n * 90); }, [n, reduceMotion, up]);
  const rise = useAnimatedStyle(() => ({ transform: [{ translateX: side * off }, { rotate: `${side * 1.4}deg` }, { scaleY: Math.max(0.001, up.value) }] }), [side, off]);
  return <Animated.View style={[point(0, 0), rise]}><Svg style={box(-6, -tall - 6)} width={12} height={tall + 14} viewBox={`-6 ${-tall - 6} 12 ${tall + 14}`}><CaneArt tall={tall} /></Svg></Animated.View>;
});
/** The twine that holds each cane, tied low enough to sit on it. */
const Tie = memo(function Tie({ n, side, tall, curve, clear, reduceMotion }: { n: number; side: 1 | -1; tall: number; curve: Curve; clear: boolean; reduceMotion: boolean }) {
  const cane = caneTall(tall, n), high = cane * (n < 2 ? 0.66 : 0.8), at = clamp(high / tall, 0.08, 0.9), stemX = curveX(curve, at), caneX = side * (caneOff(n) + high * 0.0244), v = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => { v.value = reduceMotion ? 1 : withDelay(460 + n * 90, withTiming(1, { duration: 360, easing: Easing.out(Easing.quad), ...never })); }, [n, reduceMotion, v]);
  const half = Math.abs(caneX - stemX) / 2, wide = half + 8;
  const knot = useAnimatedStyle(() => ({ opacity: v.value, transform: [{ translateX: (stemX + caneX) / 2 }, { translateY: -tall * curveY(at) }, { scaleX: 0.7 + 0.3 * v.value }] }), [stemX, caneX, tall, at]);
  return <Animated.View style={[point(0, 0), knot]}><Svg style={box(-wide, -8)} width={wide * 2} height={18} viewBox={`${-wide} -8 ${wide * 2} 18`}><G transform={clear ? 'scale(1 1.3)' : undefined}><TieArt half={half} /></G></Svg></Animated.View>;
});

/** A small butterfly resting on the flower. It drifts in, settles, and slowly parts and closes its wings. */
const Guest = memo(function Guest({ sort, open, above, wind, across, reduceMotion }: { sort: 0 | 1; open: SharedValue<number>; above: number; wind: Wind; across: number; reduceMotion: boolean }) {
  const come = useSharedValue(reduceMotion ? 1 : 0), way = sort ? -1 : 1;
  useEffect(() => { come.value = reduceMotion ? 1 : withDelay(260, withTiming(1, { duration: 1700, easing: Easing.out(Easing.cubic), ...never })); }, [come, reduceMotion]);
  const rest = useAnimatedStyle(() => { const away = 1 - come.value; return { opacity: Math.min(1, come.value * 4), transform: [
    { translateX: way * (3 + away * 58) }, { translateY: -above * (0.66 + 0.24 * Math.min(1, Math.max(0, (open.value - 0.4) / 0.6))) - away * 34 - Math.sin(away * 9) * 5 }, { rotate: `${way * (10 + away * 14)}deg` }, { scaleX: way * 0.86 }, { scaleY: 0.86 },
  ] }; }, [above, way]);
  const wings = useAnimatedStyle(() => { const busy = Math.min(1, (1 - come.value) * 2.4 + Math.abs(gust(wind, across, 0.2)) * 0.5); return { transform: [{ scaleX: 1 - busy * (0.32 + 0.3 * Math.sin(come.value * 60 + gust(wind, across, 0.2) * 16)) }] }; }, [wind, across]);
  return <Animated.View style={[point(0, 0), rest]}><Animated.View style={[point(0, 0), wings]}><Svg style={box(-12, -20)} width={26} height={24} viewBox="-12 -20 26 24"><ButterflyWing sort={sort} /></Svg></Animated.View><Svg style={box(-12, -20)} width={26} height={24} viewBox="-12 -20 26 24"><ButterflyBody /></Svg></Animated.View>;
});

/** A glint of dew on a leaf. It belongs to the leaf, so it moves when the leaf does. */
const Bead = memo(function Bead({ x, late, reduceMotion }: { x: number; late: number; reduceMotion: boolean }) {
  const v = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => { v.value = reduceMotion ? 1 : withDelay(late, withTiming(1, { duration: 420, easing: Easing.out(Easing.quad), ...never })); }, [late, reduceMotion, v]);
  const land = useAnimatedStyle(() => ({ opacity: v.value }), [v]);
  return <Animated.View style={[point(x, -2), land]}><Svg style={box(-3, -3)} width={6} height={6} viewBox="-3 -3 6 6"><DewArt r={dewSize} /></Svg></Animated.View>;
});

/** The plant and its roots, standing with its foot at the parent's origin. `alive` false tucks it back down. */
export const Plant = memo(function Plant({ alive, kind: wanted, index, reach, head, roots, leaves, bloom, canes, caneSide, dew, guest, clear, reduceMotion, across, wind, startDelay }: PlantLook & { alive: boolean }) {
  // When the goal behind this spot changes, the head and leaves fold to the stem, change, and open again.
  const [kind, setKind] = useState(wanted), worn = useSharedValue(1);
  if (reduceMotion && kind !== wanted) setKind(wanted);
  useEffect(() => {
    if (kind === wanted) { worn.value = go(reduceMotion, 1, springs.open); return undefined; }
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
    grow.value = reduceMotion ? to : alive ? withDelay(born, withTiming(1, { duration: motion.stem, easing: Easing.out(Easing.cubic), ...never })) : withTiming(0, { duration: scene.tuck, easing: Easing.in(Easing.quad), ...never });
  }, [alive, reduceMotion, born, grow]);
  useEffect(() => { tall.value = go(reduceMotion, stemTall, springs.grow); }, [stemTall, reduceMotion, tall]);
  useEffect(() => { size.value = go(reduceMotion, wide / drawnWide, springs.move); }, [wide, drawnWide, reduceMotion, size]);
  const [first, setFirst] = useState(true);
  useEffect(() => { open.value = go(reduceMotion, bloom, springs.open, first ? born + motion.stem * 0.72 : 0); if (first) setFirst(false); /* the first opening waits for the stem */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bloom, reduceMotion, open]);

  const sway = useAnimatedStyle(() => ({ transform: [{ rotate: `${gust(wind, across, 0) * scene.lean}deg` }] }), [wind, across]);
  // The stem is thicker at its foot: two more strokes run with the first and stop part of the way up.
  const draw = useAnimatedProps(() => ({ strokeDashoffset: DRAWN * 1.12 * (1 - grow.value) }), [grow]);
  const drawFoot = useAnimatedProps(() => ({ strokeDashoffset: DRAWN * 1.12 * (1 - Math.min(0.34, grow.value)) }), [grow]);
  const drawMiddle = useAnimatedProps(() => ({ strokeDashoffset: DRAWN * 1.12 * (1 - Math.min(0.66, grow.value)) }), [grow]);
  const stretch = useAnimatedStyle(() => ({ transform: [{ scaleY: Math.max(0.001, tall.value / DRAWN) }], opacity: grow.value > 0.01 ? 1 : 0 }), [tall, grow]);
  const aim = useMemo(() => aimOf(index + 2), [index]), nod = spec.nod * (noise(index + 4) > 0 ? 1 : -1) + noise(index * 2) * 6;
  const carry = useAnimatedStyle(() => {
    const g = grow.value, blown = gust(wind, across, 0.16);
    return { transform: [
      { translateX: curveX(curve, g) }, { translateY: -tall.value * curveY(g) },
      { rotate: `${tipTurn(curve, tall.value) * 0.5 + nod + blown * scene.lean * 1.5}deg` },
      { scale: Math.max(0.001, size.value * (0.2 + 0.8 * worn.value) * (0.34 * ease(g * 6) + 0.66 * ease((g - 0.5) * 2))) },
    ] };
  }, [curve, nod, across, wind]);

  const line = `M0 5L0 0C${curve.a} ${-DRAWN * 0.33} ${curve.b} ${-DRAWN * 0.67} ${curve.tip} ${-DRAWN}`;
  const [most, setMost] = useState(Math.min(MAX_LEAVES, leaves));
  if (leaves > most) setMost(Math.min(MAX_LEAVES, leaves));
  const length = leafScale[kind] * Math.min(head, Math.max(20, (stemTall / Math.max(3, leaves)) * 3.1));
  return <>
    {([0, 1, 2] as const).map(set => <Roots key={set} set={set} shown={alive && roots > set} seed={index} clear={clear} reduceMotion={reduceMotion} />)}
    <Animated.View style={[point(0, 0), sway]}>
      {[0, 1].map(i => <Leaf key={`s${i}`} seedLeaf kind={kind} i={i} count={leaves === 0 ? 2 : 0} length={24} stem={stem} across={across} wind={wind} clear={clear} reduceMotion={reduceMotion} startDelay={0} dew={dew > 0} late={700 + i * 120} />)}
      {[...Array(most)].map((_, i) => <Leaf key={i} kind={kind} i={i} count={leaves} length={length * (1 - (i / Math.max(6, most)) * 0.26)} stem={stem} across={across} wind={wind} clear={clear} reduceMotion={reduceMotion} startDelay={i * motion.leafStep} dew={dew > 0 && i % (dew > 1 ? 2 : 3) === index % 2} late={620 + i * 90 + index * 50} />)}
      {[...Array(canes)].map((_, n) => <Cane key={n} n={n} side={n % 2 ? (caneSide === 1 ? -1 : 1) : caneSide} tall={caneTall(stemTall, n)} reduceMotion={reduceMotion} />)}
      <Animated.View style={[point(0, 0), stretch]}><Svg style={box(-20, -DRAWN - 4)} width={40} height={DRAWN + 12} viewBox={`-20 ${-DRAWN - 4} 40 ${DRAWN + 12}`}>
        <AnimatedPath animatedProps={drawFoot} d={line} stroke={clear ? palette.stem : tones.stem} strokeWidth={clear ? 5 : scene.stemFoot} strokeDasharray={[DRAWN * 1.12, DRAWN * 1.12]} fill="none" />
        {clear ? null : <AnimatedPath animatedProps={drawMiddle} d={line} stroke={tones.stem} strokeWidth={(scene.stemFoot + scene.stemNeck) / 2} strokeDasharray={[DRAWN * 1.12, DRAWN * 1.12]} strokeLinecap="round" fill="none" />}
        <AnimatedPath animatedProps={draw} d={line} stroke={clear ? palette.stem : tones.stem} strokeWidth={clear ? 4.4 : scene.stemNeck} strokeDasharray={[DRAWN * 1.12, DRAWN * 1.12]} strokeLinecap="round" fill="none" />
      </Svg></Animated.View>
      {[...Array(canes)].map((_, n) => <Tie key={n} n={n} side={n % 2 ? (caneSide === 1 ? -1 : 1) : caneSide} tall={stemTall} curve={curve} clear={clear} reduceMotion={reduceMotion} />)}
      <Animated.View style={[point(0, 0), carry]}><HeadLive kind={kind} size={drawnWide} open={open} clear={clear} aim={aim} />{guest === null ? null : <Guest sort={guest} open={open} above={(spec.above * drawnWide) / 100} wind={wind} across={across} reduceMotion={reduceMotion} />}</Animated.View>
    </Animated.View>
  </>;
});
