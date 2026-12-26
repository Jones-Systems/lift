import { buildMesh } from '../../journeys/athlete/render/body';
import type { MovementItem } from '../contract';
import type { Skin } from '../theme.tokens';
import { clipFor } from './clips';
import type { Figure } from './gl';
import { warmth } from './muscles';
import { dress } from './people';

const made = new Map<string, Figure>();
/** Meshes are kept: a library of figures is small, and scrolling back should cost nothing. */
export function figureFor(item: Pick<MovementItem, 'id' | 'family' | 'main' | 'also'>, skin: Skin): Figure {
  const key = skin.name + '/' + item.id;
  const known = made.get(key);
  if (known) return known;
  const pose = clipFor(item.id).pose(0);
  const mesh = buildMesh(pose, 'harbor');
  const figure = { mesh, data: dress(mesh, item.id, item.family, skin), heat: warmth(mesh, pose, item.main, item.also) };
  made.set(key, figure);
  return figure;
}
export function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1, 7), 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** A value people change by dragging. Plain and mutable, so a drag never re-renders the page. */
export type Turn = { value: number; /** Set by the figure on show: a wall hides the person past some angles. */ limits?: [least: number, most: number]; watch: Set<() => void>; set(next: number): void };
export function makeTurn(value = 0): Turn {
  const turn: Turn = { value, watch: new Set(), set(next) {
    const [least, most] = turn.limits ?? [-Infinity, Infinity];
    turn.value = Math.max(least, Math.min(most, next));
    turn.watch.forEach(f => f()); } };
  return turn;
}
