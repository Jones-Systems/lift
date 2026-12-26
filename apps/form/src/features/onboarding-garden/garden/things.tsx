// What the equipment becomes, and the visitors: real garden things at their real proportions, softly shaded. Every
// drawing stands on y = 0 with its middle at x = 0.
import { Defs, G, LinearGradient, Path, Stop } from 'react-native-svg';
import type { GardenPalette } from '../tokens';
import { blob, dots, noise, petal, place, smooth, str } from './geom';
import { leaves, tones } from './scenetokens';

const Shade = ({ id, x0 = 0, y0 = 0, x1 = 0, y1 = 0, stops }: { id: string; x0?: number; y0?: number; x1?: number; y1?: number; stops: readonly (readonly [number, string])[] }) =>
  <Defs><LinearGradient id={id} x1={x0} y1={y0} x2={x1} y2={y1} gradientUnits="userSpaceOnUse">{stops.map(([o, c]) => <Stop key={o} offset={String(o)} stopColor={c} />)}</LinearGradient></Defs>;

/** Dumbbells: a pair of weathered stones, about 46 wide. */
const stoneA = str(smooth([[-23, 1], [-24, -6], [-19, -14], [-10, -18], [-1, -15], [4, -7], [4, 1], [-9, 3]], true)), stoneB = str(smooth([[2, 2], [2, -5], [7, -11], [15, -13], [22, -8], [24, 0], [14, 3]], true));
export const StonesArt = () => <>
  <Shade id="stone" x0={-16} y0={-18} x1={4} y1={4} stops={[[0, tones.stoneLit], [0.5, tones.stone], [1, tones.stoneDeep]]} />
  <Path d={stoneA} fill="url(#stone)" /><Path d={stoneB} fill={tones.stoneDeep} /><Path d="M4.6 -5C7 -10 12 -11.6 17 -10.4C13 -8.6 8 -8 4.6 -5Z" fill={tones.stone} />
  <Path d="M-15 -12C-12 -9 -13 -5 -10 -1M-3 -11C-5 -8 -3 -5 -4 -2" stroke={tones.stoneDeep} strokeWidth={0.8} strokeLinecap="round" fill="none" opacity={0.6} />
</>;

/** Kettlebell: a galvanised watering can, about 70 wide. */
export const CanArt = ({ fine }: { fine: boolean }) => <>
  {fine ? <Shade id="tin" x0={-19} x1={11} stops={[[0, tones.tinDeep], [0.3, tones.tinLit], [0.62, tones.tin], [1, tones.tinDeep]]} /> : null}
  <Path d="M-15 -24C-32 -28 -34 -4 -17.4 -4.6" stroke={tones.tinDeep} strokeWidth={2.6} strokeLinecap="round" fill="none" /><Path d="M-12 -25C-9 -40 5 -40 8 -25" stroke={tones.tinDeep} strokeWidth={2.4} strokeLinecap="round" fill="none" />
  <Path d="M8 -3.4C17 -7 24 -20 31.4 -31L34.4 -29C28 -17 21 -2 8 2Z" fill={tones.tin} /><Path d="M9 -22L26 -23.6" stroke={tones.tinDeep} strokeWidth={1.5} strokeLinecap="round" />
  <Path d="M27.6 -33.6L38 -26.6L39.6 -30.4C38 -34.6 34 -37 30 -36.8Z" fill={tones.tinDeep} />
  <Path d="M-18.6 -24.4L10.6 -24.4L11.6 2L-19.6 2Z" fill={fine ? 'url(#tin)' : tones.tin} /><Path d="M-18.6 -24.4C-14 -28 6 -28 10.6 -24.4C6 -21.8 -14 -21.8 -18.6 -24.4Z" fill={tones.tinDeep} />
  <Path d="M-18.8 -18.6H10.9M-19.4 -1.4H11.4" stroke={fine ? tones.tinLit : tones.tinDeep} strokeWidth={1.2} opacity={0.9} />
</>;

