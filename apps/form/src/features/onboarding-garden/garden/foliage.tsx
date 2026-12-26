// Leaves in each species' own shape, roots, clover, the first sprout, low flowers, and the grasses and seed heads that
// stand between the flowers.
import { useMemo, type ReactElement } from 'react';
import { Defs, G, LinearGradient, Path, Stop } from 'react-native-svg';
import type { FlowerKind, GardenPalette } from '../tokens';
import { blob, dots, noise, petal, place, smooth, str, type Shape } from './geom';
import { leaves, tones } from './scenetokens';

type P = readonly [number, number];
/** Lets a leaf arch: its tip hangs `by` below the line of its base. */
const arch = (s: Shape, by: number): Shape => s.map(([op, ...n]) => [op, ...n.map((v, i) => (i % 2 ? v + by * Math.max(0, n[i - 1]! / 100) ** 2 : v))] as unknown as Shape[number]);
/** Half width of a leaf at a share of its length, from a few measured stations. */
const across = (stations: readonly P[], t: number) => { for (let i = 1; i < stations.length; i += 1) { const [t1, w1] = stations[i]!, [t0, w0] = stations[i - 1]!; if (t <= t1) { const u = (t - t0) / (t1 - t0), e = u * u * (3 - 2 * u); return w0 + (w1 - w0) * e; } } return 0; };
function outline(stations: readonly P[], side: 1 | -1, steps: number, tooth: number, seed: number): P[] {
  return [...Array(steps + 1)].map((_, i) => { const t = i / steps, w = across(stations, t) * (1 + noise(i + seed) * 0.018); return [100 * t + (tooth && i % 2 ? 1.6 : 0), side * w * (tooth && i > 1 && i < steps - 1 ? (i % 2 ? 1 + tooth : 1 - tooth) : 1)] as const; });
}
type LeafCut = Readonly<{ body: string; light: string; rib: string; veins: string; tall: number }>;
function simple(stations: readonly P[], { tooth = 0, steps = 10, seed = 1, hang = 9, veins, tall }: { tooth?: number; steps?: number; seed?: number; hang?: number; veins: Shape; tall: number }): LeafCut {
  const up = outline(stations, -1, steps, tooth, seed), down = outline(stations, 1, steps, tooth, seed + 9);
  const [, ...back] = smooth([...down].reverse());
  return {
    body: str(arch([...smooth(up), ['L', ...down.at(-1)!], ...back, ['Z']], hang)), light: str(arch([...smooth(up), ['L', 60, 0], ['L', 0, 0], ['Z']], hang)),
    rib: str(arch([['M', 1, 0], ['Q', 50, 0, 94, 0]], hang)), veins: str(arch(veins, hang)), tall,
  };
}
const herring = (from: number, to: number, n: number, reach: (t: number) => number, slant = 14): Shape => [...Array(n)].flatMap((_, i) => { const t = from + ((to - from) * i) / (n - 1), r = reach(t / 100) * 0.74; return [['M', t, 0], ['Q', t + slant * 0.5, -r * 0.5, t + slant, -r], ['M', t, 0], ['Q', t + slant * 0.5, r * 0.5, t + slant, r]] as Shape; });
const sunS: readonly P[] = [[0, 1.5], [0.12, 1.8], [0.3, 28], [0.4, 30], [0.62, 20], [0.84, 7.5], [1, 0]];
const bellS: readonly P[] = [[0, 1.4], [0.2, 5.4], [0.48, 8.6], [0.75, 6], [1, 0]];
const tulS: readonly P[] = [[0, 2.4], [0.16, 6.4], [0.42, 9.6], [0.7, 7], [1, 0]];
const leafletS: readonly P[] = [[0, 1], [0.12, 3], [0.36, 19], [0.62, 14], [1, 0]];
/** Several leaflets, or lobes, along one stalk. */
function compound(parts: readonly Readonly<{ x: number; rot: number; len: number; wide: number }>[], stations: readonly P[], tooth: number, hang: number, tall: number): LeafCut {
  const put = (s: Shape, { x, rot, len, wide }: (typeof parts)[number]) => arch(place(s, { x, rot, sx: len / 100, sy: (len / 100) * wide }), hang), all = (make: (i: number) => Shape) => str(...parts.map((p, i) => put(make(i), p)));
  const whole = (i: number): Shape => { const up = outline(stations, -1, 10, tooth, i), down = outline(stations, 1, 10, tooth, i + 5), [, ...back] = smooth([...down].reverse()); return [...smooth(up), ['L', ...down.at(-1)!], ...back, ['Z']]; };
  return {
    body: all(whole), light: all(i => [...smooth(outline(stations, -1, 10, tooth, i)), ['L', 60, 0], ['L', 0, 0], ['Z']]),
    rib: str(arch([['M', 0, 0], ['Q', 45, 0, 88, 0]], hang)), veins: all(() => [['M', 6, 0], ['L', 84, 0]]), tall,
  };
}
const lobeS: readonly P[] = [[0, 9], [0.3, 12], [0.6, 9], [0.85, 4], [1, 0]];
/** 100 units long, growing to the right from its base at the origin, the tip a little lower than the base. */
export const leafCuts: Readonly<Record<FlowerKind, LeafCut>> = {
  sunflower: simple(sunS, { tooth: 0.03, steps: 22, hang: 13, tall: 96, veins: herring(22, 70, 5, t => across(sunS, t + 0.1)) }),
  bellflower: simple(bellS, { hang: 12, tall: 48, veins: [['M', 8, -1.6], ['Q', 45, -5, 82, -1.6], ['M', 8, 1.6], ['Q', 45, 5, 82, 1.6]] }),
  poppy: compound([[14, 26], [27, 38], [42, 43], [57, 36], [70, 26]].flatMap(([x, len], i) => [-1, 1].map(d => ({ x: x! + (d > 0 ? 5 : 0), rot: d * (47 - i * 4 + noise(i * 3 + d) * 5), len: len! * (d > 0 ? 0.9 : 1), wide: 1.42 }))).concat([{ x: 0, rot: 0, len: 100, wide: 0.92 }]), lobeS, 0.12, 14, 92),
  dahlia: compound([{ x: 24, rot: -62, len: 40, wide: 0.92 }, { x: 28, rot: 58, len: 38, wide: 0.92 }, { x: 46, rot: -46, len: 44, wide: 0.92 }, { x: 50, rot: 44, len: 42, wide: 0.92 }, { x: 46, rot: 0, len: 56, wide: 0.92 }], leafletS, 0.035, 12, 100),
  tulip: simple(tulS, { hang: 26, tall: 72, veins: [['M', 6, -1.6], ['Q', 45, -5.4, 88, -1.4], ['M', 6, 1.6], ['Q', 45, 5.4, 88, 1.4]] }),
};

