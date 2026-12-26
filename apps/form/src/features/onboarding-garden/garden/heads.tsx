// The five flower heads, drawn the way a botanical print would: uneven petals, light on their edges and shade at their
// base. Each is a few layers with three poses (closed bud, half open, full bloom), so the same drawing serves a moving
// plant, a still mark and the welcome border. Units: 100 is one head width; the origin is the tip of the stem.
import { memo, useMemo, type ReactElement } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Defs, G, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';
import { palettes, type FlowerKind, type GardenPalette } from '../tokens';
import { bow, dots, noise, petal, place, seated, seats, smooth, str, type Shape } from './geom';
import { box, point } from './parts';
import { petals, tones, type PetalInk } from './scenetokens';

/** Turn (degrees), width and height of a layer. */
type Pose = readonly [number, number, number];
export type Ink = PetalInk & Readonly<{ id: string; stem: string; sepal: string; sepalLit: string; fine: boolean }>;
type Layer = Readonly<{ id: string; pivot: readonly [number, number]; poses: readonly [Pose, Pose, Pose]; /** How far this layer stands forward of the flower's back, for heads that turn. */ depth?: number; draw: (ink: Ink) => ReactElement }>;
export type HeadSpec = Readonly<{
  /** left, top, width, height around the stem tip */
  box: readonly [number, number, number, number];
  /** How far the open flower reaches above the stem tip. */
  above: number;
  /** Natural nod of the head in degrees. */
  nod: number;
  /** Middle of a flat flower that can turn its face; the others are only mirrored. */
  face?: readonly [number, number];
  layers: readonly Layer[];
}>;
/** Which way a head looks: mirrored or not, and for a flat flower the direction it faces and how much of it we see. */
export type Aim = Readonly<{ flip: 1 | -1; toward: number; seen: number }>;
export const facing: Aim = { flip: 1, toward: -18, seen: 0.93 };
export const aimOf = (seed: number): Aim => ({ flip: noise(seed * 5 + 1) > 0 ? 1 : -1, toward: noise(seed * 3 + 2) * 62, seen: 0.78 + Math.abs(noise(seed * 7 + 4)) * 0.17 });

const line = (x0: number, y0: number, cx: number, cy: number, x1: number, y1: number): Shape => [['M', x0, y0], ['Q', cx, cy, x1, y1]];
const at = (c: readonly [number, number], shapes: readonly Shape[]) => str(...shapes.map(s => place(s, { x: c[0], y: c[1] })));
const Ray = ({ id, c, r, stops }: { id: string; c: readonly [number, number]; r: number; stops: readonly (readonly [number, string, number?])[] }) =>
  <RadialGradient id={id} cx={c[0]} cy={c[1]} r={r} fx={c[0]} fy={c[1]} gradientUnits="userSpaceOnUse">{stops.map(([o, color, a = 1], i) => <Stop key={i} offset={String(o)} stopColor={color} stopOpacity={a} />)}</RadialGradient>;
const Fall = ({ id, y0, y1, stops, x0 = 0, x1 = 0 }: { id: string; y0: number; y1: number; x0?: number; x1?: number; stops: readonly (readonly [number, string])[] }) =>
  <LinearGradient id={id} x1={x0} y1={y0} x2={x1} y2={y1} gradientUnits="userSpaceOnUse">{stops.map(([o, color]) => <Stop key={o} offset={String(o)} stopColor={color} />)}</LinearGradient>;

/**
 * A bud: petals packed inside overlapping green sepals. Tight at 0; at 0.4 the sepals have just parted and colour shows
 * between them. It sits behind a flat flower, which opens over it.
 */