/** Bench: a slim slatted garden bench, 86 wide. */
export const BenchArt = ({ fine }: { fine: boolean }) => <>
  <Path d="M-36 2L-35 -46M36 2L35 -46" stroke={tones.woodDeep} strokeWidth={2.6} strokeLinecap="round" />
  <Path d={[...Array(fine ? 13 : 7)].map((_, i, a) => { const x = -30 + (60 * i) / (a.length - 1); return `M${x.toFixed(1)} -44V-26`; }).join('')} stroke={tones.wood} strokeWidth={fine ? 1.7 : 2.6} />
  <Path d="M-37 -47.6Q0 -52 37 -47.6L37 -43.6Q0 -47.8 -37 -43.6Z" fill={tones.wood} /><Path d="M-35 -27.6H35V-25H-35Z" fill={tones.wood} />
  <Path d="M-41 -31.6L-34 -34M41 -31.6L34 -34M-40.4 -31V2M40.4 -31V2" stroke={tones.wood} strokeWidth={2.6} strokeLinecap="round" /><Path d="M-42 -20.6L42 -20.6L43 -13.4L-43 -13.4Z" fill={tones.woodLit} /><Path d="M-43 -13.4H43V-10.8H-43Z" fill={tones.woodDeep} />
  {fine ? <Path d="M-42.2 -18.2H42.2M-42.6 -15.8H42.6" stroke={tones.woodDeep} strokeWidth={0.7} opacity={0.6} /> : null}{fine ? <Path d="M-34 -46.4Q0 -50.6 34 -46.4" stroke={tones.woodLit} strokeWidth={0.9} fill="none" /> : null}
</>;

/** Bands: clematis climbing a slim obelisk, 44 wide and 98 tall. */
const vineLine = [[-6, 2], [-17, -10], [-4, -22], [12, -31], [2, -43], [-10, -51], [-1, -62], [6, -70], [0, -80], [-3, -88]] as const;
const vineLeaves = vineLine.slice(1, -1).flatMap(([x, y], i) => [-1, 1].map(d => ({ x: x + d * 1.4, y: y + noise(i + d) * 3, rot: d * (62 + noise(i * 3 + d) * 26), k: 1 - i * 0.05 })));
export function VineArt({ palette, fine }: { palette: GardenPalette; fine: boolean }) {
  const set = (odd: number) => str(...vineLeaves.filter((_, i) => i % 2 === odd).map(({ x, y, rot, k }) => place(petal(12.5 * k, 6.6 * k, 0.4, 0.02, 0.4), { x, y, rot })));
  return <>
    <Path d="M-18 2L-2 -92M18 2L2 -92M-14.4 -20H14.4M-10.6 -43H10.6M-6.8 -65H6.8" stroke={tones.woodDeep} strokeWidth={1.7} strokeLinecap="round" /><Path d={str(blob(0, -95, 2.4, 2.4))} fill={tones.woodDeep} />
    <Path d={str(smooth(vineLine))} stroke={fine ? leaves.dahlia.shade : palette.stem} strokeWidth={1.8} strokeLinecap="round" fill="none" />
    <Path d={set(0)} fill={fine ? leaves.dahlia.lit : palette.leaf} /><Path d={set(1)} fill={fine ? leaves.sunflower.lit : palette.leafLight} />
    {([[-15, -12, 5.4, 4], [11, -29, 5, 30], [-9, -49, 4.8, 12], [7, -44, 4, 50], [5, -69, 4.2, 22], [-2, -84, 3.4, 40]] as const).map(([x, y, r, turn], i) => <G key={i} transform={`translate(${x} ${y}) rotate(${turn}) scale(1 0.86)`}><Path d={str(...[0, 60, 120, 180, 240, 300].map(rot => place(petal(r * 1.3, r * 0.86, 0.5, 0.06, 0.3), { rot })))} fill={i % 3 === 1 ? tones.palePeach : tones.daisy} /><Path d={dots([[0, 0], [1, 0.6], [-0.9, 0.7]])} stroke={tones.pollen} strokeWidth={1.5} strokeLinecap="round" /></G>)}
  </>;
}

