import type { Family, Gear, MovementItem, Muscle } from '../contract';
import { clipFor } from '../figure/clips';
import { add, cross, dot, sub } from '../../journeys/athlete/render/space';
import type { Point } from '../../journeys/athlete/contract';
import { families } from '../paper/areas';
import type { Skin } from '../theme.tokens';
import { size } from './library.tokens';

export type Placed = { item: MovementItem; x: number; y: number; w: number; h: number; figure: number; low: boolean };

const room = new Map<string, { wide: number; high: number }>();
/** How many metres across and up someone needs over a whole rep, seen from the movement's own best side. */
function reach({ id }: MovementItem) {
  const known = room.get(id);
  if (known) return known;
  const clip = clipFor(id), yaw = clip.azimuth * Math.PI / 180;
  const across: Point = [Math.cos(yaw), 0, -Math.sin(yaw)], up = cross([Math.sin(yaw), 0, Math.cos(yaw)], across);
  let wide = 0, high = 0;
  const include = (point: Point, around: number) => {
    const away = sub(point, clip.target);
    wide = Math.max(wide, 2 * (Math.abs(dot(away, across)) + around));
    high = Math.max(high, 2 * (Math.abs(dot(away, up)) + around));
  };
  for (const phase of [0, 0.25, 0.5]) {
    const pose = clip.pose(phase);
    include(pose.head, 0.16);
    include(pose.pelvis, 0.19);
    for (const limb of [pose.left, pose.right]) for (const at of [limb.elbow, limb.grip, limb.knee, limb.ankle, limb.toe]) include(at, 0.1);
    for (const weight of pose.weights) include(weight.center, 0.18);
    const { support } = pose;
    if (support) for (const x of [-0.5, 0.5]) for (const z of [-0.5, 0.5]) include(add(support.center, [support.size[0] * x, support.size[1] / 2, support.size[2] * z]), 0.03);
  }
  const found = { wide, high };
  room.set(id, found);
  return found;
}
/** Someone lying, kneeling or on their hands is wider than they are tall. */
export const isLow = (item: MovementItem) => { const { wide, high } = reach(item); return wide > high * 1.25; };

/** How many lines a name takes: close enough to reserve room before it is drawn and measured. */
export function lines(text: string, width: number, scale: number, letter: number = size.letter) {
  const space = letter * 0.5 * scale;
  let count = 1, used = 0;
  for (const word of text.split(' ')) {
    const wide = word.length * letter * scale;
    if (used && used + space + wide > width) { count++; used = wide; } else used += wide + (used ? space : 0);
  }
  return count;
}

/** One from each area in turn, so the first look shows how much there is. */
export function mix(items: MovementItem[]) {
  const piles = families.map(family => items.filter(item => item.family === family));
  const out: MovementItem[] = [];
  for (let i = 0; out.length < items.length; i++) for (const pile of piles) if (pile[i]) out.push(pile[i]);
  return out;
}

const within = (value: number, least: number, most: number) => Math.max(least, Math.min(most, value));
/**
 * Hangs people the way pictures hang in a gallery. Two stand side by side, each with the width their movement
 * needs, and anyone on the floor has a row to themselves. `tall` is the height of a standing row, and `taller`
 * holds words that measured higher than planned.
 */
export function arrange(items: MovementItem[], width: number, scale: number, tall: number, taller: Record<string, number>) {
  const whole = width - size.edge * 2;
  const queue = [...items], placed: Placed[] = [];
  let y = 0, pairs = 0;
  const words = (item: MovementItem, w: number, low: boolean) => taller[item.id]
    ?? size.wordsTop + (lines(item.name, (low ? w * 0.7 : w) - size.padded * 2, scale) * size.name + (low ? 0 : size.need)) * scale;
  // Someone standing, from a little further down the list when that keeps a row full.
  const standing = () => { const at = queue.findIndex(item => !isLow(item)); return at >= 0 && at < 8 ? queue.splice(at, 1)[0] : undefined; };
  while (queue.length) {
    const wantsPair = !isLow(queue[0]) || pairs < 2;
    const first = wantsPair ? standing() : undefined, second = first && standing();
    if (first && second) {
      const [a, b] = [reach(first).wide + 0.6, reach(second).wide + 0.6];
      const left = Math.round((whole - size.gap) * within(a / (a + b), size.shareLeast, 1 - size.shareLeast));
      const widths = [left, whole - size.gap - left];
      const deep = Math.max(...[first, second].map((item, i) => words(item, widths[i], false)));
      [first, second].forEach((item, i) => placed.push({ item, x: size.edge + (i ? left + size.gap : 0), y, w: widths[i], h: tall + words(item, widths[i], false), figure: tall, low: false }));
      y += tall + deep + size.rowGap;
      pairs++;
      continue;
    }
    const item = first ?? queue.shift();
    if (!item) break;
    const low = isLow(item);
    const figure = low ? Math.round(within(reach(item).high * size.low, size.lowLeast, size.lowMost)) : size.alone;
    const h = figure + words(item, whole, true);
    placed.push({ item, x: size.edge, y, w: whole, h, figure, low: true });
    y += h + size.rowGap;
    pairs = 0;
  }
  return { placed, height: y };
}