function bud(len: number, w: number, tilt = 0): readonly [Layer, Layer] {
  const lean = (s: Shape) => bow(s, tilt, len);
  const tuft = [[-19, 0.88], [18, 0.86], [-7, 0.99], [11, 0.95], [2, 0.91]].map(([rot, k]) => lean(place(petal(len * 1.06 * k!, w * 0.36, 0.56, 0.24, 0.6), { rot: rot!, x: rot! * w * 0.006 })));
  const cup = lean(smooth([[-w * 0.1, 3], [-w * 0.38, -len * 0.1], [-w * 0.5, -len * 0.34], [-w * 0.38, -len * 0.6], [0, -len * 0.7], [w * 0.38, -len * 0.6], [w * 0.5, -len * 0.34], [w * 0.38, -len * 0.1], [w * 0.1, 3]], true));
  const sides = str(...[-1, 1].map(d => lean(place(petal(len * 0.94, w * 0.5, 0.4, 0.02, 0.6), { rot: d * 9, x: d * w * 0.17 }))));
  const front = str(lean(petal(len * 0.86, w * 0.56, 0.36, 0.02, 0.6))), rib = str(lean([['M', 0, -3], ['L', 0, -len * 0.66]])), lit = str(lean([['M', -w * 0.15, -len * 0.14], ['Q', -w * 0.21, -len * 0.34, -w * 0.08, -len * 0.6]]));
  return [
    { id: 'tuft', pivot: [0, 0], poses: [[0, 0.74, 0.86], [0, 1.16, 1.18], [0, 0, 0]], draw: ink => <><Path d={str(tuft[0]!, tuft[1]!)} fill={ink.low} /><Path d={str(tuft[2]!, tuft[3]!)} fill={ink.mid} /><Path d={str(tuft[4]!)} fill={ink.fine ? ink.lit : ink.mid} /></> },
    { id: 'bud', pivot: [0, 0], poses: [[0, 0.88, 0.92], [0, 1.12, 1.02], [0, 0, 0]], draw: ink => <>
      <Path d={str(cup)} fill={ink.fine ? tones.sepalDeep : ink.sepal} /><Path d={sides} fill={ink.fine ? tones.sepalMid : ink.sepal} /><Path d={front} fill={ink.fine ? ink.sepal : ink.sepalLit} />
      {ink.fine ? <><Path d={lit} stroke={ink.sepalLit} strokeWidth={w * 0.1} strokeLinecap="round" fill="none" /><Path d={rib} stroke={tones.sepalDeep} strokeWidth={1} strokeLinecap="round" fill="none" opacity={0.6} /></> : null}
    </> },
  ];
}
/** The same bud, whose own petals do the opening: only the green cup, sinking to the base as they spread. */
const cupOf = (len: number, w: number, tilt = 0): Layer => ({ ...bud(len, w, tilt)[1], poses: [[0, 0.94, 0.98], [0, 1.16, 1], [0, 0.4, -0.3]] });

/* sunflower: two loose rows of rays round a dark seeded disc */
const sunC = [0, -8] as const;
const sunSepal = at(sunC, seated(seats(13, 40, 8), 13, petal(26, 9, 0.36, 0, 0.7), 26));
const sunBackSeats = seats(17, 3, 10), sunFrontSeats = seats(16, 21, 0);
const sunBack = at(sunC, seated(sunBackSeats, 12, petal(38, 12.5, 0.44, 0.02, 0.5), 38)), sunFront = at(sunC, seated(sunFrontSeats, 11, petal(33.5, 12.5, 0.46, 0.03, 0.5), 33.5));
const sunBackVein = at(sunC, seated(sunBackSeats, 12, [['M', 0, -14], ['L', 0, -32]], 38));
const sunFrontVein = at(sunC, seated(sunFrontSeats, 11, [['M', -1.7, -7], ['Q', -2.4, -16, -0.9, -26], ['M', 1.8, -7], ['Q', 2.4, -15, 1, -23]], 33.5));
const spiral = (n: number, step: number, from = 0): [number, number][] => [...Array(n - from)].map((_, k) => { const i = k + from, r = step * Math.sqrt(i + 0.7), a = i * 2.39996; return [r * Math.cos(a), r * Math.sin(a)]; });
const sunIn = dots(spiral(24, 1.62)), sunOut = dots(spiral(84, 1.62, 40));
export const SeedDisc = ({ id, ink, r = 15.5 }: { id: string; ink: Ink; r?: number }) => <G transform={`scale(${r / 15.5})`}>
  {ink.fine ? <Defs>
    <RadialGradient id={`${id}s`} cx={0} cy={0} r={22} fx={0} fy={0} gradientUnits="userSpaceOnUse"><Stop offset="0.68" stopColor={ink.heart} stopOpacity={0.5} /><Stop offset="1" stopColor={ink.heart} stopOpacity={0} /></RadialGradient>
    <RadialGradient id={`${id}d`} cx={-3} cy={-4} r={19} fx={-3} fy={-4} gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor={ink.hint} /><Stop offset="0.42" stopColor={tones.seedMid} /><Stop offset="0.8" stopColor={ink.heart} /><Stop offset="1" stopColor={tones.seedEdge} /></RadialGradient>
  </Defs> : null}
  {ink.fine ? <Circle r={22} fill={`url(#${id}s)`} /> : null}
  <Circle r={15.5} fill={ink.fine ? `url(#${id}d)` : ink.heart} />
  {ink.fine ? <><Path d={sunOut} stroke={tones.seedRim} strokeWidth={1.5} strokeLinecap="round" /><Path d={sunIn} stroke={tones.seedLit} strokeWidth={1.1} strokeLinecap="round" opacity={0.85} /></> : <Circle r={7} fill={ink.hint} />}
