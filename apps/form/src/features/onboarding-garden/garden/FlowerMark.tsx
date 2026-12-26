// Small still marks for answers, plan slips and labels: a flower head with a hint of stem, and the garden's other parts.
import Svg, { Defs, G, Path, RadialGradient, Stop } from 'react-native-svg';
import { palettes, type FlowerKind, type GardenPalette } from '../tokens';
import { CloverArt, LeafArt, MoundArt, RootArt, SproutArt } from './foliage';
import { blob, dots, petal, place, ring, str } from './geom';
import { HeadArt, type Aim } from './heads';
import { ButterflyArt, CanArt, BenchArt, RobinArt, StonesArt, TieArt, VineArt } from './things';
import { CottageArt, GlasshouseArt, TreesArt } from './places';
import { petals, tones } from './scenetokens';

const look = (clear?: boolean) => palettes[clear ? 'clear' : 'standard'];
/** Where each open head sits in a 100 by 100 mark: x, y of the stem tip and scale. */
const seat: Readonly<Record<FlowerKind, readonly [number, number, number]>> = {
  sunflower: [50, 48, 0.8], bellflower: [50, 84, 0.78], poppy: [50, 70, 0.8], dahlia: [50, 55, 0.78], tulip: [50, 80, 0.98],
};
const straight: Aim = { flip: 1, toward: -20, seen: 0.96 };

export function FlowerMark({ kind, size, open = 1, clear }: { kind: FlowerKind; size: number; open?: number; clear?: boolean }) {
  const palette = look(clear), [x, y, k] = seat[kind], shut = open < 0.3, grown = shut ? 1.35 : open < 0.6 ? 1.12 : 1;
  return <Svg width={size} height={size} viewBox="0 0 100 100" accessible={false} focusable={false}>
    <Path d={`M${x - 1} 100C${x + 2} ${(100 + y) / 2} ${x} ${y + 6} ${x} ${y}`} stroke={clear ? palette.stem : tones.stem} strokeWidth={size < 44 ? 5 : 3.8} strokeLinecap="round" fill="none" />
    <G transform={`translate(${x} ${y}) scale(${k * grown})`}><HeadArt kind={kind} open={open} palette={palette} fine={!clear} aim={straight} /></G>
  </Svg>;
}

export type Part = 'leaf' | 'roots' | 'stones' | 'can' | 'vine' | 'bench' | 'butterfly' | 'home' | 'glasshouse' | 'trees' | 'cane' | 'rain'
  | 'robin' | 'fireflies' | 'sun' | 'seed' | 'sprout' | 'clover';