export function LeafArt({ kind, palette, fine }: { kind: FlowerKind; palette: GardenPalette; fine: boolean }): ReactElement {
  const { body, light, rib, veins } = leafCuts[kind], { shade, lit, vein } = leaves[kind];
  if (!fine) return <><Path d={body} fill={palette.leaf} /><Path d={rib} stroke={palette.leafLight} strokeWidth={2.6} strokeLinecap="round" fill="none" /></>;
  return <><Path d={body} fill={shade} /><Path d={light} fill={lit} /><Path d={veins} stroke={vein} strokeWidth={0.9} strokeLinecap="round" fill="none" opacity={0.42} /><Path d={rib} stroke={vein} strokeWidth={1.7} strokeLinecap="round" fill="none" opacity={0.85} /></>;
}
const seedLeaf = str(arch(smooth([[0, -1.6], [14, -4], [38, -13], [58, -11], [66, 0], [58, 10], [38, 11], [14, 4], [0, 1.6]], true), 6)), seedLeafLit = str(arch([...smooth([[0, -1], [14, -4], [38, -13], [58, -11], [66, 0]]), ['L', 0, 0], ['Z']], 6));
export const SeedLeafArt = ({ palette, fine = true }: { palette: GardenPalette; fine?: boolean }) => <><Path d={seedLeaf} fill={fine ? leaves.sunflower.shade : palette.leaf} /><Path d={seedLeafLit} fill={fine ? leaves.sunflower.lit : palette.leafLight} /></>;

