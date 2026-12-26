import type { Family } from '../contract';

/**
 * Cover pictures for the learning center: a few large cut-outs on plain ground, one idea each.
 * A picture is a pile of pieces, back to front, on a 320 x 220 table. A piece with a pin settles
 * into place from it. Colours are names, so a host app's skin recolours them all.
 */
export type Tone = Family | `pale-${Family}` | `deep-${Family}` | 'page' | 'ink' | 'soft' | 'sun' | 'sunPale' | 'action';
export type Part = { d: string; fill?: Tone; stroke?: Tone; width?: number; /** No shadow. */ flat?: boolean };
export type Piece = {
  parts: Part[]; pin?: readonly [number, number]; /** Degrees it settles from. */ swing?: number;
  /** Floors: trimmed to the sheet, and left out where the page draws its own ground. */ ground?: boolean;
};
export type Art = {
  /** The sheet the picture sits on, its colour, and the words' colour on it. */
  outline: string; sheet: Tone; onSheet: 'ink' | 'page';
  /** The ground under the picture, where a title can go. */
  base: Tone; onBase: 'ink' | 'page';
  /** The colour of the small leaf beside each section heading. */
  mark: Tone;
  pieces: Piece[];
};
export const table = { w: 320, h: 220 };

type P = readonly [number, number];
const f = (v: number) => Math.round(v * 10) / 10;
const wobble = (i: number, seed: number) => Math.sin(i * 12.9 + seed * 7.3);

/** A smooth outline through every point. */
function loop(points: P[], open = false) {
  const n = points.length;
  const at = (i: number) => open ? points[Math.max(0, Math.min(n - 1, i))] : points[(i + n) % n];
  let d = `M${f(at(0)[0])} ${f(at(0)[1])}`;
  for (let i = 0; i < n - (open ? 1 : 0); i++) {
    const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    d += `C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (e[0] - b[0]) / 6)} ${f(c[1] - (e[1] - b[1]) / 6)} ${f(c[0])} ${f(c[1])}`;
  }
  return open ? d : d + 'Z';
}
const line = (...points: P[]) => loop(points, true);
/** Straight scissor cuts with softened corners. */
function cut(points: P[], r = 3) {
  const n = points.length;
  return points.map((p, i) => {
    const a = points[(i + n - 1) % n], b = points[(i + 1) % n];
    const to = (q: P) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, k = Math.min(r, l / 2) / l; return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k] as const; };
    const [s, e] = [to(a), to(b)];
    return `${i ? 'L' : 'M'}${f(s[0])} ${f(s[1])}Q${f(p[0])} ${f(p[1])} ${f(e[0])} ${f(e[1])}`;
  }).join('') + 'Z';
}
const turned = (points: P[], cx: number, cy: number, deg: number): P[] => {
  const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  return points.map(([x, y]) => [cx + x * c - y * s, cy + x * s + y * c]);
};
/** A slip of paper cut by hand: never quite square. */
function slip(cx: number, cy: number, w: number, h: number, deg = 0, seed = 1, r = 3) {
  const o = Math.min(w, h) * 0.03;
  const corners: P[] = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
  return cut(turned(corners.map(([x, y], i) => [x + o * wobble(i, seed), y + o * wobble(i + 4, seed)]), cx, cy, deg), r);
}
function disc(cx: number, cy: number, r: number, seed = 1) {
  return loop(Array.from({ length: 12 }, (_, i) => {
    const a = i / 12 * Math.PI * 2, q = r * (1 + 0.018 * wobble(i, seed));
    return [cx + q * Math.cos(a), cy + q * Math.sin(a)] as const;
  }));
}
/** A slim leaf, pointed at both ends. */
const blade = (long: number, wide: number): P[] => [[0, 0], [long * 0.22, -wide * 0.36], [long * 0.52, -wide * 0.5], [long * 0.8, -wide * 0.28], [long, 0], [long * 0.8, wide * 0.22], [long * 0.5, wide * 0.42], [long * 0.2, wide * 0.3]];
/** An olive branch: a thin stem, leaves on alternate sides and one at the tip. All one colour, so it reads as one cut. */
function branch(x: number, y: number, long: number, leaf: number, deg: number, leaves: number) {
  const pieces: P[][] = [[[0, -long * 0.014], [long * 0.86, -long * 0.007], [long * 0.86, long * 0.007], [0, long * 0.014]]];
  for (let i = 0; i < leaves; i++) {
    const at = long * (0.16 + 0.68 * i / leaves), side = i % 2 ? 1 : -1, size = leaf * (1 - 0.22 * i / leaves);
    pieces.push(turned(blade(size, size * 0.36), at, 0, side * 44));
  }
  pieces.push(turned(blade(leaf * 0.86, leaf * 0.3), long * 0.8, 0, 0));
  return pieces.map((piece, i) => { const placed = turned(piece, x, y, deg); return i ? loop(placed) : cut(placed, 1); }).join('');
}
const only = (...parts: Part[]): Piece => ({ parts });
const ground = (...parts: Part[]): Piece => ({ parts, ground: true });
/** The two sheet shapes covers use: a plain hand-cut sheet, and one with a rounded head. */
const sheetOf = (seed: number, r = 10) => cut([[7 + 3 * wobble(1, seed), 12 + 4 * wobble(2, seed)], [312 + 3 * wobble(3, seed), 11 + 4 * wobble(4, seed)], [313 + 3 * wobble(5, seed), 212 + 3 * wobble(6, seed)], [7 + 3 * wobble(7, seed), 211 + 3 * wobble(8, seed)]], r);
const arched = 'M8 206C6 172 7 142 9 116C13 52 74 13 158 12C246 11 309 54 312 118C314 150 313 178 314 208Q314 213 308 213L14 212Q8 212 8 206Z';