</G>;
const sunflower: HeadSpec = {
  box: [-60, -68, 120, 120], above: 57, nod: 7, face: sunC,
  layers: [
    ...bud(42, 34),
    { id: 'sepals', pivot: sunC, poses: [[-24, 0, 0], [-8, 0.1, 0.1], [0, 0.96, 0.96]], draw: ink => <Path d={sunSepal} fill={ink.fine ? tones.sepalDeep : ink.sepal} /> },
    { id: 'back', pivot: sunC, depth: 1, poses: [[-30, 0, 0], [-16, 0.08, 0.08], [0, 1, 1]], draw: ink => <>{ink.fine ? <Defs><Ray id={`${ink.id}b`} c={sunC} r={51} stops={[[0.3, ink.deep], [0.5, ink.low], [0.72, ink.mid], [1, ink.lit]]} /></Defs> : null}<Path d={sunBack} fill={ink.fine ? `url(#${ink.id}b)` : ink.low} />{ink.fine ? <Path d={sunBackVein} stroke={ink.deep} strokeWidth={0.8} strokeLinecap="round" fill="none" opacity={0.4} /> : null}</> },
    { id: 'front', pivot: sunC, depth: 3, poses: [[-38, 0, 0], [-22, 0.06, 0.06], [0, 1, 1]], draw: ink => <>{ink.fine ? <Defs><Ray id={`${ink.id}f`} c={sunC} r={46} stops={[[0.34, ink.deep], [0.44, ink.low], [0.64, ink.mid], [0.95, ink.lit]]} /></Defs> : null}<Path d={sunFront} fill={ink.fine ? `url(#${ink.id}f)` : ink.mid} />{ink.fine ? <Path d={sunFrontVein} stroke={ink.vein} strokeWidth={0.8} strokeLinecap="round" fill="none" opacity={0.5} /> : null}</> },
    { id: 'heart', pivot: sunC, depth: 6, poses: [[0, 0, 0], [0, 0.04, 0.04], [0, 1, 1]], draw: ink => <G transform={`translate(${sunC[0]} ${sunC[1]})`}><SeedDisc id={ink.id} ink={ink} /></G> },
  ],
};

/* poppy: thin crumpled petals held as a bowl; only a few dark stamens show above the front petals */
/** One papery petal, `w` wide and `l` tall, with an edge that never repeats. */
export function crepe(w: number, l: number, seed: number, crumple = 1): Shape {
  const edge = [...Array(9)].map((_, i) => { const t = i / 8, a = (t - 0.5) * 2; return [a * w * 0.47, -l * (0.83 + 0.15 * Math.sqrt(1 - a * a * 0.94)) + noise(i * 3 + seed) * l * 0.034 * crumple] as const; });
  const [, ...top] = smooth([[-w * 0.5, -l * 0.62], ...edge, [w * 0.5, -l * 0.6]]);
  return [['M', 0, 0], ['C', -w * 0.24, -l * 0.02, -w * 0.5, -l * 0.3, -w * 0.5, -l * 0.62], ...top, ['C', w * 0.5, -l * 0.3, w * 0.24, -l * 0.02, 0, 0], ['Z']];
}
/** Fine pleats running from the base of a papery petal towards its edge. */
export const pleats = (w: number, l: number, seed: number, n = 7): Shape => [...Array(n)].flatMap((_, i) => { const a = ((i + 0.5) / n - 0.5) * 2, end = 0.66 + noise(i + seed) * 0.12; return [['M', a * w * 0.12, -l * 0.26], ['Q', a * w * 0.34, -l * 0.42, a * w * 0.42, -l * end]] as Shape; });
const popBackL = { rot: -15, x: -7 }, popBackR = { rot: 17, x: 8 }, popL = { rot: -40, x: -2 }, popR = { rot: 42, x: 2 };
const popTuft = str(...[...Array(15)].map((_, i) => { const a = ((i / 14) - 0.5) * 1.5, l = 15 + noise(i * 5) * 3; return line(a * 6, -31, a * 11, -36, a * 15, -36 - l * Math.cos(a) * 0.62); }));
const popAnther = dots([...Array(15)].map((_, i) => { const a = ((i / 14) - 0.5) * 1.5, l = 15 + noise(i * 5) * 3; return [a * 15, -36 - l * Math.cos(a) * 0.62] as const; }));
const poppy: HeadSpec = {
  box: [-62, -76, 124, 88], above: 64, nod: 8,
  layers: [
    { id: 'back', pivot: [0, 0], poses: [[0, 0.2, 0.52], [0, 0.32, 0.74], [0, 1, 1]], draw: ink => <>
      {ink.fine ? <Defs><Fall id={`${ink.id}b`} y0={-66} y1={-22} stops={[[0, ink.mid], [0.42, ink.low], [1, ink.deep]]} /></Defs> : null}
      <Path d={str(place(crepe(64, 63, 4), popBackL), place(crepe(62, 61, 9), popBackR))} fill={ink.fine ? `url(#${ink.id}b)` : ink.low} />
      {ink.fine ? <Path d={str(place(pleats(64, 63, 4), popBackL), place(pleats(62, 61, 9), popBackR))} stroke={ink.deep} strokeWidth={0.9} strokeLinecap="round" fill="none" opacity={0.45} /> : null}
    </> },
    { id: 'heart', pivot: [0, -28], poses: [[0, 0, 0], [0, 0.1, 0.1], [0, 1, 1]], draw: ink => <>
      <Path d={popTuft} stroke={ink.heart} strokeWidth={1.1} strokeLinecap="round" fill="none" /><Path d={popAnther} stroke={ink.fine ? tones.stamen : ink.heart} strokeWidth={ink.fine ? 2.7 : 3.4} strokeLinecap="round" />
    </> },
    { id: 'left', pivot: [0, 0], poses: [[38, 0.18, 0.5], [32, 0.32, 0.8], [0, 1, 1]], draw: ink => <>
      {ink.fine ? <Defs><Fall id={`${ink.id}l`} x0={-46} y0={-34} x1={4} y1={-6} stops={[[0, ink.lit], [0.45, ink.mid], [1, ink.low]]} /></Defs> : null}
      <Path d={str(place(crepe(56, 56, 15), popL))} fill={ink.fine ? `url(#${ink.id}l)` : ink.mid} />{ink.fine ? <Path d={str(place(pleats(56, 56, 15, 5), popL))} stroke={ink.vein} strokeWidth={0.9} strokeLinecap="round" fill="none" opacity={0.4} /> : null}
    </> },
    { id: 'right', pivot: [0, 0], poses: [[-38, 0.18, 0.5], [-32, 0.32, 0.78], [0, 1, 1]], draw: ink => <>
      {ink.fine ? <Defs><Fall id={`${ink.id}r`} x0={48} y0={-36} x1={-2} y1={-6} stops={[[0, ink.mid], [0.5, ink.mid], [1, ink.low]]} /></Defs> : null}
      <Path d={str(place(crepe(54, 55, 27), popR))} fill={ink.fine ? `url(#${ink.id}r)` : ink.mid} />{ink.fine ? <Path d={str(place(pleats(54, 55, 27, 5), popR))} stroke={ink.vein} strokeWidth={0.9} strokeLinecap="round" fill="none" opacity={0.4} /> : null}
    </> },
    { id: 'front', pivot: [0, 0], poses: [[0, 0.2, 0.62], [0, 0.3, 1.02], [0, 1, 1]], draw: ink => <>
      {ink.fine ? <Defs><Fall id={`${ink.id}p`} x0={-10} y0={-42} x1={6} y1={0} stops={[[0, ink.lit], [0.5, ink.mid], [1, ink.low]]} /></Defs> : null}
      <Path d={str(place(crepe(66, 42, 33, 1.4), { rot: -5 }))} fill={ink.fine ? `url(#${ink.id}p)` : ink.lit} />{ink.fine ? <Path d={str(place(pleats(66, 42, 33, 8), { rot: -5 }))} stroke={ink.vein} strokeWidth={0.9} strokeLinecap="round" fill="none" opacity={0.42} /> : null}
    </> },
    cupOf(42, 29, 4),
  ],
};

