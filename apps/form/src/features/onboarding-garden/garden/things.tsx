// What the equipment becomes, and the visitors. Every drawing stands on y = 0 with its middle at x = 0.
import { Circle, G, Path } from 'react-native-svg';
import type { GardenPalette } from '../tokens';
import { blob, petal, place, str } from './geom';
import { tones } from './scenetokens';

/** Dumbbells: a pair of round stones, about 46 wide. */
export const StonesArt = () => <>
  <Path d="M-23 2C-27 -10 -19 -21 -8 -20C3 -20 8 -10 5 2Z" fill={tones.stone} /><Path d="M-19 -6C-18 -14 -11 -17 -6 -15" stroke={tones.stoneLight} strokeWidth={3.4} strokeLinecap="round" fill="none" />
  <Path d="M3 3C-1 -7 5 -16 14 -15C23 -15 27 -6 24 3Z" fill={tones.stoneDeep} /><Path d="M7 -4C8 -10 12 -12 16 -11" stroke={tones.stone} strokeWidth={3} strokeLinecap="round" fill="none" />
  <Path d="M-12 1Q-8 -3 -4 1M10 2Q14 -1 18 2" stroke={tones.stoneDeep} strokeWidth={2} strokeLinecap="round" fill="none" opacity={0.5} />
</>;

/** Kettlebell: a round-bellied watering can, about 56 wide. */
export const CanArt = ({ fine }: { fine: boolean }) => <>
  <Path d="M-14 -31C-14 -47 13 -47 13 -31" stroke={tones.tinDeep} strokeWidth={5} strokeLinecap="round" fill="none" />
  <Path d="M12 -10C22 -14 24 -28 31 -35L37 -30C31 -20 28 -6 12 -2Z" fill={tones.tinDeep} /><Path d="M27 -37L39 -29L41 -33C39 -38 33 -42 29 -41Z" fill={tones.tin} />
  <Path d="M-17 -30L14 -30C22 -20 20 -4 13 2L-15 2C-23 -4 -25 -20 -17 -30Z" fill={tones.tin} /><Path d="M-17 -30L14 -30L15.6 -27.4L-18.4 -27.4Z" fill={tones.tinDeep} />
  {fine ? <Path d="M-15 -22C-18 -14 -17 -8 -13 -3" stroke={tones.tinLight} strokeWidth={4} strokeLinecap="round" fill="none" /> : null}
</>;

/** Bench: a small garden bench, 88 wide. */
export const BenchArt = ({ fine }: { fine: boolean }) => <>
  <Path d="M-37 2L-34 -24M37 2L34 -24M-30 -22L-33 -52M30 -22L33 -52" stroke={tones.woodDeep} strokeWidth={5.4} strokeLinecap="round" />
  <Path d="M-41 -52Q0 -59 41 -52L41 -44Q0 -51 -41 -44Z" fill={tones.wood} /><Path d="M-39 -40Q0 -46 39 -40L39 -33Q0 -39 -39 -33Z" fill={tones.wood} />
  <Path d="M-44 -26L44 -26L42 -18L-42 -18Z" fill={tones.woodLight} /><Path d="M-42 -18L42 -18L41 -14L-41 -14Z" fill={tones.woodDeep} />
  {fine ? <Path d="M-26 -49Q0 -53 24 -49.5M-22 -37.5Q0 -41 26 -37" stroke={tones.woodLight} strokeWidth={1.8} strokeLinecap="round" fill="none" /> : null}
</>;

/** Bands: a vine winding up a little obelisk, 44 wide and 96 tall. */
export function VineArt({ palette, fine }: { palette: GardenPalette; fine: boolean }) {
  const leaves = [[-15, -16, -120], [13, -27, 60], [-12, -42, -100], [11, -52, 74], [-8, -66, -84], [7, -78, 58]] as const;
  return <>
    <Path d="M-19 2L-3 -92M19 2L3 -92M-15 -22L15 -22M-11 -48L11 -48M-7 -70L7 -70" stroke={tones.woodDeep} strokeWidth={3.6} strokeLinecap="round" />
    <Path d="M-8 2C-34 -14 26 -16 12 -30C-2 -42 -28 -36 -10 -52C4 -62 20 -56 7 -70C-2 -78 -12 -78 0 -94C4 -99 10 -97 8 -92" stroke={palette.leaf} strokeWidth={4} strokeLinecap="round" fill="none" />
    {leaves.map(([x, y, rot], i) => <Path key={i} d={str(place(petal(17, 13, 0.4, 0.1, 0.4), { x, y, rot }))} fill={i % 2 ? palette.leafLight : palette.leaf} />)}
    {([[15, -15, 5.4], [-15, -31, 5.8], [14, -42, 5.2], [-10, -58, 5], [9, -66, 4.4]] as const).map(([x, y, r], i) => <G key={i}><Path d={str(...[0, 72, 144, 216, 288].map(rot => place(petal(r * 1.5, r * 1.25, 0.6, 0.8, 0.3), { x, y, rot })))} fill={i % 2 ? tones.daisy : tones.phlox} />{fine ? <Circle cx={x} cy={y} r={r * 0.42} fill={palette.sun} /> : null}</G>)}
  </>;
}