export type Area = 'all' | Family;
export const areas: Area[] = ['all', ...families];

export type Have = Gear | 'none';
export type Filters = { gear: Have[]; level: 1 | 2 | 3 | null; muscles: Group[]; /** Only favourites. */ saved: boolean };
export const noFilters: Filters = { gear: [], level: null, muscles: [], saved: false };
export const gearName: Record<Have, string> = { none: 'Bodyweight', dumbbells: 'Dumbbells', bench: 'Bench', chair: 'Chair', wall: 'Wall', step: 'Step' };
export const gearIcon = { dumbbells: 'workout', bench: 'bench', chair: 'chair', wall: 'wall', step: 'step' } as const;
/** Everything it needs is among what someone picked, and it uses at least one of them. Bodyweight is a choice of its own. */
/** Done standing, with a chair or counter to hold. Someone who picks Chair can do these too. */
const steadied = new Set(['calf-raise', 'side-leg-lift', 'standing-march', 'single-leg-calf-raise']);
export const usesOnly = (item: MovementItem, picked: Have[]) => !picked.length || (picked.includes('chair') && steadied.has(item.id)) || (item.gear.length ? item.gear.every(g => picked.includes(g)) : picked.includes('none'));
export const levelName = { 1: 'Gentle', 2: 'Steady', 3: 'Challenging' } as const;
/** "Bodyweight", "Dumbbells" or "Dumbbells and bench". */
export const needs = (item: MovementItem) => item.gear.length
  ? item.gear.map((g, i) => i ? gearName[g].toLowerCase() : gearName[g]).join(' and ') : 'Bodyweight';

export const muscleName: Record<Muscle, string> = {
  shoulders: 'shoulders', chest: 'chest', 'upper-back': 'upper back', 'front-arms': 'front of the arms', 'back-arms': 'back of the arms',
  middle: 'core', glutes: 'glutes', 'front-thighs': 'front of the thighs', 'back-thighs': 'back of the thighs', calves: 'calves',
};
/** Plain groups for pointing at the figure. `face` is how far to turn so the muscle is in view. */
export const groups = {
  Shoulders: { muscles: ['shoulders'], face: 20 }, Chest: { muscles: ['chest'], face: 40 }, Core: { muscles: ['middle'], face: 40 },
  Legs: { muscles: ['front-thighs', 'back-thighs'], face: 0 }, Back: { muscles: ['upper-back'], face: 215 },
  Arms: { muscles: ['front-arms', 'back-arms'], face: 0 }, Hips: { muscles: ['glutes'], face: 215 }, Calves: { muscles: ['calves'], face: 215 },
} as const satisfies Record<string, { muscles: readonly Muscle[]; face: number }>;
export type Group = keyof typeof groups;
export const groupNames = Object.keys(groups) as Group[];
/** On its own above the list, so nobody takes it for the area of the body with the same name. */
export const muscleChip: Record<Group, string> = {
  Shoulders: 'Shoulder muscles', Back: 'Back muscles', Chest: 'Chest muscles', Arms: 'Arm muscles',
  Core: 'Core muscles', Hips: 'Hip muscles', Legs: 'Leg muscles', Calves: 'Calf muscles',
};
export const worksGroup = (item: MovementItem, group: Group) => (groups[group].muscles as readonly Muscle[]).some(m => item.main.includes(m));

/** The dark ink that reads on the warm light, on either ground. */
export const onSun = (skin: Skin) => skin.tone === 'deep' ? skin.onAction : skin.ink;

/** A name that never breaks inside "push-up". For showing, not for speaking. */
export const whole = (name: string) => name.replace(/-/g, '\u2060-\u2060');
export const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
/** "a, b and c" */
export const listed = (words: string[]) => words.length < 2 ? words.join('') : words.slice(0, -1).join(', ') + ' and ' + words[words.length - 1];