/** Seven days side by side, one left open. */
const week: Art = {
  outline: sheetOf(1), sheet: 'legs', onSheet: 'ink', base: 'action', onBase: 'page', mark: 'legs',
  pieces: [
    ground({ d: cut([[-20, 188], [160, 185], [340, 189], [340, 240], [-20, 240]], 4), fill: 'action' }),
    only({ d: slip(49, 124, 31, 138, -1, 1), fill: 'page' }, { d: slip(86, 126, 31, 138, 0.6, 2), fill: 'hips' }, { d: slip(123, 123, 31, 138, -0.4, 3), fill: 'deep-back' }),
    { pin: [160, 194], swing: 1.6, parts: [{ d: slip(160, 124, 31, 140, 0.4, 4), fill: 'page' }, { d: branch(160, 186, 106, 30, -90, 6), fill: 'action', flat: true }] },
    only({ d: slip(197, 125, 28, 134, 0, 5), stroke: 'ink', width: 2.4, flat: true }),
    only({ d: slip(234, 124, 31, 138, 0.8, 6), fill: 'deep-back' }, { d: slip(271, 125, 31, 138, -0.8, 7), fill: 'hips' }),
  ],
};

/** A packed bag, a towel and a weight. */
const bag: Art = {
  outline: arched, sheet: 'chest', onSheet: 'ink', base: 'pale-chest', onBase: 'ink', mark: 'chest',
  pieces: [
    ground({ d: cut([[-20, 176], [160, 179], [340, 175], [340, 240], [-20, 240]], 4), fill: 'pale-chest' }),
    { pin: [232, 130], swing: 3, parts: [{ d: cut([[200, 66], [252, 60], [262, 140], [206, 144]], 8), fill: 'page' }, { d: 'M203 80L254 75M204 91L255 86', stroke: 'hips', width: 5, flat: true }] },
    only({ d: line([132, 112], [138, 64], [184, 46], [230, 62], [238, 110]), stroke: 'ink', width: 8 },
      { d: cut([[94, 104], [276, 100], [292, 194], [80, 197]], 24), fill: 'action' }, { d: 'M118 124L256 121', stroke: 'page', width: 3, flat: true }),
    only({ d: 'M42 184H112', stroke: 'soft', width: 9 }, { d: slip(40, 184, 15, 48, 0, 1, 5), fill: 'ink' }, { d: slip(56, 184, 11, 36, 0, 2, 4), fill: 'ink' }, { d: slip(99, 184, 11, 36, 0, 4, 4), fill: 'ink' }, { d: slip(115, 184, 15, 48, 0, 3, 5), fill: 'ink' }),
  ],
};