/* dahlia: ring upon ring of folded petals, each ring lit at its tips and dark where the next one covers it */
const dahC = [0, -13] as const;
const dahRings = [
  { n: 17, r0: 17, len: 33, w: 13.5, seed: 2, start: 0 }, { n: 16, r0: 13, len: 30, w: 13, seed: 13, start: 11 }, { n: 14, r0: 9, len: 26, w: 12, seed: 27, start: 4 },
  { n: 12, r0: 5.5, len: 21, w: 10.6, seed: 33, start: 17 }, { n: 9, r0: 3, len: 15, w: 8.6, seed: 44, start: 5 }, { n: 7, r0: 1, len: 10, w: 6.6, seed: 58, start: 20 },
].map(({ n, r0, len, w, seed, start }) => { const s = seats(n, seed, start, 0.8); return { r0, len, whole: at(dahC, seated(s, r0, petal(len, w, 0.62, 0.2, 0.55), len)), fold: at(dahC, seated(s, r0, [['M', 0, -len * 0.34], ['L', 0, -len * 0.84]], len)) }; });
/** Each ring is dark just where the next one covers it and pale at its own tips. */
const DahRing = ({ ink, i }: { ink: Ink; i: number }) => { const { r0, len, whole, fold } = dahRings[i]!, r = r0 + len, next = dahRings[i + 1], under = next ? (next.r0 + next.len) / r : 0.3, id = `${ink.id}${i}`, inner = i > 3; return <>
  {ink.fine ? <Defs><Ray id={id} c={dahC} r={r} stops={[[under * 0.9, inner ? ink.deep : ink.low], [under + (1 - under) * 0.42, inner ? ink.low : ink.mid], [1, inner ? ink.mid : ink.lit]]} /></Defs> : null}
  <Path d={whole} fill={ink.fine ? `url(#${id})` : [ink.low, ink.mid, ink.lit, ink.mid, ink.low, ink.deep][i]!} />{ink.fine ? <Path d={fold} stroke={ink.vein} strokeWidth={0.8} strokeLinecap="round" fill="none" opacity={0.5} /> : null}
</>; };
const dahSepal = at(dahC, seated(seats(9, 8, 10), 11, petal(22, 12, 0.42, 0.04, 0.5), 22));
const dahlia: HeadSpec = {
  box: [-60, -72, 120, 120], above: 62, nod: 5, face: dahC,
  layers: [
    ...bud(36, 33),
    { id: 'a', pivot: dahC, poses: [[-24, 0, 0], [-14, 0.08, 0.08], [0, 1, 1]], draw: ink => <><Path d={dahSepal} fill={ink.fine ? tones.sepalDeep : ink.sepal} /><DahRing ink={ink} i={0} /></> },
    { id: 'b', pivot: dahC, depth: 3, poses: [[-34, 0, 0], [-20, 0.08, 0.08], [0, 1, 1]], draw: ink => <DahRing ink={ink} i={1} /> },
    { id: 'c', pivot: dahC, depth: 7, poses: [[-44, 0, 0], [-26, 0.08, 0.08], [0, 1, 1]], draw: ink => <><DahRing ink={ink} i={2} /><DahRing ink={ink} i={3} /></> },
    { id: 'd', pivot: dahC, depth: 11, poses: [[-50, 0, 0], [-32, 0.08, 0.08], [0, 1, 1]], draw: ink => <><DahRing ink={ink} i={4} /><DahRing ink={ink} i={5} /><Circle cx={dahC[0]} cy={dahC[1]} r={2.4} fill={ink.deep} /></> },
  ],
};