const rootSets = [
  { w: 2.2, d: 'M0 -5C-1 4 1 11 0 19M0 -2C-4 6 -10 8 -15 16M0 -2C4 6 9 9 14 15' },
  { w: 1.5, d: 'M-3 2C-12 5 -18 5 -26 11M3 2C12 5 19 6 27 10M-9 8C-14 13 -20 13 -23 18M8 8C13 12 19 14 22 18M-15 5C-20 5 -26 4 -31 5' },
  { w: 1.1, d: 'M-20 7C-28 9 -33 10 -40 17M20 6C28 7 34 10 41 15M-26 11C-31 13 -33 17 -35 20M27 10C31 13 33 16 34 20M-6 12C-8 15 -7 18 -9 21M6 12C8 15 7 18 9 21M-30 5C-37 5 -41 8 -46 9M29 7C37 5 42 7 47 9' },
] as const;
/** Shallow roots, at most 22 deep. More experience adds finer strands that reach further to the sides. */
export const RootArt = ({ set, palette, weight = 1 }: { set: 0 | 1 | 2; palette: GardenPalette; weight?: number }) => <Path d={rootSets[set].d} stroke={palette.root} strokeWidth={rootSets[set].w * weight} strokeLinecap="round" fill="none" />;

/** Low clover for a rest day: a soft mat of three-part leaves with a blossom or two. About 48 wide, standing on y = 0. */
export function CloverArt({ seed, palette, fine }: { seed: number; palette: GardenPalette; fine: boolean }) {
  const art = useMemo(() => {
    const spots = [...Array(fine ? 13 : 7)].map((_, i) => { const n = fine ? 13 : 7, t = (i + 0.5) / n - 0.5, high = 1 - Math.abs(t) * 1.3; return { x: t * 44 + noise(i + seed) * 3, y: -3 - (fine ? 9.5 : 11) * high * (0.45 + 0.55 * Math.abs(noise(i * 3 + seed * 5 + 1))), k: (fine ? 0.62 : 0.95) + noise(i * 7 + seed) * 0.12, r: noise(i * 11 + seed) * 40 }; });
    const leaf = [0, 120, 240].map(a => place(petal(8.6, 8, 0.64, 0.95, 0.2), { rot: a })), all = (from: number) => str(...spots.filter((_, i) => i % 3 === from).flatMap(({ x, y, k, r }) => leaf.map(l => place(place(l, { rot: r, sx: k, sy: k * 0.72 }), { x, y }))));
    return { stalks: spots.map(({ x, y }) => `M${x * 0.72} 2Q${x * 0.8} ${y * 0.4} ${x} ${y}`).join(''), sets: [all(0), all(1), all(2)] };
  }, [seed, fine]);
  const shades = fine ? [tones.meadowDeep, tones.meadow, tones.meadowLit] : [palette.grass, palette.leaf, palette.leafLight];
  const bloom = (x: number, y: number, k: number) => <G key={x} transform={`translate(${x} ${y}) scale(${k})`}><Path d={`M0 ${-y}Q1.6 ${-y * 0.5} 0 3`} stroke={fine ? tones.stem : palette.stem} strokeWidth={1.2} fill="none" /><Path d={str(...[-88, -62, -38, -14, 14, 38, 62, 88].map(rot => place(petal(5.4, 2, 0.6, 0.5, 0.5), { rot })))} fill={tones.cloverShade} /><Path d={str(...[-64, -38, -13, 13, 38, 64].map(rot => place(petal(4.6, 1.9, 0.6, 0.5, 0.5), { rot, y: -0.6 })))} fill={tones.cloverFlower} /></G>;
  return <><Path d={art.stalks} stroke={fine ? tones.stem : palette.stem} strokeWidth={fine ? 0.9 : 1.6} strokeLinecap="round" fill="none" />{art.sets.map((d, i) => <Path key={i} d={d} fill={shades[i]!} />)}{seed % 2 === 0 ? bloom(-7, -17, 1) : null}{seed % 3 === 0 ? bloom(9, -14, 0.82) : null}</>;
}