/** An evening chair with the lamp on. */
const rest: Art = {
  outline: sheetOf(3), sheet: 'ink', onSheet: 'page', base: 'deep-back', onBase: 'page', mark: 'hips',
  pieces: [
    ground({ d: cut([[-20, 190], [160, 187], [340, 191], [340, 240], [-20, 240]], 4), fill: 'deep-back' }),
    only({ d: cut([[204, 60], [244, 60], [302, 204], [146, 204]], 3), fill: 'action', flat: true }, { d: 'M224 62V200', stroke: 'page', width: 4, flat: true }, { d: slip(224, 202, 46, 7, 0, 2, 3), fill: 'page', flat: true }),
    { pin: [224, 26], swing: 3, parts: [{ d: cut([[204, 26], [244, 26], [262, 64], [186, 64]], 4), fill: 'legs' }] },
    only({ d: 'M60 184V203M154 182V203', stroke: 'legs', width: 6, flat: true },
      { d: cut([[56, 76], [152, 72], [156, 160], [54, 162]], 26), fill: 'hips' }, { d: cut([[50, 138], [164, 135], [164, 176], [50, 178]], 10), fill: 'chest' },
      { d: cut([[34, 116], [60, 115], [62, 189], [36, 190]], 11), fill: 'hips' }, { d: cut([[150, 113], [176, 112], [178, 187], [152, 188]], 11), fill: 'hips' }),
  ],
};

/** An open door with a ramp up to it. */
const door: Art = {
  outline: sheetOf(6), sheet: 'back', onSheet: 'ink', base: 'deep-back', onBase: 'page', mark: 'back',
  pieces: [
    ground({ d: cut([[-20, 194], [160, 191], [340, 194], [340, 240], [-20, 240]], 4), fill: 'deep-back' }),
    only({ d: cut([[128, 32], [268, 29], [271, 200], [130, 201]], 5), fill: 'page' }, { d: 'M170 196V104C171 80 186 66 208 66C231 66 246 81 247 105V196Z', fill: 'action', flat: true }, { d: 'M192 196V108C193 91 203 82 219 82C236 82 246 91 247 107V196Z', fill: 'legs', flat: true }),
    only({ d: cut([[8, 205], [172, 178], [250, 178], [251, 206]], 3), fill: 'hips' }),
    only({ d: line([20, 168], [30, 160], [96, 149], [164, 138]), stroke: 'ink', width: 4.5, flat: true }, { d: 'M34 160V199M98 149V188M160 139V178', stroke: 'ink', width: 4.5, flat: true }),
    { pin: [282, 204], swing: 4, parts: [{ d: branch(278, 206, 116, 42, -84, 6), fill: 'action' }] },
  ],
};

/** A signed page. */
const note: Art = {
  outline: sheetOf(5), sheet: 'arms', onSheet: 'ink', base: 'arms', onBase: 'ink', mark: 'arms',
  pieces: [
    only({ d: slip(178, 114, 146, 178, 7, 2, 3), fill: 'pale-arms' }),
    { pin: [140, 202], swing: -2, parts: [{ d: slip(138, 112, 152, 182, -4, 5, 3), fill: 'page' }, { d: 'M80 58L142 54', stroke: 'ink', width: 8, flat: true },
      { d: 'M82 84L196 76M84 104L198 96M86 124L160 119', stroke: 'arms', width: 5, flat: true },
      { d: 'M92 172C100 142 116 138 112 160C108 180 122 168 130 156C138 146 138 172 150 164C160 156 164 160 186 152', stroke: 'action', width: 4.5, flat: true }] },
    { pin: [196, 158], swing: -4, parts: [{ d: cut(turned([[-52, -7], [62, -7], [62, 7], [-52, 7]], 234, 96, -58), 4), fill: 'ink' }, { d: cut(turned([[-70, 0], [-50, -7], [-50, 7]], 234, 96, -58), 1), fill: 'legs', flat: true }, { d: cut(turned([[8, -7.5], [16, -7.5], [16, 7.5], [8, 7.5]], 234, 96, -58), 1), fill: 'legs', flat: true }] },
  ],
};

