// The two places the movement can be, and everything between them. The live picture, its still stand-in and the words all
// read the same numbers, so they move as one.
export type Box = Readonly<{ x: number; y: number; w: number; h: number; /** Room kept clear inside the picture for words over it. */ top: number; bottom: number; radius: number }>;
export type Frames = Readonly<{ large: Box; small: Box }>;
export function between({ large: a, small: b }: Frames, share: number): Box {
  const p = Math.min(1, Math.max(0, share)), at = (x: number, y: number) => x + (y - x) * p;
  return { x: at(a.x, b.x), y: at(a.y, b.y), w: at(a.w, b.w), h: at(a.h, b.h), top: at(a.top, b.top), bottom: at(a.bottom, b.bottom), radius: at(a.radius, b.radius) };
}