/** The freshly planted seed: a low crumbly mound with two seed leaves. Stands on y = 0. */
export const MoundArt = ({ palette, fine = true }: { palette: GardenPalette; fine?: boolean }) => <><Path d="M-30 5C-25 1 -20 -2 -14 -4.5C-9 -7 -5 -6.6 0 -7.6C6 -7.2 9 -5.6 14 -4.2C20 -2 25 1 30 5Z" fill={fine ? tones.soil : palette.root} />{fine ? <><Path d="M-24 2.6C-17 -1.6 -10 -5 -1 -6C-6 -2.6 -14 0 -24 2.6Z" fill={tones.soilLit} /><Path d={dots([[-15, 1], [-6, -1.4], [4, -2.6], [11, 0.6], [18, 1.6], [-20, 3.4], [1, 1.6]])} stroke={tones.soilDeep} strokeWidth={2} strokeLinecap="round" opacity={0.55} /></> : null}</>;
export const SproutArt = ({ palette, fine = true }: { palette: GardenPalette; fine?: boolean }) => <>
  <Path d="M0 -3C-1 -9 1.4 -16 0 -25" stroke={fine ? tones.stem : palette.stem} strokeWidth={2.4} strokeLinecap="round" fill="none" />
  <G transform="translate(0 -24.5) rotate(-26) scale(-0.34 0.34)"><SeedLeafArt palette={palette} fine={fine} /></G><G transform="translate(0 -24.5) rotate(-22) scale(0.38)"><SeedLeafArt palette={palette} fine={fine} /></G>
  <Path d={str(place(petal(8, 3.6, 0.5, 0.1, 0.5), { rot: -8, y: -24 }), place(petal(7, 3.2, 0.5, 0.1, 0.5), { rot: 16, y: -24 }))} fill={fine ? tones.sepalLit : palette.leafLight} />
</>;

const daisyBack = str(...[...Array(15)].map((_, i) => place(petal(7.4, 2.2, 0.6, 0.6, 0.5), { rot: i * 24 }))), muscari = [0, 1, 2, 3, 4, 5].flatMap(r => [...Array(r > 4 ? 1 : r > 2 ? 2 : 3)].map((_, i, a) => [(i - (a.length - 1) / 2) * 2.7 + noise(r + i) * 0.3, -12 - r * 2.3] as const));
const blades = (n: number, h: number, seed: number) => str(...[...Array(n)].map((_, i) => place(petal(h * (0.7 + 0.3 * Math.abs(noise(i + seed))), 1.7, 0.3, 0, 0.9), { x: (i - (n - 1) / 2) * 1.6, rot: ((i + 0.5) / n - 0.5) * 70 })));
/** One low flower for a fuller garden, standing on y = 0. Three sorts, all small and fine. */
export function LowFlowerArt({ sort, palette, fine = true }: { sort: number; palette: GardenPalette; fine?: boolean }) {
  const green = fine ? tones.stem : palette.leaf;
  if (sort % 3 === 0) return <><Path d="M0 2Q-1.6 -9 0.6 -21M0 1Q4 -7 7 -14M0 1Q-4 -5 -7.6 -11" stroke={green} strokeWidth={1.1} strokeLinecap="round" fill="none" /><Path d={blades(5, 9, 2)} fill={green} />{([[0.6, -22, 1, 0.62], [7, -15, 0.74, 0.8], [-7.6, -12, 0.66, 0.5]] as const).map(([x, y, k, t], i) => <G key={i} transform={`translate(${x} ${y}) rotate(${i * 19 - 14}) scale(${k} ${k * t})`}><Path d={daisyBack} fill={tones.daisy} /><Path d={str(blob(0, -0.4, 2.3, 2.3))} fill={tones.daisyHeart} /></G>)}</>;
  if (sort % 3 === 1) return <><Path d={blades(7, 15, 4)} fill={green} />{([[0, 0, 1], [6, 2, 0.78]] as const).map(([x, y, k], i) => <G key={i} transform={`translate(${x} ${y}) scale(${k})`}><Path d="M0 2L0 -12" stroke={green} strokeWidth={1.2} /><Path d={dots(muscari)} stroke={tones.muscariDeep} strokeWidth={3.5} strokeLinecap="round" /><Path d={dots(muscari.map(([mx, my]) => [mx - 0.5, my - 0.5] as const))} stroke={tones.muscari} strokeWidth={2.1} strokeLinecap="round" /></G>)}</>;
  return <><Path d="M0 2Q1 -6 0 -13M0 0Q-5 -5 -7 -10M0 0Q5 -4 8 -11" stroke={green} strokeWidth={1.1} strokeLinecap="round" fill="none" /><Path d={str(...[-64, -34, 30, 62].map((rot, i) => place(petal(9 - i % 2, 6, 0.6, 0.5, 0.3), { rot })))} fill={fine ? tones.meadow : palette.leaf} />{([[0, -14, 0.82], [-7, -11, 0.62], [8, -12, 0.68]] as const).map(([x, y, k], i) => <G key={i} transform={`translate(${x} ${y}) rotate(${i * 31}) scale(${k} ${k * 0.78})`}><Path d={str(...[0, 72, 144, 216, 288].map(rot => place(petal(6.6, 5.6, 0.66, 0.9, 0.3), { rot })))} fill={i ? tones.geraniumDeep : tones.geranium} /><Path d="M0 0h0.01" stroke={tones.daisy} strokeWidth={2.2} strokeLinecap="round" /></G>)}</>;
}

