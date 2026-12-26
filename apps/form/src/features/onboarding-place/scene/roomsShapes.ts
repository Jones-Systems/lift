// Foliage and leaves for the rooms, worked out once when the file loads, in the same hand as the land outside.
import { hand, pt } from './landscapeShapes';

const disc = (x: number, y: number, r: number) => `M${pt(x - r, y)}a${r.toFixed(1)} ${r.toFixed(1)} 0 1 1 ${(r * 2).toFixed(1)} 0a${r.toFixed(1)} ${r.toFixed(1)} 0 1 1 ${(-r * 2).toFixed(1)} 0Z`;

export type Foliage = { body: string; lit: string; leaves: string };
/** A leafy mass from a few rounded clumps, each with a broken edge; `lit` is the side that catches the light. */
export function foliage(clumps: readonly (readonly [number, number, number])[], seed: number): Foliage {
  const rand = hand(seed);
  const out: Foliage = { body: '', lit: '', leaves: '' };
  for (const [x, y, r] of clumps) {
    out.body += disc(x, y, r);
    for (let i = 0; i < 13; i += 1) {
      const a = ((i + rand() * 0.7) / 13) * Math.PI * 2;
      out.body += disc(x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9, r * (0.11 + rand() * 0.1));
    }
    // single leaves break the edge, so it never reads as a row of balls
    for (let i = 0; i < 20; i += 1) {
      const a = ((i + rand() * 0.9) / 20) * Math.PI * 2;
      const out1 = r * (0.9 + rand() * 0.12);
      out.body += leaf(x + Math.cos(a) * out1, y + Math.sin(a) * out1, 6 + rand() * 3.5, 2.1, (a * 180) / Math.PI + 90 + (rand() - 0.5) * 80);
    }
    const lx = x - r * 0.12;
    const ly = y - r * 0.24;
    for (let i = 0; i < 11; i += 1) {
      const a = rand() * Math.PI * 2;
      const d = Math.sqrt(rand()) * r * 0.62;
      const px = lx + Math.cos(a) * d * 1.1;
      const py = ly + Math.sin(a) * d * 0.8;
      out.lit += disc(px, py, r * (0.09 + rand() * 0.13));
      out.lit += leaf(px + r * 0.1, py - r * 0.06, 5 + rand() * 3, 1.8, rand() * 360);
    }
    for (let i = 0; i < 14; i += 1) {
      const a = rand() * Math.PI * 2;
      const d = Math.sqrt(rand()) * r * 0.78;
      out.leaves += leaf(lx + Math.cos(a) * d, ly + Math.sin(a) * d, 5 + rand() * 3, 1.6, -60 + rand() * 120);
    }
  }
  return out;
}

/** One pointed leaf from its stalk at (x, y), `deg` clockwise from straight up. */
export function leaf(x: number, y: number, long: number, wide: number, deg: number): string {
  const a = (deg * Math.PI) / 180;
  const at = (along: number, side: number) => pt(x + Math.sin(a) * along + Math.cos(a) * side, y - Math.cos(a) * along + Math.sin(a) * side);
  return `M${pt(x, y)}C${at(long * 0.3, wide)} ${at(long * 0.72, wide * 0.8)} ${at(long, 0)}C${at(long * 0.72, -wide * 0.5)} ${at(long * 0.3, -wide * 0.8)} ${pt(x, y)}Z`;
}

/** Slim branching stems with small leaves in pairs, like a young olive tree in a pot. */
export function stems(list: readonly (readonly [x0: number, y0: number, x1: number, y1: number, bend: number])[], seed: number): { wood: string; dark: string; light: string } {
  const rand = hand(seed);
  let wood = ''; let dark = ''; let light = '';
  for (const [x0, y0, x1, y1, bend] of list) {
    const cx = (x0 + x1) / 2 + bend;
    const cy = (y0 + y1) / 2;
    wood += `M${pt(x0, y0)}Q${pt(cx, cy)} ${pt(x1, y1)}`;
    const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / 7);
    for (let i = Math.ceil(n * 0.28); i <= n; i += 1) {
      const t = i / n;
      const x = (1 - t) ** 2 * x0 + 2 * t * (1 - t) * cx + t * t * x1;
      const y = (1 - t) ** 2 * y0 + 2 * t * (1 - t) * cy + t * t * y1;
      const lean = (Math.atan2(2 * (1 - t) * (cx - x0) + 2 * t * (x1 - cx), -(2 * (1 - t) * (cy - y0) + 2 * t * (y1 - cy))) * 180) / Math.PI;
      const long = 9 + rand() * 5;
      const open = 42 + rand() * 26;
      dark += leaf(x, y, long, 1.9, lean + (i % 2 ? open : -open));
      light += leaf(x, y, long * 0.92, 1.7, lean + (i % 2 ? -open - 6 : open + 6));
    }
    light += leaf(x1, y1, 11, 1.8, 6);
  }
  return { wood, dark, light };
}
