// Leaves, roots, clover, grass and the first sprout.
import type { ReactElement } from 'react';
import { Circle, G, Path } from 'react-native-svg';
import type { FlowerKind, GardenPalette } from '../tokens';
import { blob, petal, place, str, type Shape } from './geom';
import { tones } from './scenetokens';

/** The upper half of a petal() shape, for the lighter side of a folded leaf. */
const half = (s: Shape, back = 0): Shape => [s[0]!, s[1]!, s[2]!, ['L', 0, back], ['Z']];
const side = (s: Shape) => place(s, { rot: 90 });

type LeafCut = Readonly<{ body: string; light: string; vein: string; tall: number }>;
const cut = (body: readonly Shape[], light: readonly Shape[], vein: readonly Shape[], tall: number): LeafCut => ({ body: str(...body.map(side)), light: str(...light.map(side)), vein: str(...vein.map(side)), tall });
const vein = (len: number): Shape => [['M', 0, -4], ['L', 0, -len]];

const heart = place(petal(88, 66, 0.36, 0.04, 0.35), { y: -12 }), oval = petal(100, 30, 0.5, 0.04, 0.3), strap = petal(100, 28, 0.44, 0.02, 0.7);
const blade = petal(100, 26, 0.5, 0.05, 0.4), stalk = petal(44, 7, 0.5, 1, 1);
const lobes = [[14, 30], [32, 36], [52, 32]].flatMap(([y, l]) => [-1, 1].map(d => place(petal(l!, 17, 0.55, 0.15, 0.6), { rot: 52 * d, y: -y! })));
const lead = place(petal(62, 38, 0.48, 0.05, 0.3), { y: -38 }), pair = [-56, 56].map(rot => place(petal(42, 26, 0.5, 0.05, 0.3), { rot, y: -34 }));
/** 100 units long, growing to the right from its base at the origin. */
export const leafCuts: Readonly<Record<FlowerKind, LeafCut>> = {
  sunflower: cut([heart, stalk], [half(heart, -12)], [vein(86), [['M', 0, -36], ['L', -20, -54]], [['M', 0, -36], ['L', 20, -54]]], 74),
  bellflower: cut([oval], [half(oval)], [vein(84)], 40),
  poppy: cut([blade, ...lobes], [half(blade), ...lobes.filter((_, i) => i % 2 === 0)], [vein(84)], 76),
  dahlia: cut([lead, ...pair, stalk], [half(lead, -38), pair[0]!], [vein(88)], 80),
  tulip: cut([strap], [half(strap)], [vein(80)], 34),
};

export function LeafArt({ kind, palette, fine }: { kind: FlowerKind; palette: GardenPalette; fine: boolean }): ReactElement {
  const { body, light, vein: v } = leafCuts[kind];
  return <><Path d={body} fill={palette.leaf} />{fine ? <><Path d={light} fill={palette.leafLight} opacity={0.55} /><Path d={v} stroke={palette.leafVein} strokeWidth={2.4} strokeLinecap="round" fill="none" opacity={0.75} /></> : null}</>;
}
const seedLeaf = str(side(petal(64, 40, 0.62, 0.8, 0.25)));
export const SeedLeafArt = ({ palette }: { palette: GardenPalette }) => <><Path d={seedLeaf} fill={palette.leafLight} /><Path d="M8 0L46 0" stroke={palette.leaf} strokeWidth={3} strokeLinecap="round" /></>;

const rootSets = [
  { w: 3, d: 'M0 -5C-1 4 1 11 0 19M0 -2C-4 6 -10 8 -15 16M0 -2C4 6 9 9 14 15' },
  { w: 2.1, d: 'M-3 2C-12 5 -18 5 -26 11M3 2C12 5 19 6 27 10M-9 8C-14 13 -20 13 -23 18M8 8C13 12 19 14 22 18M-15 5C-20 5 -26 4 -31 5' },
  { w: 1.5, d: 'M-20 7C-28 9 -33 10 -40 17M20 6C28 7 34 10 41 15M-26 11C-31 13 -33 17 -35 20M27 10C31 13 33 16 34 20M-6 12C-8 15 -7 18 -9 21M6 12C8 15 7 18 9 21M-30 5C-37 5 -41 8 -46 9M29 7C37 5 42 7 47 9' },
] as const;
/** Shallow roots, at most 22 deep. More experience adds finer strands that reach further to the sides. */
export const RootArt = ({ set, palette, weight = 1 }: { set: 0 | 1 | 2; palette: GardenPalette; weight?: number }) => <Path d={rootSets[set].d} stroke={palette.root} strokeWidth={rootSets[set].w * weight} strokeLinecap="round" fill="none" />;