/* ---------------- grasses and seed heads: the quiet planting between the flowers ---------------- */

export type Wild = 'plume' | 'umbel' | 'pods' | 'blades';
type WildInk = Readonly<{ stem: string; body: string; lit: string }>;
export const wildInk: Readonly<Record<Wild, WildInk>> = {
  plume: { stem: tones.blade, body: tones.plume, lit: tones.plumeLit }, umbel: { stem: tones.stem, body: tones.umbelShade, lit: tones.umbel },
  pods: { stem: tones.stem, body: tones.podDeep, lit: tones.pod }, blades: { stem: tones.meadow, body: tones.blade, lit: tones.bladeLit },
};
const clampUnit = (v: number) => Math.min(1, Math.max(0, v));
type Drawn = Readonly<{ stems: string; body: string; lit: string; stroke: number }>;
/** A clump `tall` high, standing on the origin. Everything is a handful of paths, so a clump costs very little to draw. */
export function drawWild(kind: Wild, tall: number, seed: number, spread = 1): Drawn {
  const r = (i: number) => noise(i + seed * 13);
  const stalk = (i: number, n: number, h: number) => { const lean = (((i + 0.5) / n - 0.5) * 0.62 + r(i) * 0.08) * spread, tip: P = [lean * h * (0.9 + 0.3 * Math.abs(lean)), -h * (1 - lean * lean * 0.5)]; return { foot: [lean * 9, 2] as P, tip, bend: [lean * h * 0.18, -h * 0.62] as P, lean }; };
  const path = ({ foot, tip, bend }: ReturnType<typeof stalk>) => `M${foot[0].toFixed(1)} ${foot[1]}Q${bend[0].toFixed(1)} ${bend[1].toFixed(1)} ${tip[0].toFixed(1)} ${tip[1].toFixed(1)}`;
  if (kind === 'blades' || kind === 'plume') {
    const n = kind === 'blades' ? 11 : 9, h = kind === 'blades' ? tall : tall * 0.56;
    const leaf = (i: number) => { const lean = (((i + 0.5) / n - 0.5) * 1.5 + r(i) * 0.12) * spread, l = h * (0.72 + 0.28 * Math.abs(r(i * 3))), w = Math.max(1.6, tall * 0.016), x = lean * l * 0.74, y = -l * (1 - Math.abs(lean) * 0.34); return `M${(lean * 6 - w / 2).toFixed(1)} 2Q${(x * 0.2).toFixed(1)} ${(y * 0.96).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}Q${(x * 0.2 + w * 1.3).toFixed(1)} ${(y * 0.8).toFixed(1)} ${(lean * 6 + w / 2).toFixed(1)} 2Z`; };
    const all = [...Array(n)].map((_, i) => leaf(i)), odd = all.filter((_, i) => i % 2).join(''), even = all.filter((_, i) => i % 2 === 0).join('');
    if (kind === 'blades') return { stems: '', body: even, lit: odd, stroke: 0 };
    const plumes = [...Array(5)].map((_, i) => stalk(i, 5, tall * (0.84 + 0.16 * Math.abs(r(i * 5 + 2)))));
    // Each plume is a feather of fine hairs lying close along the arching end of its stalk.
    const hair = (every: number) => plumes.map(({ tip, bend }, p) => [...Array(26)].map((_, j) => {
      const t = 0.5 + (j / 25) * 0.5, u = 1 - t, x = 2 * u * t * bend[0] + t * t * tip[0], y = 2 * u * t * bend[1] + t * t * tip[1], tx = 2 * u * bend[0] + 2 * t * (tip[0] - bend[0]), ty = 2 * u * bend[1] + 2 * t * (tip[1] - bend[1]);
      const side = (j + every) % 2 ? 1 : -1, a = Math.atan2(ty, tx) + side * (0.12 + 0.3 * Math.abs(noise(j + p * 7 + every))), l = tall * 0.1 * Math.sin(Math.PI * clampUnit((t - 0.4) / 0.74)) + 1.2;
      return `M${x.toFixed(1)} ${y.toFixed(1)}l${(Math.cos(a) * l).toFixed(1)} ${(Math.sin(a) * l).toFixed(1)}`;
    }).join('')).join('');
    return { stems: plumes.map(path).join(''), body: hair(0), lit: hair(1), stroke: Math.max(0.6, tall * 0.0046) };
  }
  if (kind === 'umbel') {
    const heads = [...Array(3)].map((_, i) => stalk(i, 3, tall * [0.86, 1, 0.72][i]!)), rays: string[] = [], back: P[] = [], front: P[] = [];
    heads.forEach(({ tip, lean }, i) => { const w = tall * [0.105, 0.13, 0.09][i]!; [...Array(11)].forEach((_, j) => { const a = ((j + 0.5) / 11 - 0.5) * 2, x = tip[0] + a * w + lean * 4, y = tip[1] - w * (0.62 - a * a * 0.3) + noise(j + i) * 1.2; rays.push(`M${tip[0].toFixed(1)} ${(tip[1] + 2).toFixed(1)}L${x.toFixed(1)} ${y.toFixed(1)}`); [[-2.4, 0.6], [0, -1.2], [2.4, 0.5], [0.2, 1.6]].forEach(([dx, dy], q) => ((j + q) % 3 ? front : back).push([x + dx! * w * 0.05, y + dy! * w * 0.055])); }); });
    return { stems: heads.map(path).join('') + rays.join(''), body: dots(back), lit: dots(front), stroke: Math.max(1.8, tall * 0.019) };
  }
  const pods = [...Array(4)].map((_, i) => ({ ...stalk(i, 4, tall * (0.7 + 0.3 * Math.abs(r(i * 3 + 1)))), k: tall * 0.0062 }));
  const urn: Shape = [['M', -1.4, 1], ['C', -7, 0, -7.6, -8, -4.4, -11.4], ['L', 4.4, -11.4], ['C', 7.6, -8, 7, 0, 1.4, 1], ['Z']], lid: Shape = [['M', -7.4, -11.4], ['Q', 0, -9.4, 7.4, -11.4], ['Q', 4, -14.6, 0, -14.8], ['Q', -4, -14.6, -7.4, -11.4], ['Z']], shine: Shape = [['M', -3.6, -8.6], ['C', -5.6, -6, -4.8, -2, -2.4, -0.6], ['C', -3, -3.4, -2.6, -6, -1.4, -9], ['Z']];
  const put = (s: Shape) => str(...pods.map(({ tip, lean, k }) => place(s, { x: tip[0], y: tip[1], rot: lean * 60, sx: k, sy: k })));
  return { stems: pods.map(path).join(''), body: put(urn) + put(lid), lit: put(shine), stroke: 0 };
}
export function WildArt({ kind, tall, seed, ink = wildInk[kind], spread }: { kind: Wild; tall: number; seed: number; ink?: WildInk; spread?: number }) {
  const { stems, body, lit, stroke } = useMemo(() => drawWild(kind, tall, seed, spread), [kind, tall, seed, spread]), line = Math.max(0.9, tall * 0.0085);
  return <>{stems ? <Path d={stems} stroke={ink.stem} strokeWidth={kind === 'umbel' ? line * 0.86 : line} strokeLinecap="round" fill="none" /> : null}
    {stroke ? <><Path d={body} stroke={ink.body} strokeWidth={stroke} strokeLinecap="round" fill="none" /><Path d={lit} stroke={ink.lit} strokeWidth={stroke} strokeLinecap="round" fill="none" /></> : <><Path d={body} fill={ink.body} /><Path d={lit} fill={ink.lit} /></>}</>;
}
/** A soft shade at the foot of a clump, where the planting is densest. */
export const FootShade = ({ id, width, tall, color }: { id: string; width: number; tall: number; color: string }) => <><Defs><LinearGradient id={id} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={color} stopOpacity={0} /><Stop offset="1" stopColor={color} stopOpacity={0.9} /></LinearGradient></Defs><Path d={`M0 ${-tall}H${width}V2H0Z`} fill={`url(#${id})`} /></>;