/** One bamboo cane with faint nodes, `tall` high. */
export const CaneArt = ({ tall }: { tall: number }) => <>
  <Path d={`M0 6L0 ${-tall}`} stroke={tones.caneDeep} strokeWidth={3} strokeLinecap="round" /><Path d={`M-0.5 5L-0.5 ${-tall + 0.6}`} stroke={tones.cane} strokeWidth={1.8} strokeLinecap="round" />
  {[0.2, 0.44, 0.66, 0.87].map(t => <Path key={t} d={`M-1.7 ${-tall * t}H1.7`} stroke={tones.caneDeep} strokeWidth={1.1} strokeLinecap="round" />)}
</>;
/** Garden twine: two turns round the stem, two round the cane, crossed between them. `half` is half the way between. */
export const TieArt = ({ half }: { half: number }) => { const a = half, d = `M${-a - 2.4} -1.8Q${-a} -0.6 ${-a + 2.4} -1.8L${a - 2.4} 1.8Q${a} 3 ${a + 2.4} 1.8M${-a - 2.4} 1.4Q${-a} 2.6 ${-a + 2.4} 1.4L${a - 2.4} -1.8Q${a} -0.8 ${a + 2.4} -2M0.2 0C0.8 2 -0.4 3.4 0.6 5.6`; return <>
  <Path d={d} stroke={tones.twineDeep} strokeWidth={1.9} strokeLinecap="round" fill="none" /><Path d={d} stroke={tones.twine} strokeWidth={1.1} strokeLinecap="round" fill="none" /></>; };

/** A small butterfly at rest, seen from the side with its wings closed. About 16 wide, feet on y = 0. */
export const ButterflyWing = ({ sort }: { sort: number }) => { const [main, lit] = sort ? [tones.wingB, tones.wingBLit] : [tones.wing, tones.wingLit]; return <>
  <Path d="M-0.6 -2C-3.6 -7 -5.6 -13 -4.4 -17.4C0.4 -18.6 7 -15.4 9.6 -10.6C8 -7 4 -3.6 -0.6 -2Z" fill={main} /><Path d="M-0.4 -2C4 -4.6 9 -8 11.4 -6.6C13.4 -4 11 0.8 7 1.6C4 1.6 1 -0.2 -0.4 -2Z" fill={lit} />
  <Path d="M-4.4 -17.4C0.4 -18.6 7 -15.4 9.6 -10.6C5.6 -13 0.6 -15.6 -4.4 -17.4Z" fill={tones.wingEdge} opacity={0.75} /><Path d="M-0.6 -2.4L1.4 -14.6M-0.4 -2.4L5.4 -12M0.4 -2L9.6 -5.6M0.4 -1.8L8.4 0" stroke={tones.wingEdge} strokeWidth={0.5} strokeLinecap="round" opacity={0.6} /><Path d={dots([[2.4, -11.6], [8, -4.6]])} stroke={tones.wingEdge} strokeWidth={1.7} strokeLinecap="round" opacity={0.7} />
</>; };
export const ButterflyBody = () => <Path d="M-5 -3.4L3.6 -1.4M-5 -3.4C-6.6 -5.4 -8 -7 -10 -7.6M-5 -3.4C-7 -4.6 -8.8 -5 -10.6 -4.6M-2 -2.4L-2.6 0M0 -2L0.4 0" stroke={tones.body} strokeWidth={0.9} strokeLinecap="round" fill="none" />;
export const ButterflyArt = ({ sort }: { sort: number }) => <><ButterflyWing sort={sort} /><ButterflyBody /></>;

