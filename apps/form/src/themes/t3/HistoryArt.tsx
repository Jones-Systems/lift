// The studio's small still pictures: a flower, a bud, a posy for a finished workout and fruit for an exercise snack.
// Each picture is one SVG with nothing moving inside it, so long lists stay light.
import { useMemo } from 'react';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';
import { rng, smooth } from '../t3t4-core/draw';
import type { Entry } from '../t3t4-core/model';
import { flowerOf, PETALS } from './flowers';
import { cutPath } from './kit';
import { c, gouache } from './tokens';

/** A flower centred on (x, y), for use inside an Svg. `open` petals are painted; the rest stay pale paper. */
export function Flower({ index, x, y, size, petals = 6, open = petals, turn = 0 }: { index: number; x: number; y: number; size: number; petals?: number; open?: number; turn?: number }) {
  const paint = gouache[index % gouache.length];
  return (
    <G transform={`translate(${x - size / 2} ${y - size / 2}) scale(${size / 100}) rotate(${turn} 50 50)`}>
      {Array.from({ length: petals }, (_, i) => (
        <Path key={i} d={PETALS[index % PETALS.length]} fill={i < open ? paint.petal : paint.pale} transform={`rotate(${(i * 360) / petals} 50 50)`} />
      ))}
      <Circle cx={50} cy={50} r={13} fill={paint.heart} />
    </G>
  );
}

/** A closed bud on a short stem, drawn in a 40 × 40 box. */
export function Bud({ size, color, stem = c.leaf }: { size: number; color: string; stem?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Path d="M20 38 C19 31 20 26 20 21" stroke={stem} strokeWidth={3.4} strokeLinecap="round" fill="none" />
      <Path d="M20 34 C12 34 8 30 7 25 C14 24 19 27 20 34 Z" fill={stem} />
      <Path d="M20 24 C11 21 11 10 20 3 C29 10 29 21 20 24 Z" fill={color} />
      <Path d="M12 17 C13 24 27 24 28 17 C25 20 23 20 20 16 C17 20 15 20 12 17 Z" fill={stem} />
    </Svg>
  );
}
export function OpenFlower({ size, index = 0, open, petals = 6 }: { size: number; index?: number; open?: number; petals?: number }) {
  return <Svg width={size} height={size} viewBox="0 0 100 100"><Flower index={index} x={50} y={50} size={100} petals={petals} open={open} /></Svg>;
}
/** Two resting leaves, for a day with nothing on it. */
export function Leaves({ size, color = c.olive }: { size: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Path d="M20 32 C8 32 4 24 5 16 C15 16 20 22 20 32 Z" fill={color} />
      <Path d="M20 32 C20 20 26 14 35 14 C36 24 30 32 20 32 Z" fill={color} opacity={0.75} />
    </Svg>
  );
}

const PAPERS = [c.butterPale, c.bluePale, c.blush, c.mint, c.plumPale] as const;
const GROUPS: readonly (readonly (readonly [number, number, number])[])[] = [
  [[50, 32, 40], [24, 47, 32], [76, 45, 33], [40, 62, 25], [62, 64, 24]],
  [[34, 32, 38], [68, 36, 40], [50, 58, 30], [20, 56, 24], [82, 62, 24]],
  [[62, 30, 38], [32, 42, 38], [74, 58, 28], [48, 64, 24], [16, 62, 22]],
];
/** A finished workout as a small artwork: its flowers, one per exercise, cut and laid on painted paper. */
export function Posy({ entry, size, seed, ground = true }: { entry: Pick<Entry, 'exerciseIds'>; size: number; seed: number; ground?: boolean }) {
  const group = GROUPS[seed % GROUPS.length];
  const count = Math.max(1, Math.min(entry.exerciseIds.length, group.length));
  const sheet = useMemo(() => cutPath(100, 100, seed + 3, 15, 2.4), [seed]);
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      {ground ? <Path d={sheet} fill={PAPERS[seed % PAPERS.length]} /> : null}
      {group.slice(0, count).map(([x, y], i) => (
        <Path key={i} d={smooth([[50 + (i - 1) * 2, 96], [50 + (x - 50) * 0.35, 78], [x, y]], false)} stroke={i % 2 ? c.olive : c.leaf} strokeWidth={2.6} strokeLinecap="round" fill="none" />
      ))}
      <Path d="M50 86 C40 86 33 80 32 73 C42 72 49 77 50 86 Z M51 90 C61 90 68 85 70 78 C60 76 52 81 51 90 Z" fill={c.leaf} />
      {group.slice(0, count).map(([x, y, dim], i) => <Flower key={i} index={flowerOf(entry.exerciseIds[i])} x={x} y={y} size={dim} turn={(seed * 17 + i * 23) % 60} />)}
    </Svg>
  );
}