/* tulip: a slender cup, the tips just turning outwards */
const tulBack = str(place(petal(68, 26, 0.44, 0.04, 0.55), { rot: -9, x: -4 }), place(petal(66, 25, 0.44, 0.04, 0.55), { rot: 10, x: 5 }));
const tulSide = (m: 1 | -1): Shape => place([['M', 0, 0], ['C', -15, -1, -25, -14, -26, -32], ['C', -26.5, -46, -27, -56, -31, -71], ['C', -20, -66, -7, -52, -3, -30], ['C', -1, -18, 0, -8, 0, 0], ['Z']], { sx: m });
const tulMid: Shape = [['M', 0, 1], ['C', -15, 0, -21, -17, -19, -34], ['C', -16.5, -50, -7, -60, 1.5, -72], ['C', 8, -60, 16.5, -50, 19, -34], ['C', 21, -17, 15, 0, 0, 1], ['Z']];
const tulFlame: Shape = [['M', 0, -4], ['C', -7, -16, -7, -34, -3, -48], ['C', -2, -53, 0, -57, 1, -62], ['C', 2.4, -55, 3, -52, 4, -46], ['C', 7, -33, 7, -16, 0, -4], ['Z']];
const tulVein = str(...[-0.75, -0.42, 0.42, 0.75].map(a => [['M', a * 8, -8], ['C', a * 19, -22, a * 17, -42, a * 5, -62]] as Shape));
const tulSideVein = (m: 1 | -1) => str(place([['M', -5, -7], ['C', -17, -18, -20, -40, -26, -62], ['M', -3, -10], ['C', -11, -22, -13, -40, -20, -58]], { sx: m }));
const tulGreen = str([['M', 0, 1], ['C', -15, 0, -22, -12, -20, -27], ['C', -19, -35, -16, -42, -14, -50], ['Q', -7, -44, 0, -56], ['Q', 7, -44, 14, -50], ['C', 16, -42, 19, -35, 20, -27], ['C', 22, -12, 15, 0, 0, 1], ['Z']]), tulGreenLit = 'M-11 -10C-14 -20 -11 -32 -9 -40M-1 -8C-2 -20 -1 -32 0 -42';
const tulip: HeadSpec = {
  box: [-48, -82, 96, 90], above: 73, nod: -5,
  layers: [
    { id: 'back', pivot: [0, 0], poses: [[0, 0.42, 0.58], [0, 0.56, 0.74], [0, 1.14, 1]], draw: ink => <Path d={tulBack} fill={ink.fine ? ink.deep : ink.low} /> },
    { id: 'left', pivot: [0, 0], poses: [[11, 0.42, 0.55], [10, 0.56, 0.72], [-3, 1.02, 1]], draw: ink => <>{ink.fine ? <Defs><Fall id={`${ink.id}l`} x0={-28} y0={-54} x1={-4} y1={-6} stops={[[0, ink.lit], [0.5, ink.mid], [1, ink.low]]} /></Defs> : null}<Path d={str(tulSide(1))} fill={ink.fine ? `url(#${ink.id}l)` : ink.mid} />{ink.fine ? <Path d={tulSideVein(1)} stroke={ink.vein} strokeWidth={0.8} strokeLinecap="round" fill="none" opacity={0.45} /> : null}</> },
    { id: 'right', pivot: [0, 0], poses: [[-11, 0.42, 0.55], [-10, 0.56, 0.72], [3, 1.02, 1]], draw: ink => <>{ink.fine ? <Defs><Fall id={`${ink.id}r`} x0={28} y0={-58} x1={4} y1={-6} stops={[[0, ink.mid], [0.4, ink.low], [1, ink.deep]]} /></Defs> : null}<Path d={str(tulSide(-1))} fill={ink.fine ? `url(#${ink.id}r)` : ink.mid} />{ink.fine ? <Path d={tulSideVein(-1)} stroke={ink.deep} strokeWidth={0.8} strokeLinecap="round" fill="none" opacity={0.45} /> : null}</> },
    { id: 'mid', pivot: [0, 0], poses: [[0, 0.5, 0.62], [0, 0.62, 0.8], [0, 1, 0.95]], draw: ink => <>
      {ink.fine ? <Defs><Fall id={`${ink.id}m`} x0={-12} y0={-64} x1={8} y1={0} stops={[[0, ink.lit], [0.48, ink.mid], [1, ink.low]]} /><Fall id={`${ink.id}h`} y0={-62} y1={-4} stops={[[0, ink.lit], [1, ink.heart]]} /></Defs> : null}
      <Path d={str(tulMid)} fill={ink.fine ? `url(#${ink.id}m)` : ink.lit} /><Path d={str(tulFlame)} fill={ink.fine ? `url(#${ink.id}h)` : ink.heart} opacity={ink.fine ? 0.26 : 1} />{ink.fine ? <Path d={tulVein} stroke={ink.vein} strokeWidth={0.8} strokeLinecap="round" fill="none" opacity={0.42} /> : null}
    </> },
    { id: 'green', pivot: [0, 0], poses: [[0, 0.62, 0.92], [0, 0.78, 0.92], [0, 0.4, -0.3]], draw: ink => <><Path d={tulGreen} fill={ink.sepal} />{ink.fine ? <Path d={tulGreenLit} stroke={ink.sepalLit} strokeWidth={3} strokeLinecap="round" fill="none" /> : null}</> },
  ],
};

