import type { Family, Gear, MovementItem, Muscle } from '../contract';
import { clipFor } from '../figure/clips';
import { families } from '../paper/shapes';
import { size } from './library.tokens';

export type Placed = { item: MovementItem; x: number; y: number; w: number; h: number; figure: number; low: boolean; lean: number };

/** The camera looks at the middle of the body, so its height says whether someone stands, bends or lies down. */
export const isLow = (item: MovementItem) => clipFor(item.id).target[1] < 0.6;
function figureHeight(item: MovementItem) {
  const middle = clipFor(item.id).target[1];
  return middle < 0.3 ? size.flat : middle < 0.6 ? size.low : middle < 0.8 ? size.bent : middle > 0.97 ? size.tall : size.stand;
}
/** How many lines a name takes: close enough to reserve room before it is drawn and measured. */
function lines(text: string, width: number, scale: number) {
  const space = size.letter * 0.5 * scale;
  let count = 1, used = 0;
  for (const word of text.split(' ')) {
    const wide = word.length * size.letter * scale;
    if (used && used + space + wide > width) { count++; used = wide; } else used += wide + (used ? space : 0);
  }
  return count;
}

/** One from each area in turn, so the first look has every colour in it. */
export function mix(items: MovementItem[]) {
  const piles = families.map(family => items.filter(item => item.family === family));
  const out: MovementItem[] = [];
  for (let i = 0; out.length < items.length; i++) for (const pile of piles) if (pile[i]) out.push(pile[i]);
  return out;
}

const leans = [-7, 5, 9, -4, 12, -10, 3];
/** Two uneven columns. People on the floor get a piece as wide as the page. `taller` holds words that measured taller than planned. */
export function arrange(items: MovementItem[], width: number, scale: number, taller: Record<string, number>) {
  const column = (width - size.edge * 2 - size.gap) / 2, whole = width - size.edge * 2;
  const tops = [0, size.stagger];
  const queue = [...items], placed: Placed[] = [];
  let side = 0;
  while (queue.length) {
    // Before a wide piece, use up the space beside a long column if something near can fill it.
    let at = 0;
    if (isLow(queue[0]) && Math.abs(tops[0] - tops[1]) > size.uneven) {
      const next = queue.findIndex(item => !isLow(item));
      if (next > 0 && next < 7) at = next;
    }
    const item = queue.splice(at, 1)[0];
    const low = isLow(item), w = low ? whole : column, figure = figureHeight(item);
    const words = taller[item.id] ?? (low ? lines(item.name, whole * 0.6, scale) * size.name : lines(item.name, column - size.padded, scale) * size.name + size.need) * scale;
    const h = figure + words;
    const pick = low || tops[0] <= tops[1] ? 0 : 1;
    const y = low ? Math.max(tops[0], tops[1]) : tops[pick];
    placed.push({ item, x: size.edge + (pick ? column + size.gap : 0), y, w, h, figure, low, lean: leans[(item.id.length * 3 + item.name.charCodeAt(1)) % leans.length] });
    if (low) {
      side = 1 - side;
      tops[0] = y + h + size.rowGap + (side ? size.stagger : 0);
      tops[1] = y + h + size.rowGap + (side ? 0 : size.stagger);
    } else tops[pick] = y + h + size.rowGap;
  }
  return { placed, height: Math.max(tops[0], tops[1]) };
}

export type Pick = 'all' | 'favourites' | Family;
export const picks: Pick[] = ['all', 'favourites', ...families];

export type Have = Gear | 'none';
export const gearName: Record<Have, string> = { none: 'Just me', dumbbells: 'Dumbbells', bench: 'Bench', chair: 'Chair', wall: 'Wall', step: 'Step' };
export const gearIcon = { none: 'body', dumbbells: 'workout', bench: 'bench', chair: 'chair', wall: 'wall', step: 'step' } as const;
export const levelName = { 1: 'Gentle', 2: 'Steady', 3: 'Strong' } as const;
/** "Bodyweight", "Dumbbells" or "Dumbbells and bench". */
export const needs = (item: MovementItem) => item.gear.length
  ? item.gear.map((g, i) => i ? gearName[g].toLowerCase() : gearName[g]).join(' and ') : 'Bodyweight';
export const needIcon = (item: MovementItem) => gearIcon[item.gear[0] ?? 'none'];

export const muscleName: Record<Muscle, string> = {
  shoulders: 'shoulders', chest: 'chest', 'upper-back': 'upper back', 'front-arms': 'front of the arms', 'back-arms': 'back of the arms',
  middle: 'middle', glutes: 'glutes', 'front-thighs': 'front of the thighs', 'back-thighs': 'back of the thighs', calves: 'calves',
};
/** Plain groups for pointing at the figure. `face` is how far to turn so the muscle is in view. */
export const groups = {
  Shoulders: { muscles: ['shoulders'], face: 20 }, Chest: { muscles: ['chest'], face: 40 }, Middle: { muscles: ['middle'], face: 40 },
  Legs: { muscles: ['front-thighs', 'back-thighs'], face: 0 }, Back: { muscles: ['upper-back'], face: 215 },
  Arms: { muscles: ['front-arms', 'back-arms'], face: 0 }, Hips: { muscles: ['glutes'], face: 215 }, Calves: { muscles: ['calves'], face: 215 },
} as const satisfies Record<string, { muscles: readonly Muscle[]; face: number }>;
export type Group = keyof typeof groups;
export const groupNames = Object.keys(groups) as Group[];
export const worksGroup = (item: MovementItem, group: Group) => (groups[group].muscles as readonly Muscle[]).some(m => item.main.includes(m));

/** A name that never breaks inside "push-up". For showing, not for speaking. */
export const whole = (name: string) => name.replace(/-/g, '\u2060-\u2060');

/** "a, b and c" */
export const listed = (words: string[]) => words.length < 2 ? words.join('') : words.slice(0, -1).join(', ') + ' and ' + words[words.length - 1];