/** One cane with nodes, `tall` high. */
export const CaneArt = ({ tall }: { tall: number }) => <>
  <Path d={`M0 6L0 ${-tall}`} stroke={tones.caneDeep} strokeWidth={5.2} strokeLinecap="round" /><Path d={`M-0.7 5L-0.7 ${-tall}`} stroke={tones.cane} strokeWidth={3.2} strokeLinecap="round" />
  {[0.22, 0.5, 0.78].map(t => <Path key={t} d={`M-3 ${-tall * t}L3 ${-tall * t}`} stroke={tones.caneDeep} strokeWidth={2.2} strokeLinecap="round" />)}
</>;
/** A soft tie round a stem and its cane, `half` the way between them, with a small bow. */
export const TieArt = ({ half }: { half: number }) => <>
  <Path d={`M${-half - 3} -1.6Q0 3 ${half + 3} -1.6L${half + 3} 2.4Q0 7 ${-half - 3} 2.4Z`} fill={tones.tieDeep} />
  <Path d="M-1 3C-4 8 -5 10 -4 14M1 3C4 7 5 10 6 13" stroke={tones.tieDeep} strokeWidth={2.4} strokeLinecap="round" fill="none" />
  <Path d={str(place(petal(10, 8.4, 0.62, 0.6, 0.3), { rot: -76, y: 2 }), place(petal(10, 8.4, 0.62, 0.6, 0.3), { rot: 76, y: 2 }))} fill={tones.tie} /><Circle cx={0} cy={2.2} r={2.5} fill={tones.tieDeep} />
</>;

/** One butterfly wing, right side, hinged on x = 0. */
export const WingArt = ({ sort }: { sort: number }) => { const c = sort ? tones.wingB : tones.wing; return <>
  <Path d="M0 0C6 -14 18 -18 20 -10C21 -3 10 1 0 1Z" fill={c} /><Path d="M0 1C9 0 16 5 12 11C8 15 2 8 0 3Z" fill={c} opacity={0.82} /><Circle cx={13} cy={-9} r={2.3} fill={tones.wingSpot} /><Circle cx={8.6} cy={7} r={1.6} fill={tones.wingSpot} />
</>; };
export const ButterflyBody = () => <><Path d="M0 -7L0 8" stroke={tones.body} strokeWidth={2.8} strokeLinecap="round" /><Path d="M0 -7Q-2 -12 -5 -13M0 -7Q2 -12 5 -13" stroke={tones.body} strokeWidth={1.2} strokeLinecap="round" fill="none" /></>;
export const ButterflyArt = ({ sort }: { sort: number }) => <><G><WingArt sort={sort} /></G><G transform="scale(-1 1)"><WingArt sort={sort} /></G><ButterflyBody /></>;

/** A robin facing left, about 32 wide, feet on y = 0. */
export const RobinArt = () => <>
  <Path d="M-1 -5L-2 0M4 -5L4 0" stroke={tones.beak} strokeWidth={1.7} strokeLinecap="round" />
  <Path d="M9 -14L24 -19L22 -13L10 -7Z" fill={tones.robinWing} />
  <Path d="M-13 -20C-13 -29 -2 -32 4 -26C12 -21 15 -13 10 -7C4 -1 -6 -3 -10 -9C-13 -13 -13 -16 -13 -20Z" fill={tones.robinBack} />
  <Path d="M-13 -20C-12 -25 -5 -25 -3 -20C-1 -13 -1 -8 -3 -4.5C-8 -5.5 -13 -12 -13 -20Z" fill={tones.robinBreast} /><Path d="M-8 -9C-4 -7 3 -6 6 -5C1 -2 -5 -3.6 -8 -7Z" fill={tones.robinBelly} />
  <Path d="M1 -19C8 -19 13 -13 11 -8C6 -8 1 -12 1 -19Z" fill={tones.robinWing} /><Path d="M-13 -22L-18.5 -20L-13 -18.6Z" fill={tones.beak} /><Circle cx={-7.6} cy={-24} r={1.7} fill={tones.beak} /><Circle cx={-8.1} cy={-24.5} r={0.5} fill={tones.daisy} />
</>;

/** A spade left standing in the soil; the robin's perch. 62 tall. */
export const SpadeArt = () => <>
  <Path d="M0 -8L0 -56" stroke={tones.wood} strokeWidth={5} strokeLinecap="round" /><Path d="M-9 -62L9 -62M-7 -60C-7 -54 -3 -52 0 -52C3 -52 7 -54 7 -60" stroke={tones.woodDeep} strokeWidth={4.4} strokeLinecap="round" fill="none" />
  <Path d="M-11 -14L11 -14L10 8C6 14 -6 14 -10 8Z" fill={tones.spadeIron} /><Path d="M0 -14L11 -14L10 8C7 12 3 13 0 13Z" fill={tones.spadeDeep} />
</>;

export const PuddleArt = ({ big }: { big: boolean }) => { const w = big ? 34 : 24; return <><Path d={str(blob(0, 0, w, 5.4))} fill={tones.puddle} /><Path d={str(blob(-w * 0.2, -1.2, w * 0.45, 1.7))} fill={tones.puddleLight} /></>; };
export const DewArt = ({ r }: { r: number }) => <><Circle r={r} fill={tones.dewShade} /><Circle cx={r * 0.14} cy={r * 0.16} r={r * 0.68} fill={tones.puddle} /><Circle cx={-r * 0.3} cy={-r * 0.34} r={r * 0.36} fill={tones.daisy} /></>;
