// Small still marks for answers, plan slips and labels: a flower head with a hint of stem, and the garden's other parts.
import Svg, { Circle, G, Path } from 'react-native-svg';
import { palettes, type FlowerKind, type GardenPalette } from '../tokens';
import { CloverArt, LeafArt, MoundArt, RootArt, SproutArt } from './foliage';
import { blob, petal, place, ring, str } from './geom';
import { HeadArt } from './heads';
import { ButterflyArt, CanArt, BenchArt, RobinArt, StonesArt, TieArt, VineArt } from './things';
import { CottageArt, GlasshouseArt, TreesArt } from './places';
import { tones } from './scenetokens';

const look = (clear?: boolean) => palettes[clear ? 'clear' : 'standard'];
/** Where each open head sits in a 100 by 100 mark: x, y of the stem tip and scale. */
const seat: Readonly<Record<FlowerKind, readonly [number, number, number]>> = {
  sunflower: [50, 49, 0.78], bellflower: [50, 82, 0.76], poppy: [50, 68, 0.84], dahlia: [50, 53, 0.76], tulip: [50, 76, 0.94],
};

export function FlowerMark({ kind, size, open = 1, clear }: { kind: FlowerKind; size: number; open?: number; clear?: boolean }) {
  const palette = look(clear), [x, y, k] = seat[kind];
  return <Svg width={size} height={size} viewBox="0 0 100 100" accessible={false} focusable={false}>
    <Path d={`M50 100L${x} ${y}`} stroke={palette.stem} strokeWidth={6.5} strokeLinecap="round" />
    <G transform={`translate(${x} ${y}) scale(${k})`}><HeadArt kind={kind} open={open} palette={palette} fine={!clear && size >= 44} /></G>
  </Svg>;
}

export type Part = 'leaf' | 'roots' | 'stones' | 'can' | 'vine' | 'bench' | 'butterfly' | 'home' | 'glasshouse' | 'trees' | 'cane' | 'rain'
  | 'robin' | 'fireflies' | 'sun' | 'seed' | 'sprout' | 'clover';

const rays = str(...ring(petal(17, 11, 0.4, 0.3, 0.6), 10, { r0: 27 }));
function drawPart(part: Part, palette: GardenPalette, fine: boolean) {
  switch (part) {
    case 'leaf': return <G transform="translate(12 78) rotate(-38) scale(0.92)"><LeafArt kind="sunflower" palette={palette} fine={fine} /></G>;
    case 'roots': return <><Path d="M6 34C28 24 72 24 94 34L94 42L6 42Z" fill={palette.grass} /><G transform="translate(50 42) scale(1.45 2.2)">{([0, 1] as const).map(set => <RootArt key={set} set={set} palette={{ ...palette, root: tones.seedCoat }} weight={1.1} />)}</G><Path d="M50 36L50 8" stroke={palette.stem} strokeWidth={6} strokeLinecap="round" /><G transform="translate(50 20) scale(0.34) rotate(-28)"><LeafArt kind="sunflower" palette={palette} fine={false} /></G></>;
    case 'stones': return <G transform="translate(50 82) scale(1.7)"><StonesArt /></G>;
    case 'can': return <G transform="translate(46 86) scale(1.45)"><CanArt fine={fine} /></G>;
    case 'vine': return <G transform="translate(50 96) scale(0.92)"><VineArt palette={palette} fine={fine} /></G>;
    case 'bench': return <G transform="translate(50 84) scale(1.02)"><BenchArt fine={fine} /></G>;
    case 'butterfly': return <G transform="translate(50 54) scale(2.5)"><ButterflyArt sort={0} /></G>;
    case 'home': return <G transform="translate(50 92) scale(0.86)"><CottageArt palette={palette} fine={fine} /></G>;
    case 'glasshouse': return <G transform="translate(50 90) scale(0.8)"><GlasshouseArt palette={palette} fine={fine} /></G>;
    case 'trees': return <G transform="translate(50 94) scale(0.8)"><TreesArt fine={fine} /></G>;
    case 'cane': return <><Path d="M34 98C40 68 34 40 40 14" stroke={palette.leaf} strokeWidth={7} strokeLinecap="round" fill="none" /><Path d="M66 98L62 6" stroke={tones.caneDeep} strokeWidth={9} strokeLinecap="round" /><Path d="M66 98L62 6" stroke={tones.cane} strokeWidth={5.4} strokeLinecap="round" /><G transform="translate(52 50) scale(2.2)"><TieArt half={6.4} /></G></>;
    case 'rain': return <><Path d="M22 48C10 48 8 32 21 30C22 14 44 10 51 22C60 14 76 20 75 32C90 32 91 48 78 48Z" fill={tones.rain} opacity={0.5} /><Path d="M26 48C16 48 14 36 25 34C28 22 46 20 52 30C61 24 72 28 72 36C84 37 84 48 76 48Z" fill={tones.dew} />{([[28, 62], [50, 58], [72, 62], [39, 80], [61, 80]] as const).map(([x, y], i) => <Path key={i} d={str(place(petal(17, 11, 0.4, 0.05, 0.7), { x, y: y + 9 }))} fill={tones.rain} />)}</>;
    case 'robin': return <G transform="translate(48 82) scale(1.9)"><RobinArt /></G>;
    case 'fireflies': return <><Path d={str(blob(50, 50, 42, 42))} fill={tones.dusk} />{([[34, 40, 9], [62, 32, 6.5], [56, 64, 10], [30, 66, 5.5], [73, 53, 5]] as const).map(([x, y, r], i) => <G key={i}><Circle cx={x} cy={y} r={r * 1.7} fill={tones.glowHalo} opacity={0.35} /><Circle cx={x} cy={y} r={r * 0.8} fill={tones.glow} /></G>)}</>;
    case 'sun': return <><G transform="translate(50 50)"><Path d={rays} fill={palette.flower.sunflower[1]} /></G><Circle cx={50} cy={50} r={24} fill={palette.sun} /></>;
    case 'seed': return <><Path d={str(place(petal(74, 50, 0.4, 0.05, 0.5), { x: 34, y: 86, rot: 24 }))} fill={tones.seedCoat} /><Path d={str(place(petal(56, 15, 0.45, 0.05, 0.4), { x: 36, y: 78, rot: 20 }))} fill={tones.seedLight} /></>;
    case 'sprout': return <><G transform="translate(50 88) scale(1.35)"><MoundArt palette={palette} /></G><G transform="translate(50 79) scale(1.72)"><SproutArt palette={palette} /></G></>;
    case 'clover': return <G transform="translate(50 82) scale(1.68)"><CloverArt seed={2} palette={palette} fine={fine} /></G>;
  }
}

export function PartMark({ part, size, clear }: { part: Part; size: number; clear?: boolean }) {
  return <Svg width={size} height={size} viewBox="0 0 100 100" accessible={false} focusable={false}>{drawPart(part, look(clear), !clear)}</Svg>;
}