/* bellflower: slim hanging bells up one arching stem, opening from the bottom */
const bell: Shape = [
  ['M', 0, 0], ['C', -7, 0, -9.5, 6, -9.8, 13], ['C', -10, 19, -11.5, 23.5, -16.5, 27.5], ['C', -13, 28.6, -10, 27.4, -8, 25.8], ['Q', -5, 30, 0, 33.5],
  ['Q', 5, 30, 8, 25.8], ['C', 10, 27.4, 13, 28.6, 16.5, 27.5], ['C', 11.5, 23.5, 10, 19, 9.8, 13], ['C', 9.5, 6, 7, 0, 0, 0], ['Z'],
];
const bellIn: Shape = [['M', -8, 25.8], ['Q', 0, 21.6, 8, 25.8], ['Q', 5, 30, 0, 33.5], ['Q', -5, 30, -8, 25.8], ['Z']];
const bellRib: Shape = [['M', -3.4, 4], ['Q', -5, 13, -3.6, 23], ['M', 3.4, 4], ['Q', 5, 13, 3.6, 23], ['M', 0, 4], ['L', 0, 22]];
const bellCap: Shape = [['M', -4.4, 2.6], ['Q', -4, -3.6, 0, -3.8], ['Q', 4, -3.6, 4.4, 2.6], ['L', 6.6, 6.6], ['Q', 2.6, 4, 1.6, 6], ['L', 0, 8.4], ['L', -1.6, 6], ['Q', -2.6, 4, -6.6, 6.6], ['Z']];
/** One open bell, hanging from the origin. */
export const BellArt = ({ ink }: { ink: Ink }) => <>
  {ink.fine ? <Defs><LinearGradient id={`${ink.id}one`} x1="0" y1="0" x2="0" y2="33" gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor={ink.low} /><Stop offset="0.5" stopColor={ink.mid} /><Stop offset="1" stopColor={ink.lit} /></LinearGradient></Defs> : null}
  <Path d={str(bell)} fill={ink.fine ? `url(#${ink.id}one)` : ink.mid} /><Path d={str(bellIn)} fill={ink.fine ? ink.low : ink.deep} />{ink.fine ? <Path d={str(bellRib)} stroke={ink.vein} strokeWidth={0.7} strokeLinecap="round" fill="none" opacity={0.5} /> : null}<Path d={str(bellCap)} fill={ink.sepal} />
