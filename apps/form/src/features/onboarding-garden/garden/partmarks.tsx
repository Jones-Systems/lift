// The small marks that sit beside sentences, drawn as line and wash: one fine evergreen line, and one pale wash of the
// thing's own colour laid a little off the line, the way a hand-printed plate is. All in a 100 by 100 box.
import { G, Path } from 'react-native-svg';
import type { GardenPalette } from '../tokens';
import { crown, dots, petal, place, str } from './geom';
import type { Part } from './FlowerMark';
import { washes } from './scenetokens';

const arch = (list: readonly (readonly [number, number, number, number])[]) => list.map(([x0, x1, y1, bend]) => `M${x0} 92Q${x0 + bend} ${(92 + y1) / 2 - 10} ${x1} ${y1}`).join('');
const grassStems = arch([[46, 22, 36, -4], [48, 38, 16, -3], [50, 55, 10, 1], [52, 72, 24, 4], [54, 86, 46, 6]]), grassPlumes = str(...([[22, 36, -30, 30], [38, 16, -12, 34], [55, 10, 6, 36], [72, 24, 24, 32], [86, 46, 40, 27]] as const).map(([x, y, rot, len]) => place(petal(len, 9, 0.5, 0.1, 0.3), { x: x - Math.sin((rot * Math.PI) / 180) * len, y: y + Math.cos((rot * Math.PI) / 180) * len, rot })));
const vineLeaf = str(...([[33, 77, -60], [62, 64, 64], [41, 50, -52], [57, 34, 58]] as const).map(([x, y, rot]) => place(petal(16, 9, 0.45, 0.04, 0.4), { x, y, rot })));
const clover = str(...[-112, 0, 112].map(rot => place(place([['M', 0, 0], ['C', -10, -8, -20, -16, -17, -27], ['C', -14, -36, -4, -35, 0, -28], ['C', 4, -35, 14, -36, 17, -27], ['C', 20, -16, 10, -8, 0, 0], ['Z']], { rot, sx: 0.98 }), { x: 50, y: 42 })));
const cloverRibs = [-112, 0, 112].map(rot => str(place([['M', 0, -5], ['L', 0, -20]], { rot, x: 50, y: 42 }))).join('');
const drop = (x: number, y: number, k: number) => str(place([['M', 0, -16], ['C', 6, -7, 10, -1, 10, 5], ['C', 10, 12, 5, 15, 0, 15], ['C', -5, 15, -10, 12, -10, 5], ['C', -10, -1, -6, -7, 0, -16], ['Z']], { x, y, sx: k, sy: k }));
const seedling = 'M50 52C48 38 36 28 14 30C16 48 30 56 50 52Z', seedling2 = 'M50 50C52 32 66 20 88 20C88 42 72 54 50 50Z';
const trees = [str(crown(29, 46, 16, 24, 4, 13, 0.06)), str(crown(58, 38, 19, 29, 11, 15, 0.06)), str(crown(82, 53, 12, 18, 23, 11, 0.06))];