/** A robin facing left at rest, about 36 long, feet on y = 0. */
export const RobinArt = () => <>
  <Shade id="robin-back" x0={-6} y0={-28} x1={8} y1={-6} stops={[[0, tones.robinBack], [1, tones.robinWing]]} /><Shade id="robin-breast" x0={-12} y0={-22} x1={-3} y1={-6} stops={[[0, tones.robinBreastLit], [1, tones.robinBreast]]} />
  <Path d="M-1.8 -4L-2.6 -0.4M2 -4L1.8 -0.4M-5 0L-0.8 -0.2M-0.4 0L4 -0.2" stroke={tones.beak} strokeWidth={0.8} strokeLinecap="round" />
  <Path d="M8 -12.6L22.6 -13.4L22.4 -10.8L9.4 -8Z" fill={tones.robinWing} />
  <Path d="M-11.6 -21C-11.6 -25.6 -8 -28.4 -4 -28C0.6 -27.6 2.6 -23.6 5.4 -20C9 -16 12 -12.6 11 -9.4C9.6 -5.4 4.6 -3.2 -0.4 -3.2C-6 -3.4 -10.4 -8 -11.8 -14C-12.4 -17 -12 -19 -11.6 -21Z" fill="url(#robin-back)" />
  <Path d="M-8.6 -7.4C-5 -5.8 0.6 -5.8 4.4 -7.4C3.8 -4.4 1.6 -3.2 -0.8 -3.2C-4 -3.2 -6.8 -4.8 -8.6 -7.4Z" fill={tones.robinBelly} />
  <Path d="M-11.4 -23C-8.6 -25.4 -4.4 -24.6 -3 -21.6C-1.6 -18 -1.8 -12 -4 -8C-7.4 -6.4 -10.4 -9.6 -11.7 -14C-12.6 -17.6 -12.2 -21 -11.4 -23Z" fill={tones.robinGrey} /><Path d="M-11.5 -22.6C-9 -24.4 -5.6 -23.8 -4.3 -21.2C-3 -18 -3.2 -12.4 -5.2 -8.8C-8 -7.8 -10.6 -10.4 -11.7 -14C-12.6 -17.6 -12.2 -21 -11.5 -22.6Z" fill="url(#robin-breast)" />
  <Path d="M0.6 -19C5.4 -18.6 10 -14 13.4 -9.6C8 -8.4 1.4 -10 0 -14.6C-0.4 -16.4 -0.2 -18 0.6 -19Z" fill={tones.robinWing} /><Path d="M2.4 -15C5.4 -13 8.6 -11 12 -9.8M3 -12.4C5 -11.2 7.4 -10 9.6 -9.4" stroke={tones.robinBack} strokeWidth={0.7} strokeLinecap="round" fill="none" />
  <Path d="M-11.3 -23L-15.6 -21.4L-11.6 -20.6Z" fill={tones.beak} /><Path d="M-7.6 -23.6h0.01" stroke={tones.beak} strokeWidth={2} strokeLinecap="round" />
</>;

/** A spade left standing in the soil; the robin's perch. 62 tall. */
export const SpadeArt = () => <>
  <Path d="M0 -8L0 -55" stroke={tones.wood} strokeWidth={3.2} strokeLinecap="round" /><Path d="M-0.9 -10L-0.9 -54" stroke={tones.woodLit} strokeWidth={0.9} strokeLinecap="round" /><Path d="M-7 -62H7M-6 -61C-6 -56 -3 -54.6 0 -54C3 -54.6 6 -56 6 -61" stroke={tones.woodDeep} strokeWidth={2.6} strokeLinecap="round" fill="none" />
  <Path d="M-1.8 -20L1.8 -20L2.4 -14L9.4 -14L8.8 6C5 11 -5 11 -8.8 6L-9.4 -14L-2.4 -14Z" fill={tones.iron} /><Path d="M0 -14L9.4 -14L8.8 6C6 9.6 3 10 0 10Z" fill={tones.ironDeep} opacity={0.7} />
</>;

export const PuddleArt = ({ big }: { big: boolean }) => { const w = big ? 34 : 24; return <><Path d={str(smooth([[-w, 0.6], [-w * 0.7, -2.6], [-w * 0.1, -3.4], [w * 0.6, -2.8], [w, 0], [w * 0.62, 2.8], [-w * 0.3, 3.4]], true))} fill={tones.puddle} /><Path d={str(smooth([[-w * 0.66, -0.8], [-w * 0.1, -1.9], [w * 0.36, -1.4], [-w * 0.1, -0.4]], true))} fill={tones.puddleLit} /></>; };
/** Dew: a glint of water on a leaf, no more than a highlight. */
export const DewArt = ({ r }: { r: number }) => <><Path d="M0 0h0.01" stroke={tones.dewShade} strokeWidth={r * 2} strokeLinecap="round" opacity={0.55} /><Path d={`M${-r * 0.2} ${-r * 0.24}h0.01`} stroke={tones.dew} strokeWidth={r * 1.2} strokeLinecap="round" /></>;