</>;
type Hung = readonly [number, number, number, number]; // x, y, turn, size
function bells(id: string, pivot: readonly [number, number], hung: readonly Hung[], poses: Layer['poses']): Layer {
  const part = (s: Shape) => str(...hung.map(([x, y, rot, k]) => place(s, { x, y, rot, sx: k, sy: k })));
  const mouth = part(bellIn), rib = part(bellRib), caps = part(bellCap), shell = part(bell), stalks = str(...hung.map(([x, y]) => line(0, y + 6, x * 0.45, y - 5, x, y - 2)));
  return {
    id, pivot, poses, draw: ink => <>
      {ink.fine ? <Defs><LinearGradient id={`${ink.id}q`} x1="0" y1="0" x2="0" y2="33" gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor={ink.low} /><Stop offset="0.5" stopColor={ink.mid} /><Stop offset="1" stopColor={ink.lit} /></LinearGradient></Defs> : null}
      <Path d={stalks} stroke={ink.stem} strokeWidth={1.7} fill="none" strokeLinecap="round" />
      {ink.fine ? hung.map(([x, y, rot, k], i) => <G key={i} transform={`translate(${x} ${y}) rotate(${rot}) scale(${k})`}><Path d={str(bell)} fill={`url(#${ink.id}q)`} /></G>) : <Path d={shell} fill={ink.mid} />}
      <Path d={mouth} fill={ink.fine ? ink.low : ink.deep} />{ink.fine ? <Path d={rib} stroke={ink.vein} strokeWidth={0.7} strokeLinecap="round" fill="none" opacity={0.5} /> : null}<Path d={caps} fill={ink.sepal} />
    </>,
  };
}
const bellBuds = str(place(petal(10, 5.6, 0.55, 0.14), { x: 0.4, y: -96 }), ...([[-0.4, -92, -52], [0.6, -87, 50], [-0.6, -80, -62], [0.8, -74, 60]] as const).map(([x, y, rot]) => place(petal(11, 5.4, 0.6, 0.12, 0.4), { x, y, rot })));
const bellBuds2 = str(...([[-0.4, -92, -52], [0.6, -87, 50], [-0.6, -80, -62], [0.8, -74, 60]] as const).map(([x, y, rot]) => place(petal(5.4, 4.4, 0.5, 0.3, 0.7), { x, y, rot })));
const bellBract = str(...([[-1, -58, -40], [1, -42, 46], [-1, -26, -48], [1, -10, 44]] as const).map(([x, y, rot]) => place(petal(12, 3.4, 0.4, 0, 0.6), { x, y, rot })));
const bellHung = { up: [[-7, -66, 46, 0.5], [8, -58, -48, 0.6]], mid: [[-9, -49, 42, 0.72], [10, -39, -44, 0.8]], low: [[-11, -29, 38, 0.88], [12, -17, -40, 0.96], [-10, -6, 34, 0.98]] } satisfies Record<string, Hung[]>;
/** Closed buds where the bells will hang: a green cup with a furled blue tip. */
const bellShut = Object.values(bellHung).flat().map(([x, y, rot, k]) => ({ x: x * 0.8, y, rot: rot * 1.25, k: 0.5 + k * 0.5 }));
const shutTip = str(...bellShut.map(({ x, y, rot, k }) => place(petal(23, 9, 0.5, 0.08, 0.6), { x, y, rot: 180 + rot, sx: k, sy: k }))), shutCup = str(...bellShut.map(({ x, y, rot, k }) => place(petal(14.5, 9.6, 0.44, 0.02, 0.6), { x, y: y - 1, rot: 180 + rot, sx: k, sy: k }))), shutStalk = str(...bellShut.map(({ x, y }) => line(0, y + 6, x * 0.45, y - 4, x, y - 1)));
const bellSpine = 'M-2.6 3C-2.2 -30 -1.2 -62 -0.8 -98L0.9 -98C1.8 -62 2.8 -30 2.6 3Z';
const bellflower: HeadSpec = {
  box: [-46, -110, 92, 138], above: 106, nod: 4,
  layers: [
    { id: 'spine', pivot: [0, 0], poses: [[0, 1, 0.9], [0, 1, 1], [0, 1, 1]], draw: ink => <><Path d={bellSpine} fill={ink.stem} /><Path d={bellBract} fill={ink.fine ? ink.sepalLit : ink.sepal} /><Path d={bellBuds} fill={ink.mid} /><Path d={bellBuds2} fill={ink.sepal} /></> },
    { id: 'shut', pivot: [0, -40], poses: [[0, 0.62, 0.92], [0, 1, 1], [0, 0.2, 0.9]], draw: ink => <><Path d={shutStalk} stroke={ink.stem} strokeWidth={1.7} fill="none" strokeLinecap="round" /><Path d={shutTip} fill={ink.mid} /><Path d={shutCup} fill={ink.fine ? ink.sepalLit : ink.sepal} /></> },
    bells('up', [0, -66], bellHung.up, [[0, 0, 0], [0, 0.12, 0.2], [0, 1, 1]]),
    bells('mid', [0, -44], bellHung.mid, [[0, 0, 0], [0, 0.12, 0.2], [0, 1, 1]]),
    bells('low', [0, -20], bellHung.low, [[0, 0, 0], [0, 0.12, 0.2], [0, 1, 1]]),
  ],
};

/** The two layers of a closed bud: the petals inside, and the green sepals. */
export const budLayers = (kind: FlowerKind) => (kind === 'dahlia' ? bud(36, 33) : kind === 'poppy' ? bud(44, 28, 3) : kind === 'tulip' ? bud(50, 28) : bud(42, 34));
export const heads: Readonly<Record<FlowerKind, HeadSpec>> = { sunflower, bellflower, poppy, dahlia, tulip };