/** A folded route, with a way round. */
const map: Art = (() => {
  const x = (i: number) => 28 + i * 66;
  const lift = (i: number) => i % 2 ? 18 : 0;
  const panel = (i: number): Part => ({ d: cut([[x(i), 32 + lift(i)], [x(i + 1), 32 + lift(i + 1)], [x(i + 1), 180 + lift(i + 1)], [x(i), 180 + lift(i)]], 2), fill: i % 2 ? 'pale-hips' : 'page' });
  const route = line([60, 156], [92, 128], [134, 142], [158, 112], [140, 82], [184, 70], [226, 92], [256, 74]);
  return {
    outline: sheetOf(2), sheet: 'hips', onSheet: 'ink', base: 'hips', onBase: 'ink', mark: 'hips',
    pieces: [
      only(panel(0), panel(1), panel(2), panel(3), { d: cut([[160, 148], [226, 128], [292, 146], [292, 182], [226, 164], [160, 182]], 3), fill: 'back', flat: true }),
      only({ d: route, stroke: 'action', width: 7, flat: true }, { d: disc(60, 156, 9), fill: 'ink', flat: true }),
      { pin: [256, 74], swing: 0, parts: [{ d: disc(256, 72, 17), fill: 'action' }, { d: disc(256, 72, 6.5), fill: 'legs', flat: true }] },
    ],
  };
})();

/** Papers kept in one folder, with a tab for each. */
const folder: Art = {
  outline: arched, sheet: 'middle', onSheet: 'ink', base: 'middle', onBase: 'ink', mark: 'middle',
  pieces: [
    only({ d: cut([[50, 72], [58, 56], [112, 54], [122, 68], [266, 66], [270, 200], [50, 202]], 6), fill: 'deep-middle' }),
    { pin: [110, 198], swing: -3, parts: [{ d: slip(134, 108, 122, 142, -6, 3, 3), fill: 'pale-back' }] },
    { pin: [200, 198], swing: 2, parts: [{ d: slip(178, 102, 126, 148, 3, 6, 3), fill: 'page' }, { d: 'M136 48L192 51', stroke: 'ink', width: 8, flat: true }, { d: 'M135 72L222 77M134 90L212 94', stroke: 'middle', width: 5, flat: true }, { d: slip(246, 58, 20, 22, 3, 2, 3), fill: 'hips' }, { d: slip(244, 86, 20, 22, 3, 5, 3), fill: 'legs' }] },
    only({ d: cut([[38, 112], [282, 106], [272, 206], [48, 209]], 9), fill: 'action' }, { d: slip(98, 148, 64, 26, -1, 2, 2), fill: 'page', flat: true }),
  ],
};

/** For an article nobody has made a picture for yet. */
const plain: Art = {
  outline: sheetOf(4), sheet: 'pale-legs', onSheet: 'ink', base: 'pale-legs', onBase: 'ink', mark: 'legs',
  pieces: [
    only({ d: cut([[160, 72], [118, 56], [40, 62], [38, 188], [118, 182], [160, 200]], 4), fill: 'page' }, { d: cut([[160, 72], [202, 56], [280, 62], [282, 188], [202, 182], [160, 200]], 4), fill: 'page' },
      { d: 'M66 92L124 87M66 112L132 108M66 132L116 128', stroke: 'arms', width: 5, flat: true }),
    { pin: [220, 176], swing: 3, parts: [{ d: branch(220, 176, 104, 40, -84, 6), fill: 'action', flat: true }] },
  ],
};

export type ArtName = 'week' | 'bag' | 'rest' | 'door' | 'note' | 'map' | 'folder' | 'plain';
export const arts: Record<ArtName, Art> = { week, bag, rest, door, note, map, folder, plain };
/** One leaf beside each section heading, on a 48 x 48 table. */
export const sprigs = [branch(10, 44, 40, 18, -60, 4), branch(22, 46, 36, 18, -86, 4), branch(38, 44, 40, 18, -120, 4), branch(15, 46, 37, 17, -72, 5)];