const rays = str(...ring(petal(13, 4.6, 0.4, 0.2, 0.7), 14, { r0: 29 })), glints = dots([[36, 40], [63, 30], [58, 62], [30, 67], [74, 50]]);
function drawPart(part: Part, palette: GardenPalette, fine: boolean) {
  const green = fine ? tones.stem : palette.stem, leaf = (at: string) => <G transform={at}><LeafArt kind="sunflower" palette={palette} fine={fine} /></G>;
  switch (part) {
    case 'leaf': return leaf('translate(12 74) rotate(-38) scale(0.92)');
    case 'roots': return <><Path d="M6 36C28 30 72 30 94 36L94 42L6 42Z" fill={fine ? tones.meadow : palette.grass} /><G transform="translate(50 42) scale(1.45 2.2)">{([0, 1] as const).map(set => <RootArt key={set} set={set} palette={{ ...palette, root: tones.seedCoat }} weight={0.95} />)}</G><Path d="M50 38C49 26 51 18 50 10" stroke={green} strokeWidth={4} strokeLinecap="round" fill="none" />{leaf('translate(50 26) rotate(-34) scale(0.34)')}{leaf('translate(50 32) scale(-1 1) rotate(-30) scale(0.3)')}</>;
    case 'stones': return <G transform="translate(50 74) scale(1.86)"><StonesArt /></G>;
    case 'can': return <G transform="translate(45 80) scale(1.36)"><CanArt fine={fine} /></G>;
    case 'vine': return <G transform="translate(50 97) scale(0.95)"><VineArt palette={palette} fine={fine} /></G>;
    case 'bench': return <G transform="translate(50 82) scale(1.06)"><BenchArt fine={fine} /></G>;
    case 'butterfly': return <G transform="translate(46 80) scale(3.6)"><ButterflyArt sort={0} /></G>;
    case 'home': return <G transform="translate(47 88) scale(0.88)"><CottageArt fine={fine} /></G>;
    case 'glasshouse': return <G transform="translate(50 84) scale(0.84)"><GlasshouseArt fine={fine} /></G>;
    case 'trees': return <G transform="translate(50 92) scale(0.94)"><TreesArt fine={fine} /></G>;
    case 'cane': return <><Path d="M36 98C41 68 35 40 41 12" stroke={green} strokeWidth={5} strokeLinecap="round" fill="none" />{leaf('translate(38 74) scale(-1 1) rotate(-34) scale(0.3)')}{leaf('translate(40 30) scale(-1 1) rotate(-30) scale(0.26)')}<Path d="M65 98L61 6" stroke={tones.caneDeep} strokeWidth={6.6} strokeLinecap="round" /><Path d="M64.4 98L60.4 7" stroke={tones.cane} strokeWidth={4} strokeLinecap="round" /><G transform="translate(51 52) scale(2.1)"><TieArt half={5.4} /></G></>;
    case 'rain': return <>{([[26, 40, 1], [50, 30, 1.16], [74, 42, 1], [38, 74, 0.86], [63, 76, 0.9]] as const).map(([x, y, k], i) => <G key={i} transform={`translate(${x} ${y}) scale(${k})`}><Path d={str(place(petal(27, 14, 0.36, 0, 0.8), { y: 13 }))} fill={i % 2 ? tones.rain : tones.dewShade} /><Path d="M-3.4 6C-3.6 2 -2.6 -1 -1 -4" stroke={tones.dew} strokeWidth={1.8} strokeLinecap="round" fill="none" /></G>)}</>;
    case 'robin': return <G transform="translate(46 80) scale(2.2)"><RobinArt /></G>;
    case 'fireflies': return <><Path d={str(blob(50, 50, 42, 42))} fill={tones.dusk} /><Path d="M10 62C24 52 40 60 56 56C70 52 82 58 90.4 62A42 42 0 0 1 9.6 62Z" fill={tones.muscariDeep} opacity={0.7} /><Path d={glints} stroke={tones.fireflyHalo} strokeWidth={12} strokeLinecap="round" opacity={0.36} /><Path d={glints} stroke={tones.firefly} strokeWidth={5} strokeLinecap="round" /></>;
    case 'sun': return <><Defs><RadialGradient id="mark-sun" cx="44" cy="42" r="28" fx="44" fy="42" gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor={tones.glow} /><Stop offset="1" stopColor={petals.sunflower.mid} /></RadialGradient></Defs><G transform="translate(50 50)"><Path d={rays} fill={petals.sunflower.low} /></G><Path d={str(blob(50, 50, 23, 23))} fill="url(#mark-sun)" /></>;
    case 'seed': return <><Path d={str(place(petal(74, 46, 0.4, 0.03, 0.5), { x: 34, y: 86, rot: 24 }))} fill={tones.seedCoat} /><Path d={str(place(petal(60, 15, 0.42, 0.03, 0.4), { x: 34, y: 79, rot: 18 }))} fill={tones.seedSheen} /><Path d="M45 76C52 60 58 44 61 28" stroke={tones.soilLit} strokeWidth={1.6} strokeLinecap="round" fill="none" opacity={0.8} /></>;
    case 'sprout': return <><G transform="translate(50 88) scale(1.35)"><MoundArt palette={palette} fine={fine} /></G><G transform="translate(50 82) scale(1.7)"><SproutArt palette={palette} fine={fine} /></G></>;
    case 'clover': return <G transform="translate(50 76) scale(1.78)"><CloverArt seed={6} palette={palette} fine={fine} /></G>;
  }
}

export function PartMark({ part, size, clear }: { part: Part; size: number; clear?: boolean }) {
  return <Svg width={size} height={size} viewBox="0 0 100 100" accessible={false} focusable={false}>{drawPart(part, look(clear), !clear)}</Svg>;
}