/* ---------------- fruit: exercise snacks ---------------- */

type FruitKind = 'orange' | 'cherries' | 'pear' | 'plum' | 'lemon';
const FRUIT: Record<string, FruitKind> = { 'wall-push-up': 'orange', 'calf-raise': 'cherries', 'chair-squat': 'pear', plank: 'plum', 'bicep-curl': 'lemon' };
export const fruitOf = (entry: Pick<Entry, 'exerciseIds'>): FruitKind => FRUIT[entry.exerciseIds[0]] ?? 'lemon';
/** An exercise snack as a piece of fruit in a 100 × 100 box, for use inside an Svg. */
export function FruitShape({ kind }: { kind: FruitKind }) {
  switch (kind) {
    case 'orange': return <><Path d="M50 22 C72 20 90 36 89 58 C88 80 70 93 49 92 C27 91 11 76 12 56 C13 36 30 23 50 22 Z" fill={c.coral} /><Path d="M50 25 C52 13 64 8 76 11 C74 23 62 29 50 25 Z" fill={c.leaf} /><Circle cx={33} cy={48} r={6} fill={c.peach} /></>;
    case 'cherries': return <><Path d="M32 68 C34 44 46 26 64 12 M68 70 C70 48 68 30 64 12" stroke={c.leaf} strokeWidth={5} strokeLinecap="round" fill="none" /><Path d="M64 13 C70 2 84 2 94 10 C88 22 74 22 64 13 Z" fill={c.olive} /><Circle cx={30} cy={74} r={20} fill={c.terracotta} /><Circle cx={70} cy={76} r={19} fill={c.terracottaDeep} /><Circle cx={24} cy={68} r={5} fill={c.peach} /></>;
    case 'pear': return <><Path d="M52 24 C50 16 54 9 60 5" stroke={c.hair} strokeWidth={5} strokeLinecap="round" fill="none" /><Path d="M52 18 C62 18 65 30 67 41 C70 53 84 58 84 75 C84 90 68 96 51 95 C32 95 17 89 17 73 C17 57 33 53 37 40 C40 29 42 18 52 18 Z" fill={c.olive} /><Ellipse cx={34} cy={72} rx={5} ry={8} fill={c.mint} /></>;
    case 'plum': return <><Path d="M52 26 C54 16 58 11 64 8" stroke={c.leaf} strokeWidth={5} strokeLinecap="round" fill="none" /><Path d="M50 24 C74 20 90 38 88 60 C86 82 68 93 48 91 C26 89 12 74 14 54 C16 36 32 26 50 24 Z" fill={c.plum} /><Path d="M52 26 C38 40 36 66 50 88" stroke={c.plumPale} strokeWidth={3.4} strokeLinecap="round" fill="none" opacity={0.7} /></>;
    default: return <><Path d="M8 56 C10 49 19 48 24 41 C35 25 62 22 76 36 C82 42 84 47 92 50 C95 54 93 60 88 62 C81 66 78 74 70 80 C54 90 32 85 23 70 C19 64 9 62 8 56 Z" fill={c.butter} /><Path d="M58 30 C62 18 74 14 85 18 C82 30 70 35 58 30 Z" fill={c.leaf} /><Ellipse cx={36} cy={50} rx={8} ry={5} fill={c.butterPale} transform="rotate(-30 36 50)" /></>;
  }
}
export function Fruit({ entry, size }: { entry: Pick<Entry, 'exerciseIds'>; size: number }) {
  return <Svg width={size} height={size} viewBox="0 0 100 100"><FruitShape kind={fruitOf(entry)} /></Svg>;
}
/** A steady "random" pick from an entry's id, so its picture never changes. */
export const seedOf = (id: string): number => Math.floor(rng([...id].reduce((sum, letter) => sum * 7 + letter.charCodeAt(0), 1) % 9973)() * 60);