const trefoil = [0, 120, 240].map(a => str(place(petal(13, 13, 0.62, 0.95, 0.2), { rot: a }))).join('');
/** Low clover for a rest day: three stalks and, now and then, a blossom. About 46 wide, standing on y = 0. */
export function CloverArt({ seed, palette, fine }: { seed: number; palette: GardenPalette; fine: boolean }) {
  const spots = [[-15, -11, 0.86, -14], [1, -17, 1.05, 6], [15, -9, 0.78, 22]] as const;
  return <>
    <Path d="M-6 2Q-8 -6 -15 -11M0 2Q2 -8 1 -17M6 2Q8 -4 15 -9" stroke={palette.stem} strokeWidth={2.2} fill="none" strokeLinecap="round" />
    {spots.map(([x, y, k, r], i) => <G key={i} transform={`translate(${x} ${y}) rotate(${r + seed * 17}) scale(${k})`}><Path d={trefoil} fill={i === 1 ? palette.leafLight : palette.grass} />{fine ? <Circle r={2} fill={palette.leafVein} /> : null}</G>)}
    {seed % 2 === 0 ? <G transform="translate(-4 -25)"><Path d="M2 26Q4 14 0 4" stroke={palette.stem} strokeWidth={1.8} fill="none" /><Path d={str(blob(0, 0, 5.4, 5))} fill={tones.cloverFlower} /><Path d={str(blob(0, -1.6, 3.4, 2.8))} fill={tones.daisy} /></G> : null}
  </>;
}

/** The freshly planted seed: a mound with two seed leaves. Stands on y = 0. */
export const MoundArt = ({ palette }: { palette: GardenPalette }) => <><Path d="M-30 6C-24 -3 -13 -11 0 -11C13 -11 24 -3 30 6Z" fill={palette.root} /><Path d="M-16 1Q-8 -5 2 -5" stroke={palette.earthDeep} strokeWidth={2.4} strokeLinecap="round" fill="none" /></>;
export const SproutArt = ({ palette }: { palette: GardenPalette }) => <>
  <Path d="M0 4C-1 -6 2 -14 0 -25" stroke={palette.leaf} strokeWidth={4.2} strokeLinecap="round" fill="none" />
  <Path d={str(place(petal(23, 14, 0.6, 0.6, 0.25), { rot: -58, y: -24 }))} fill={palette.leafLight} />
  <Path d={str(place(petal(25, 15, 0.6, 0.6, 0.25), { rot: 54, y: -24 }))} fill={palette.grass} />
</>;

const daisyPetals = [...Array(9)].map((_, i) => str(place(petal(8.5, 5, 0.6, 0.8, 0.3), { rot: i * 40 }))).join('');
/** One low flower for a fuller garden, standing on y = 0. Three sorts. */
export function LowFlowerArt({ sort, palette }: { sort: number; palette: GardenPalette }) {
  if (sort % 3 === 0) return <><Path d="M0 2Q-2 -9 0 -20M0 0Q-6 -3 -11 -9M0 0Q5 -3 10 -8" stroke={palette.leaf} strokeWidth={2.4} strokeLinecap="round" fill="none" /><G transform="translate(0 -22)"><Path d={daisyPetals} fill={tones.daisy} /><Circle r={3.4} fill={palette.sun} /></G></>;
  if (sort % 3 === 1) return <><Path d="M0 2Q1 -6 0 -13M0 0Q-6 -4 -9 -12M0 0Q6 -5 9 -13" stroke={palette.leaf} strokeWidth={2.4} strokeLinecap="round" fill="none" /><Path d={str(place(petal(17, 9, 0.5, 0.2, 0.4), { rot: -14, y: -11 }), place(petal(17, 9, 0.5, 0.2, 0.4), { rot: 14, y: -11 }))} fill={tones.crocusDeep} /><Path d={str(place(petal(18, 9, 0.5, 0.2, 0.4), { y: -11 }))} fill={tones.crocus} /></>;
  return <><Path d="M0 2Q2 -8 0 -16M0 0Q-5 -4 -10 -7" stroke={palette.leaf} strokeWidth={2.4} strokeLinecap="round" fill="none" />{([[0, -19, 5.4], [-7, -14, 4.2], [6, -13, 4.4], [1, -12, 3.6]] as const).map(([x, y, r], i) => <G key={i}><Circle cx={x} cy={y} r={r} fill={i % 2 ? tones.phlox : tones.phloxDeep} /><Circle cx={x} cy={y} r={r * 0.36} fill={tones.wingSpot} /></G>)}</>;
}
