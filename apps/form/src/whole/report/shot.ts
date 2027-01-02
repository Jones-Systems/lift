// What a picture of a screen is, whoever took it. Nothing here draws or sends anything.
export type Box = { x: number; y: number; w: number; h: number };
/** Something on the picture a person can point at. `up` is the next larger part around it. */
export type Part = Box & { id: number; up: number | null; kind: 'button' | 'field' | 'words' | 'picture' | 'group'; label: string; /** The words it shows, when its name does not say them. Only for finding private things; never sent. */ shows?: string; /** The testID, for whoever fixes it. */ code?: string; /** A title, which says where someone is and little about them. */ heading?: boolean; /** A slider, whose place gives its number away. */ amount?: boolean; /** A box someone has typed in. */ filled?: boolean; /** A box for a password or a card. */ secret?: boolean; /** Someone's own workout video, or a still from it. */ film?: boolean; /** It shows behind an open sheet, so nobody can point at it, but it can still give something away. */ behind?: boolean };
export type Shot = Box & {
  /** A PNG as a data address. */ uri: string;
  /** In the order they are drawn. Ask `partsAt` for what lies under a finger. */ parts: Part[];
  /** The part of a long page that was on the screen when the picture was taken. */ seen: { top: number; height: number };
  /** On a long page, the piece of the screen that moved, from the top of the screen. What is above and below it stood still. */ moves?: { from: number; to: number };
};
export type Length = /** Only what shows. */ 'view' | /** The whole page, as long as it is. */ 'page';

const inside = (b: Box, x: number, y: number, room = 0) => x >= b.x - room && x <= b.x + b.w + room && y >= b.y - room && y <= b.y + b.h + room;
/** Every part under a point, smallest first. A near miss still finds something small. */
export function partsAt(shot: Shot, x: number, y: number): Part[] {
  const size = (b: Box) => b.w * b.h, near = shot.parts.filter((p) => !p.behind), found = near.filter((p) => inside(p, x, y));
  if (found.length) return found.sort((a, b) => size(a) - size(b));
  return near.filter((p) => inside(p, x, y, 12)).sort((a, b) => size(a) - size(b)).slice(0, 1);
}
export const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
