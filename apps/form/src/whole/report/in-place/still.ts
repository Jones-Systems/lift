// How a picture of a long page is laid out again as the screen it was: the part that moved scrolls, and the tabs, Coach and the
// workout strip stay where they stood. Nothing here draws.
import { partsAt, type Box, type Part, type Shot } from '../shot';
import type { Cover, Page, Spot } from '../report';
import { space } from '../../look';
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
/** What a tap means. Anywhere on a mark is that mark, so a second tap takes it off, whatever else lies under the finger. A place with nothing on it can be marked too: something may be missing there. */
export function aim(page: Page, x: number, y: number): Box & { label: string; code?: string } {
  const { shot } = page, [on] = page.spots.filter((s) => holds(s, x, y)).sort((a, b) => a.w * a.h - b.w * b.h), part = on ?? partsAt(shot, x, y)[0]; if (part) return part;
  const wide = sizes.free; return { x: Math.min(shot.w - wide, Math.max(0, x - wide / 2)), y: Math.min(shot.h - wide, Math.max(0, y - wide / 2)), w: wide, h: wide, label: EMPTY };
}
/** One eye for each thing that is covered: in the middle of a tall piece, and at the end of a line, so the rest of it can still be marked. */
export function eyesOf(page: Page): { cover: Cover; x: number; y: number }[] {
  const sets = new Map<string, Cover>(), area = (b: Box) => b.w * b.h; for (const c of page.covers) { if (c.never) continue; const key = c.set ?? c.id, had = sets.get(key); if (!had || area(c) > area(had)) sets.set(key, c); }
  return [...sets.values()].map((c) => ({ cover: c, x: c.h >= sizes.eyeRoom * 3 || c.w < sizes.eyeRoom * 4 ? c.x + c.w / 2 : c.x + c.w - sizes.eyeRoom, y: c.y + c.h / 2 }));
}
/** Whether a place on the part that scrolls has gone behind something that stands still. `down` is how far it is scrolled, and `more` how far before everything moves. */
export const behindPin = (pins: readonly Pin[], x: number, y: number, down: number, more: number) => pins.some((p) => holds({ ...p, y: p.at + Math.min(0, more - down) }, x, y - down));
/** The middle of a mark's number, on the picture. */
export const numberAt = (b: Box) => ({ x: b.x - sizes.ringOut + sizes.ring + (b.x < sizes.badge / 2 ? space.s4 + sizes.badge / 2 : 0), y: b.y - sizes.ringOut + sizes.ring });
/** The mark whose number is under a finger. `at` is the finger on the picture, and `still` on the screen, for what stood still there. */
export function numberUnder(spots: readonly Spot[], pins: readonly Pin[], at: { x: number; y: number }, still: { x: number; y: number } | null): Spot | undefined {
  const away = (s: Spot) => { const n = numberAt(s), pin = pinOf(pins, s), finger = pin ? still : at; return finger ? Math.hypot(finger.x - n.x, finger.y - (pin ? n.y - pin.y + pin.at : n.y)) : Infinity; };
  return spots.filter((s) => away(s) <= sizes.badge / 2 + space.s4).sort((a, b) => away(a) - away(b))[0];
}
export const EMPTY = 'An empty place';
/** The next larger part around a mark, when there is one. */
export function around(shot: Shot, spot: Spot): Part | undefined { const same = shot.parts.find((p) => Math.abs(p.x - spot.x) < 2 && Math.abs(p.y - spot.y) < 2 && Math.abs(p.w - spot.w) < 2 && Math.abs(p.h - spot.h) < 2); return same && same.up !== null ? shot.parts.find((p) => p.id === same.up) : undefined; }
/** Parts to pick by name: no bare frames, and nothing said twice by the part inside it. */
export const named = (shot: Shot): Part[] => shot.parts.filter((p, i, all) => !p.behind && p.label !== 'This part' && p.label !== 'Picture' && (p.kind !== 'words' || p.label.length > 3) && !all.some((x, j) => j < i && x.label === p.label && x.x < p.x + p.w && p.x < x.x + x.w && x.y < p.y + p.h && p.y < x.y + x.h));
