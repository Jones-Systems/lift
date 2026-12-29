// Hair that falls to the chin, parted a little off the middle. It is a sheet with an inside of its own, laid over the scalp and
// held by the head, so it needs neither the ears nor the scalp beneath it.
import { step01 } from '../dress';

/** The scalp from the crown down to where the hair ends: height, half the width, front and back. In metres. */
const SCALP = [[1.6905, 0.008, 0.052, 0.022], [1.689, 0.022, 0.068, 0.008], [1.685, 0.036, 0.086, -0.007], [1.678, 0.05, 0.102, -0.02], [1.668, 0.062, 0.114, -0.032], [1.655, 0.071, 0.125, -0.041], [1.638, 0.076, 0.135, -0.049], [1.62, 0.079, 0.141, -0.054], [1.6, 0.0805, 0.144, -0.056], [1.575, 0.0825, 0.146, -0.056], [1.548, 0.081, 0.147, -0.052], [1.52, 0.0755, 0.146, -0.043], [1.49, 0.066, 0.143, -0.029]];
const AROUND = 72, DOWN = 34, /** The first row that can be seen from inside. */ INNER = 18, PART = 0.008;
/** How far round from the middle of the face the hair starts at each height: nothing at the parting, past the temple below it. */
export const opening = (y: number): number => { const t = Math.min(1, Math.max(0, (1.659 - y) / 0.062)); return 1.2 * Math.sqrt(1 - (1 - t) ** 2) - 0.1 * step01(1.57, 1.49, y); };

export type Sheet = { pos: number[]; base: number[]; open: number[]; faces: number[] };
export function fallingHair(): Sheet {
  const row = (r: number): number[] => { const at = r / (DOWN - 1) * (SCALP.length - 1), i = Math.min(SCALP.length - 2, Math.floor(at)), t = at - i; return SCALP[i].map((a, k) => a + (SCALP[i + 1][k] - a) * t); };
  const wide = AROUND + 1, place = (r: number, k: number, out: number): number[] => {
    // The crown is one point, so nobody looks in from above.
    if (r === 0) return [PART, SCALP[0][0] + 0.0035, (SCALP[0][2] + SCALP[0][3]) / 2];
    const [y, a, front, back] = row(r), from = opening(y), turn = from + k / AROUND * (Math.PI * 2 - from * 2), edge = Math.min(turn - from, Math.PI * 2 - from - turn), low = step01(1.6, 1.5, y);
    // Thin along the parting and the temple, fuller behind, and falling in a few loose locks.
    const full = 0.0035 + 0.0125 * step01(0, 0.6, edge) + 0.004 * low * step01(0.35, 0, edge) - 0.003 * low, lock = (0.0011 + 0.0016 * low) * Math.sin(turn * 13 + 1.5 * Math.sin(y * 26 + turn * 2)) + 0.0007 * Math.sin(turn * 31 + y * 40);
    const room = out > 0 ? full + lock * step01(0, 0.3, edge) : Math.max(0.001, full - 0.009), rise = step01(1.63, 1.69, y), c = (front + back) / 2, b = (front - back) / 2, s = Math.sin(turn), z = Math.cos(turn), hem = step01(1.55, 1.49, y) * (0.0025 * Math.sin(turn * 7 + 1) + 0.0012 * Math.sin(turn * 17) + 0.012 * Math.cos(turn) - 0.012 * step01(0.3, 0, edge));
    const flat = Math.sqrt(1 - rise * rise * 0.92);
    return [s * (a + room * flat) + PART * rise, y + room * rise - hem, c + z * (b + room * flat)];
  };
  const out: Sheet = { pos: [], base: [], open: [], faces: [] };
  /** Every point of one side, evened out from crown to ends so that no step shows in the outline. */
  const drape = (side: number): number[][][] => {
    let grid = Array.from({ length: DOWN }, (_, r) => Array.from({ length: wide }, (_x, k) => place(r, k, side)));
    for (let pass = 0; pass < 5; pass += 1) grid = grid.map((line, r) => (r === 0 || r === DOWN - 1 ? line : line.map((p, k) => p.map((x, i) => (grid[r - 1][k][i] + 2 * x + grid[r + 1][k][i]) / 4))));
    return grid;
  };
  const lay = (first: number, side: number): number => {
    const start = out.pos.length / 3, grid = drape(side);
    for (let r = first; r < DOWN; r += 1) for (let k = 0; k < wide; k += 1) { const p = grid[r][k]; out.pos.push(...p); out.base.push((k / AROUND - 0.5) * 0.62, 1.62 + (row(r)[0] - 1.6) * 0.22, -0.02); out.open.push(side > 0 ? 1 - 0.18 * step01(1.6, 1.49, p[1]) : 0.25); }
    for (let r = 0; r < DOWN - 1 - first; r += 1) for (let k = 0; k < AROUND; k += 1) { const o = start + r * wide + k; if (side > 0) out.faces.push(o, o + wide, o + 1, o + 1, o + wide, o + wide + 1); else out.faces.push(o, o + 1, o + wide, o + 1, o + wide + 1, o + wide); }
    return start;
  };
  const outer = lay(0, 1) + INNER * wide, inner = lay(INNER, -1), join = (a: number, b: number, c: number, d: number) => out.faces.push(a, c, b, b, c, d);
  for (let k = 0; k < AROUND; k += 1) { const o = (DOWN - 1 - INNER) * wide + k; join(outer + o, outer + o + 1, inner + o, inner + o + 1); }
  for (let r = 0; r < DOWN - 1 - INNER; r += 1) for (const k of [0, AROUND]) { const o = r * wide + k; if (k) join(outer + o + wide, outer + o, inner + o + wide, inner + o); else join(outer + o, outer + o + wide, inner + o, inner + o + wide); }
  return out;
}
/** Whether a place on the head lies well under the hair. */
export const covered = (x: number, y: number, z: number): boolean => { const turn = Math.abs(Math.atan2(x, z - 0.045)); return y > 1.5 && turn > opening(y) + 0.16 && (y > 1.53 || Math.abs(x) > 0.066 || z < 0); };
