// The studio's small still pictures: a flower, a bud, the finished picture of a workout and a sprig for an exercise snack.
// Each picture is one SVG with nothing moving inside it, so long lists stay light.
import { useMemo } from 'react';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { rng } from '../t3t4-core/draw';
import type { Entry, PlanItem } from '../t3t4-core/model';
import { arrange, flowerOf, openSets, PETALS, Stems, Vase, vaseOf } from './flowers';
import { cutPath } from './kit';
import { c, gouache } from './tokens';

/** A flower centred on (x, y), for use inside an Svg. Petals open in opposite pairs, as they do set by set. */
export function Flower({ index, x, y, size, petals = 6, open = petals, turn = 0 }: { index: number; x: number; y: number; size: number; petals?: number; open?: number; turn?: number }) {
  const paint = gouache[index % gouache.length];
  return (
    <G transform={`translate(${x - size / 2} ${y - size / 2}) scale(${size / 100}) rotate(${turn} 50 50)`}>
      {Array.from({ length: petals }, (_, i) => (
        <Path key={i} d={PETALS[index % PETALS.length]} fill={i % (petals / 2) < open / 2 ? paint.petal : paint.pale} transform={`rotate(${(i * 360) / petals} 50 50)`} />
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

/* ---------------- the finished picture ---------------- */

const PAPERS = [c.butterPale, c.bluePale, c.blush, c.mint, c.plumPale] as const;
/** A steady "random" pick from an entry's id, so its picture never changes. */
export const seedOf = (id: string): number => Math.floor(rng([...id].reduce((sum, letter) => sum * 7 + letter.charCodeAt(0), 1) % 9973)() * 60);
/** The painted paper behind an entry's picture, the same on every screen. */
export const groundOf = (entry: Entry): string => PAPERS[seedOf(entry.id) % PAPERS.length];
/** A saved workout as plan items: only what was done, set by set. */
export const itemsOf = (entry: Entry): PlanItem[] => (entry.did ?? []).map((row, i) => ({ uid: `${entry.id}-${i}`, exerciseId: row.exerciseId, sets: row.sets }));

/** A picture's height for its width, wherever it hangs. */
export const TALL = 1.2;
const SHEET = { w: 240, h: 240 * TALL } as const;
/** A finished workout: the flowers that were earned, in that workout's vase, on its own painted paper. */
export function Picture({ entry, width }: { entry: Entry; width: number }) {
  const seed = seedOf(entry.id);
  const items = itemsOf(entry);
  const bunch = useMemo(() => arrange(items.length, SHEET.w, SHEET.h), [items.length]);
  const sheet = useMemo(() => cutPath(SHEET.w, SHEET.h, seed + 3, 34, 5), [seed]);
  return (
    <Svg width={width} height={width * TALL} viewBox={`0 0 ${SHEET.w} ${SHEET.h}`}>
      <Path d={sheet} fill={groundOf(entry)} />
      <G transform={`translate(${SHEET.w * 0.04} ${SHEET.h * 0.04}) scale(0.92)`}>
        <Stems of={bunch} />
        {bunch.stems.map(({ x, y, dim }, i) => { const sets = openSets(items[i].sets.length); return <Flower key={i} index={flowerOf(items[i].exerciseId)} x={x} y={y} size={dim} petals={sets.length * 2} open={sets.filter(Boolean).length * 2} />; })}
        <Vase of={bunch} color={vaseOf(entry.title)} />
      </G>
    </Svg>
  );
}

/* ---------------- exercise snacks ---------------- */

/** One small cutting on a stem from (x, foot) up to its bud, for use inside an Svg. The colour is that exercise's own flower. */
export function Cutting({ exerciseId, x, y, foot, footX = x, flip, scale = 1 }: { exerciseId: string; x: number; y: number; foot: number; footX?: number; flip?: boolean; scale?: number }) {
  const paint = gouache[flowerOf(exerciseId)];
  const mid = { x: (x + footX) / 2 + (flip ? -3 : 3), y: (y + foot) / 2 };
  return (
    <>
      <Path d={`M${footX} ${foot} Q${mid.x} ${mid.y} ${x} ${y}`} stroke={c.leaf} strokeWidth={3.6 * scale} strokeLinecap="round" fill="none" />
      <G transform={`translate(${x} ${y}) scale(${flip ? -scale : scale} ${scale})`}>
        <Path d="M1 26 C10 16 22 15 30 18 C25 29 13 32 1 26 Z" fill={c.olive} />
        <Path d="M0 6 C-12 2 -12 -14 0 -24 C12 -14 12 2 0 6 Z" fill={paint.petal} />
        <Path d="M-11 -5 C-9 8 9 8 11 -5 C7 0 4 -1 0 -7 C-4 -1 -7 0 -11 -5 Z" fill={c.leaf} />
      </G>
    </>
  );
}
/** An exercise snack: one cutting in a small glass. */
export function Sprig({ entry, size }: { entry: Pick<Entry, 'exerciseIds'>; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Glass x={28} y={50} w={42} h={44} />
      <Cutting exerciseId={entry.exerciseIds[0]} x={56} y={28} footX={46} foot={86} />
    </Svg>
  );
}
/** A clear glass with a little water in it, for use inside an Svg. */
export function Glass({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  const line = y + h * 0.38;
  const at = (k: number) => w * 0.1 * k;
  return (
    <>
      <Path d={`M${x} ${y} L${x + w} ${y} L${x + w - at(1)} ${y + h - 4} Q${x + w - at(1)} ${y + h} ${x + w - at(1) - 5} ${y + h} L${x + at(1) + 5} ${y + h} Q${x + at(1)} ${y + h} ${x + at(1)} ${y + h - 4} Z`} fill={c.paper} opacity={0.75} />
      <Path d={`M${x + at(0.4)} ${line} L${x + w - at(0.4)} ${line} L${x + w - at(1)} ${y + h - 4} Q${x + w - at(1)} ${y + h} ${x + w - at(1) - 5} ${y + h} L${x + at(1) + 5} ${y + h} Q${x + at(1)} ${y + h} ${x + at(1)} ${y + h - 4} Z`} fill={c.bluePale} />
      <Path d={`M${x} ${y} L${x + at(1)} ${y + h - 4} Q${x + at(1)} ${y + h} ${x + at(1) + 5} ${y + h} L${x + w - at(1) - 5} ${y + h} Q${x + w - at(1)} ${y + h} ${x + w - at(1)} ${y + h - 4} L${x + w} ${y}`} stroke={c.blueSoft} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </>
  );
}