export function inkOf(kind: FlowerKind, palette: GardenPalette, fine: boolean): Ink {
  // The easier-to-see look keeps the stronger shared colours and flat shapes.
  const [main, deep, heart] = palette.flower[kind], own = petals[kind];
  const flat: Partial<PetalInk> = fine ? {} : { mid: main, low: deep, heart: kind === 'poppy' ? palette.ink : heart };
  return { ...own, ...flat, id: `${kind}-`, stem: fine ? tones.stem : palette.stem, sepal: fine ? tones.sepal : palette.leaf, sepalLit: fine ? tones.sepalLit : palette.leafLight, fine };
}

const mix = (a: number, b: number, t: number) => { 'worklet'; return a + (b - a) * t; };
/** Pose at any openness. */
export function poseAt(poses: Layer['poses'], open: number, k: 0 | 1 | 2): number {
  'worklet';
  if (open <= 0.4) return mix(poses[0][k], poses[1][k], Math.max(0, open) / 0.4);
  const t = Math.min(1.1, (open - 0.4) / 0.6);
  return mix(poses[1][k], poses[2][k], t * (1.55 - 0.55 * t));
}
/** Where a layer sits when the flower turns: nearer layers slide towards the side it faces. */
const slide = (aim: Aim, depth: number) => { const a = (aim.toward * Math.PI) / 180, d = (depth * Math.sqrt(1 - aim.seen ** 2)) / aim.seen; return [Math.sin(a) * d * 1.6, -Math.cos(a) * d * 1.6] as const; };

/** One still head as SVG content, drawn round the stem tip. */
export function HeadArt({ kind, open, palette, fine, aim = facing }: { kind: FlowerKind; open: number; palette: GardenPalette; fine: boolean; aim?: Aim }) {
  const ink = inkOf(kind, palette, fine), { face, layers } = heads[kind];
  const wrap = face ? `translate(${face[0]} ${face[1]}) rotate(${aim.toward}) scale(1 ${aim.seen}) rotate(${-aim.toward}) translate(${-face[0]} ${-face[1]})` : `scale(${aim.flip} 1)`;
  return <G transform={wrap}>{layers.map(({ id, pivot, poses, depth = 0, draw }) => {
    const sx = poseAt(poses, open, 1), sy = poseAt(poses, open, 2), [dx, dy] = face ? slide(aim, depth) : [0, 0];
    if (sx < 0.13 || sy < 0.03) return null;
    return <G key={id} transform={`translate(${pivot[0] + dx} ${pivot[1] + dy}) rotate(${poseAt(poses, open, 0)}) scale(${sx} ${sy}) translate(${-pivot[0]} ${-pivot[1]})`}>{draw(ink)}</G>;
  })}</G>;
}

const LiveLayer = memo(function LiveLayer({ kind, index, scale, open, clear, dx, dy }: { kind: FlowerKind; index: number; scale: number; open: SharedValue<number>; clear: boolean; dx: number; dy: number }) {
  const spec = heads[kind], { pivot, poses, draw } = spec.layers[index]!, [bx, by, bw, bh] = spec.box;
  // The moving view has no size of its own and sits on the pivot, so it turns and grows about that point.
  const turn = useAnimatedStyle(() => { const sx = poseAt(poses, open.value, 1), sy = poseAt(poses, open.value, 2); return {
    opacity: sx < 0.13 || sy < 0.03 ? 0 : 1, transform: [{ rotate: `${poseAt(poses, open.value, 0)}deg` }, { scaleX: Math.max(0.001, sx) }, { scaleY: Math.max(0.001, sy) }],
  }; }, [poses, open]);
  const art = useMemo(() => draw(inkOf(kind, palettes[clear ? 'clear' : 'standard'], !clear)), [draw, kind, clear]);
  return <Animated.View style={[point((pivot[0] + dx) * scale, (pivot[1] + dy) * scale), turn]}>
    <Svg style={box((bx - pivot[0]) * scale, (by - pivot[1]) * scale)} width={bw * scale} height={bh * scale} viewBox={spec.box.join(' ')}>{art}</Svg>
  </Animated.View>;
});

/** A head whose openness is a shared value. `size` is 100 units in points. The parent's origin is the stem tip. */
export const HeadLive = memo(function HeadLive({ kind, size, open, clear, aim = facing }: { kind: FlowerKind; size: number; open: SharedValue<number>; clear: boolean; aim?: Aim }) {
  const { face, layers } = heads[kind], k = size / 100, [cx, cy] = face ?? [0, 0];
  const turned = face ? [{ rotate: `${aim.toward}deg` }, { scaleY: aim.seen }, { rotate: `${-aim.toward}deg` }] : [{ scaleX: aim.flip }];
  return <View style={[point(cx * k, cy * k), { transform: turned }]}>{layers.map((layer, i) => { const [dx, dy] = face ? slide(aim, layer.depth ?? 0) : [0, 0]; return <LiveLayer key={layer.id} kind={kind} index={i} scale={k} open={open} clear={clear} dx={dx - cx} dy={dy - cy} />; })}</View>;
});
