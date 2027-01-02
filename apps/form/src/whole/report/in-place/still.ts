// How a picture of a long page is laid out again as the screen it was: the part that moved scrolls, and the tabs, Coach and the
// workout strip stay where they stood. Nothing here draws.
import { partsAt, type Box, type Part, type Shot } from '../shot';
import type { Page, Spot } from '../report';
import { sizes } from './tokens';

/** A piece that stood still. `at` is where it stood, from the top of the screen. */
export type Pin = Box & { at: number; /** It floated over the page, so its corners are round. */ round: number };
export const moreOf = (shot: Shot) => Math.max(0, shot.h - shot.seen.height);
export function pinsOf(shot: Shot, round: number): Pin[] {
  const more = moreOf(shot), tall = shot.seen.height; if (more < 1 || !shot.moves) return [];
  const front = shot.parts.filter((p) => !p.behind && p.code), foot = Math.min(shot.moves.to, ...front.filter((p) => /^(tab-|trouble-line)/.test(p.code!)).map((p) => p.y - more - 1));
  const floats = front.filter((p) => /^(coach-button|live-strip)$/.test(p.code!) && p.y - more < foot && p.y - more > shot.moves!.from);
  return [
    ...(shot.moves.from > 1 ? [{ x: 0, y: 0, w: shot.w, h: shot.moves.from, at: 0, round: 0 }] : []),
    ...(foot < tall - 1 ? [{ x: 0, y: foot + more, w: shot.w, h: tall - foot, at: foot, round: 0 }] : []),
    ...floats.map((p) => ({ x: p.x, y: p.y, w: p.w, h: p.h, at: p.y - more, round: p.code === 'coach-button' ? p.h / 2 : round })),
  ];
}
const holds = (b: Box, x: number, y: number) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
export const pinOf = (pins: readonly Pin[], b: Box) => pins.find((p) => holds(p, b.x + b.w / 2, b.y + b.h / 2));
/** A finger on the screen, as a place on the picture. `down` is how far the picture is scrolled. */
export function placeOn(pins: readonly Pin[], x: number, y: number, down: number): { x: number; y: number } {
  const pin = [...pins].reverse().find((p) => holds({ ...p, y: p.at }, x, y)); return { x, y: pin ? y - pin.at + pin.y : y + down };
}
/** What a tap marks. A mark under the finger comes off, and a place with nothing on it can be marked too: something may be missing there. */
export function aim(page: Page, x: number, y: number): Box & { label: string; code?: string } {
  const { shot } = page, free = page.spots.find((s) => s.label === EMPTY && holds(s, x, y)), part = partsAt(shot, x, y)[0];
  if (part && !(free && part.w * part.h > free.w * free.h)) return part; if (free) return free;
  const wide = sizes.free; return { x: Math.min(shot.w - wide, Math.max(0, x - wide / 2)), y: Math.min(shot.h - wide, Math.max(0, y - wide / 2)), w: wide, h: wide, label: EMPTY };
}
export const EMPTY = 'An empty place';
/** The next larger part around a mark, when there is one. */
export function around(shot: Shot, spot: Spot): Part | undefined { const same = shot.parts.find((p) => Math.abs(p.x - spot.x) < 2 && Math.abs(p.y - spot.y) < 2 && Math.abs(p.w - spot.w) < 2 && Math.abs(p.h - spot.h) < 2); return same && same.up !== null ? shot.parts.find((p) => p.id === same.up) : undefined; }
/** Parts to pick by name: no bare frames, and nothing said twice by the part inside it. */
export const named = (shot: Shot): Part[] => shot.parts.filter((p, i, all) => !p.behind && p.label !== 'This part' && p.label !== 'Picture' && (p.kind !== 'words' || p.label.length > 3) && !all.some((x, j) => j < i && x.label === p.label && x.x < p.x + p.w && p.x < x.x + x.w && x.y < p.y + p.h && p.y < x.y + x.h));
