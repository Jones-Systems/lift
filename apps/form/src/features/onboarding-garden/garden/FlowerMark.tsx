// Small still marks for answers, plan slips and labels: a flower head on its stem, and the garden's other parts.
import Svg, { G, Path } from 'react-native-svg';
import { palettes, type FlowerKind } from '../tokens';
import { HeadArt, type Aim } from './heads';
import { PartArt } from './partmarks';
import { tones } from './scenetokens';

const look = (clear?: boolean) => palettes[clear ? 'clear' : 'standard'];
/** Where each open head sits in a 100 by 100 mark: x, y of the stem tip and scale. */
const seat: Readonly<Record<FlowerKind, readonly [number, number, number]>> = {
  sunflower: [50, 44, 0.72], bellflower: [50, 84, 0.76], poppy: [50, 64, 0.72], dahlia: [50, 51, 0.7], tulip: [50, 76, 0.9],
};
const straight: Aim = { flip: 1, toward: -20, seen: 0.96 };

export function FlowerMark({ kind, size, open = 1, clear }: { kind: FlowerKind; size: number; open?: number; clear?: boolean }) {
  const palette = look(clear), [x, y, k] = seat[kind], grown = open < 0.3 ? 1.5 : open < 0.6 ? 1.3 : 1;
  return <Svg width={size} height={size} viewBox="0 0 100 100" accessible={false} focusable={false}>
    <Path d={`M${x - 1} 100C${x + 2} ${(100 + y) / 2} ${x} ${y + 6} ${x} ${y}`} stroke={clear ? palette.stem : tones.stem} strokeWidth={size < 44 ? 3.8 : 2.8} strokeLinecap="round" fill="none" />
    <G transform={`translate(${x} ${y}) scale(${k * grown})`}><HeadArt kind={kind} open={open} palette={palette} fine={!clear} aim={straight} /></G>
  </Svg>;
}

/** `butterfly` keeps its name in the contract; it stands for training with bodyweight alone, and is drawn as feather grass. */
export type Part = 'leaf' | 'roots' | 'stones' | 'can' | 'vine' | 'bench' | 'butterfly' | 'home' | 'glasshouse' | 'trees' | 'cane' | 'rain'
  | 'robin' | 'fireflies' | 'sun' | 'seed' | 'sprout' | 'clover';

export function PartMark({ part, size, clear }: { part: Part; size: number; clear?: boolean }) {
  return <Svg width={size} height={size} viewBox="0 0 100 100" accessible={false} focusable={false}><PartArt part={part} palette={look(clear)} fine={!clear} size={size} /></Svg>;
}