/** wash colour, wash shape, line, and extra dots drawn in the line colour */
type Plate = Readonly<{ wash: keyof typeof washes; under: string; line: string; points?: string; wash2?: keyof typeof washes; under2?: string }>;
const plates: Readonly<Record<Part, Plate>> = {
  leaf: { wash: 'leaf', under: 'M18 82C14 50 38 20 84 16C84 58 54 86 18 82Z', line: 'M9 92L18 82M18 82C14 50 38 20 84 16C84 58 54 86 18 82ZM18 82C40 62 60 42 78 22M34 67C35 57 35 49 33 42M49 53C51 44 51 36 50 29M41 61C51 64 60 64 68 60M56 46C64 49 71 48 78 45' },
  roots: { wash: 'earth', under: 'M10 40C34 36 66 36 90 40C88 74 72 94 50 94C28 94 12 74 10 40Z', line: 'M6 40H94M50 40C49 28 51 18 50 8M50 24C44 14 36 11 28 12C30 21 39 26 50 24ZM50 40C51 56 48 70 50 90M50 46C43 58 32 62 23 80M50 46C57 58 69 60 79 76M37 60C30 60 21 61 14 66M65 59C73 58 81 60 87 65' },
  stones: { wash: 'stone', under: 'M9 74C6 52 20 34 38 35C55 36 63 54 60 74ZM60 74C57 58 68 49 79 51C91 53 95 64 91 74Z', line: 'M4 75H96M9 75C5 53 20 35 38 36C55 37 63 55 60 75M61 72C58 58 68 50 79 52C91 54 95 65 91 75M30 44C36 50 34 58 39 64' },
  can: { wash: 'tin', under: 'M25 42H62L66 84H21Z', line: 'M25 42H62L66 84H21ZM30 42C32 18 56 18 58 42M23 52C6 48 3 74 21.6 76M65 72C78 62 84 46 88 33M64 56C72 54 77 47 81 34M79 31L95 38M24 52H63' },
  vine: { wash: 'leaf', under: vineLeaf, line: `M30 94L50 6L70 94M41 44H59M28 92C58 84 72 74 56 64C40 56 34 50 48 42C60 36 58 28 48 24${vineLeaf}` },
  bench: { wash: 'wood', under: 'M15 32H85V46H15ZM10 58H90V67H10Z', line: 'M15 32H85M15 46H85M32.5 32V58M50 32V58M67.5 32V58M15 86V28M85 86V28M10 58H90V67H10ZM6 86H94' },
  butterfly: { wash: 'grass', under: grassPlumes, line: grassStems + 'M47 92Q30 76 16 78M53 92Q68 74 84 78' },
  home: { wash: 'clay', under: 'M12 50L50 20L88 50Z', wash2: 'gold', under2: 'M33 58H46V70H33Z', line: 'M10 52L50 20L90 52M19 46V84H81V46M68 33V20H76V40M57 84V60H70V84M33 58H46V70H33ZM39.5 58V70M5 84H95' },
  glasshouse: { wash: 'glass', under: 'M14 50L32 24H68L86 50V84H14Z', line: 'M14 84V50L32 24H68L86 50V84ZM14 50H86M32 50V84M68 50V84M50 24V50M32 50L41 24M68 50L59 24M42 84V62H58V84M50 62V84M5 84H95' },
  trees: { wash: 'tree', under: trees.join(''), line: `${trees.join('')}M29 88V46M58 88V40M58 58L66 48M82 88V54M5 88H95` },
  cane: { wash: 'leaf', under: 'M39 66C30 50 18 46 8 48C11 62 23 70 39 66ZM40 36C33 22 23 18 13 19C15 32 26 40 40 36Z', wash2: 'cane', under2: 'M61 8H68V94H61Z', line: 'M38 94C42 68 37 42 41 10M39 66C30 50 18 46 8 48C11 62 23 70 39 66ZM40 36C33 22 23 18 13 19C15 32 26 40 40 36ZM61 94V8H68V94M61 34H68M61 72H68M34 50L72 57M34 57L72 50' },
  rain: { wash: 'water', under: drop(50, 34, 1.36) + drop(25, 66, 1) + drop(75, 68, 1), line: `${drop(50, 34, 1.36)}${drop(25, 66, 1)}${drop(75, 68, 1)}M24 20L20 34M80 22L76 36M52 70L48 86` },
  robin: { wash: 'breast', under: 'M24 35C32 32 40 38 42 48C43 58 39 67 33 69C25 65 20 56 20 47C20 42 21 38 24 35Z', line: 'M22 36C22 27 29 21 37 21.5C47 22 52 31 60 39L94 55L90 60L71 57C64 67 54 72.5 43 72C30 71 20.5 60 20 47C20 42 21 39 22 36ZM22 34L11 38L20 41.5M47 41C58 41 67 48 76 56C64 59 53 55 47 47M42 72L39 90M52 71L51 90M32 90H45M46 90H57', points: dots([[32, 32]]) },
  fireflies: { wash: 'dusk', under: 'M50 12A38 38 0 1 1 49.9 12Z', wash2: 'gold', under2: 'M66 22A17 17 0 1 0 78 46A20 20 0 0 1 66 22Z', line: 'M66 22A17 17 0 1 0 78 46A20 20 0 0 1 66 22ZM8 72C24 60 38 70 54 65C70 60 82 64 92 72', points: dots([[28, 34], [36, 50], [82, 24]]) },
  sun: { wash: 'gold', under: 'M50 29A21 21 0 1 1 49.9 29Z', line: 'M50 29A21 21 0 1 1 49.9 29ZM50 17V9M50 91V83M17 50H9M91 50H83M26.7 26.7L21 21M79 79L73.3 73.3M26.7 73.3L21 79M79 21L73.3 26.7' },
  seed: { wash: 'seed', under: 'M50 12C68 28 78 46 76 62C74 80 62 90 50 90C38 90 26 80 24 62C22 46 32 28 50 12Z', line: 'M50 12C68 28 78 46 76 62C74 80 62 90 50 90C38 90 26 80 24 62C22 46 32 28 50 12ZM50 26C42 42 40 60 46 78M58 34C62 46 63 58 60 70' },
  sprout: { wash: 'leaf', under: seedling + seedling2, line: `${seedling}${seedling2}M50 84C49 72 51 62 50 50M22 86C34 78 66 78 78 86M8 86H92M32 39C39 42 45 46 50 52M72 33C64 38 56 44 50 50` },
  clover: { wash: 'leaf', under: clover, line: `${clover}${cloverRibs}M50 42C52 60 50 78 42 92` },
};

export function PartArt({ part, palette, fine, size }: { part: Part; palette: GardenPalette; fine: boolean; size: number }) {
  const { wash, under, line, points, wash2, under2 } = plates[part], ink = fine ? washes.line : palette.ink;
  // The line stays about one point and a half wide whatever size the mark is shown at.
  const weight = Math.min(5, Math.max(2.4, (fine ? 135 : 180) / size));
  return <>
    <G transform="translate(3 2.5)"><Path d={under} fill={washes[wash]} />{under2 ? <Path d={under2} fill={washes[wash2 ?? wash]} /> : null}</G>
    <Path d={line} stroke={ink} strokeWidth={weight} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    {points ? <Path d={points} stroke={ink} strokeWidth={weight * 1.5} strokeLinecap="round" /> : null}
  </>;
}
