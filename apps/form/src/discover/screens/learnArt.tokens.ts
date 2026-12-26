import type { Family } from '../contract';

/**
 * Cover pictures for the learning center, cut from paper. A picture is a pile of pieces, back to
 * front, on a 320 x 220 table. A piece with a pin can swing from it, and a piece can also be used
 * on its own beside a section heading. Colours are names, so a host app's skin recolours them all.
 */
export type Tone = Family | `pale-${Family}` | `deep-${Family}` | 'page' | 'ink' | 'soft' | 'sun' | 'sunPale' | 'action' | 'heat';
export type Part = { d: string; fill?: Tone; stroke?: Tone; width?: number; dash?: string; /** No shadow. */ flat?: boolean };
export type Piece = {
  parts: Part[]; pin?: readonly [number, number]; /** Degrees it swings from. */ swing?: number;
  /** Hills and floors: trimmed to the sheet, and left out where the page draws its own ground. */ ground?: boolean;
};
export type Box = readonly [x: number, y: number, w: number, h: number];
/** A crop of the picture: which pieces, and where they are. */
export type Spot = { pieces: number[]; box: Box };
export type Art = {
  /** The sheet the picture sits on, its colour, and the words' colour on it. */
  outline: string; sheet: Tone; onSheet: 'ink' | 'page';
  /** The ground under the picture, where a title can go. */
  base: Tone; onBase: 'ink' | 'page';
  pieces: Piece[]; spots: Spot[];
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
  const o = Math.min(w, h) * 0.035;
  const corners: P[] = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
  return cut(turned(corners.map(([x, y], i) => [x + o * wobble(i, seed), y + o * wobble(i + 4, seed)]), cx, cy, deg), r);
}
function disc(cx: number, cy: number, r: number, squash = 1, seed = 1) {
  return loop(Array.from({ length: 12 }, (_, i) => {
    const a = i / 12 * Math.PI * 2, q = r * (1 + 0.022 * wobble(i, seed));
    return [cx + q * Math.cos(a), cy + q * Math.sin(a) * squash] as const;
  }));
}
/** A rosette, a sun or a splash, by the number and depth of its points. */
function burst(cx: number, cy: number, r: number, points: number, depth = 0.14) {
  return loop(Array.from({ length: points * 2 }, (_, i) => {
    const a = i / points * Math.PI, q = r * (i % 2 ? 1 - depth : 1);
    return [cx + q * Math.cos(a), cy + q * Math.sin(a)] as const;
  }));
}
function leaf(x: number, y: number, long: number, wide: number, deg: number) {
  return loop(turned([[0, 0], [long * 0.3, -wide * 0.48], [long * 0.68, -wide * 0.4], [long, 0], [long * 0.66, wide * 0.42], [long * 0.28, wide * 0.46]], x, y, deg));
}
const spark = (x: number, y: number, r: number) => `M${x} ${y - r}Q${f(x + r * 0.16)} ${f(y - r * 0.16)} ${x + r} ${y}Q${f(x + r * 0.16)} ${f(y + r * 0.16)} ${x} ${y + r}Q${f(x - r * 0.16)} ${f(y + r * 0.16)} ${x - r} ${y}Q${f(x - r * 0.16)} ${f(y - r * 0.16)} ${x} ${y - r}Z`;
const tick = (x: number, y: number, s: number) => `M${x - s} ${y}L${f(x - s * 0.25)} ${f(y + s * 0.72)}L${x + s} ${f(y - s * 0.72)}`;

const only = (...parts: Part[]): Piece => ({ parts });
const ground = (...parts: Part[]): Piece => ({ parts, ground: true });

/** Seven days on a washing line. One has blown off, and the week still hangs together. */
const week: Art = (() => {
  const string = (x: number) => f(52 + 30 * Math.sin((x - 24) / 274 * Math.PI) - (x - 24) * 0.03);
  const day = (x: number, fill: Tone, seed: number, ...mark: Part[]): Piece => {
    const y = string(x);
    return { pin: [x, y], swing: 12 + 5 * wobble(seed, 2), parts: [
      { d: slip(x, y + 23, 34, 47, 3 * wobble(seed, 3), seed), fill }, ...mark, { d: slip(x, y + 1, 6, 12, 0, seed), fill: 'deep-legs', flat: true }] };
  };
  const at = (x: number) => string(x) + 26;
  return {
    outline: cut([[5, 26], [158, 12], [314, 20], [311, 118], [317, 210], [158, 217], [3, 208], [9, 118]], 16), sheet: 'legs', onSheet: 'ink', base: 'middle', onBase: 'ink',
    pieces: [
      only({ d: disc(252, 74, 45), fill: 'hips' }),
      ground({ d: loop([[-20, 240], [-10, 176], [50, 158], [120, 172], [190, 152], [262, 164], [330, 146], [344, 240]]), fill: 'action' },
        { d: loop([[-30, 240], [-20, 196], [70, 186], [150, 194], [230, 182], [340, 180], [350, 240]]), fill: 'middle' }),
      only({ d: cut([[17, 40], [28, 38], [30, 196], [18, 198]]), fill: 'deep-legs' }, { d: cut([[294, 32], [305, 33], [306, 188], [295, 190]]), fill: 'deep-legs' },
        { d: line(...[24, 70, 116, 160, 206, 252, 299].map(x => [x, string(x)] as const)), stroke: 'ink', width: 2.6, flat: true }),
      day(54, 'page', 1, { d: burst(54, at(54), 10, 9, 0.3), fill: 'sun', flat: true }),
      day(94, 'back', 2, { d: `M86 ${at(94)}h16M86 ${at(94) - 6}v12M102 ${at(94) - 6}v12`, stroke: 'ink', width: 4, flat: true }),
      day(134, 'page', 3, { d: leaf(127, at(134) + 8, 22, 15, -48), fill: 'middle', flat: true }),
      { parts: [{ d: slip(174, string(174) + 1, 6, 12, 0, 3), fill: 'deep-legs', flat: true }] },
      day(214, 'chest', 5, { d: `M214 ${f(at(214) + 9)}C202 ${f(at(214) + 1)} 204 ${f(at(214) - 9)} 210 ${f(at(214) - 8)}Q213 ${f(at(214) - 8)} 214 ${f(at(214) - 4)}Q215 ${f(at(214) - 8)} 218 ${f(at(214) - 8)}C224 ${f(at(214) - 9)} 226 ${f(at(214) + 1)} 214 ${f(at(214) + 9)}Z`, fill: 'heat', flat: true }),
      day(254, 'page', 6, { d: `M246 ${at(254) - 6}h14v7a7 7 0 0 1-14 0ZM260 ${at(254) - 4}q6 0 5 5q-1 3-6 3`, stroke: 'deep-back', fill: 'back', width: 2.6, flat: true }),
      { pin: [194, 128], swing: 26, parts: [{ d: slip(178, 152, 34, 47, 27, 4), fill: 'arms' }, { d: 'M170 144L188 153M166 153L178 159', stroke: 'page', width: 3.6, flat: true }] },
    ],
    spots: [{ pieces: [3], box: [32, 50, 46, 72] }, { pieces: [7], box: [190, 62, 48, 72] }, { pieces: [9], box: [148, 118, 62, 70] }, { pieces: [8], box: [230, 52, 48, 72] }],
  };
})();

/** A bag packed for day one, with a question tied to the handle. */
const bag: Art = {
  outline: loop([[20, 96], [44, 40], [104, 24], [170, 30], [242, 22], [298, 58], [312, 124], [300, 190], [230, 214], [140, 210], [56, 214], [14, 170]]), sheet: 'chest', onSheet: 'ink', base: 'hips', onBase: 'ink',
  pieces: [
    ground({ d: loop([[-20, 240], [-10, 186], [70, 178], [170, 184], [270, 176], [330, 182], [340, 240]]), fill: 'hips' }),
    { pin: [92, 150], swing: 9, parts: [{ d: cut([[74, 52], [80, 40], [104, 38], [112, 50], [114, 150], [76, 152]], 8), fill: 'back' }, { d: slip(92, 32, 22, 18, -2, 3), fill: 'ink', flat: true }, { d: slip(94, 84, 40, 14, 0, 2), fill: 'page', flat: true }] },
    { pin: [196, 150], swing: -7, parts: [{ d: cut([[168, 62], [222, 52], [236, 66], [232, 130], [176, 138]], 9), fill: 'page' }, { d: line([176, 76], [200, 72], [232, 74]), stroke: 'hips', width: 5, flat: true }, { d: line([176, 88], [200, 84], [232, 86]), stroke: 'hips', width: 5, flat: true }] },
    only({ d: line([96, 112], [106, 66], [150, 52], [194, 66], [206, 112]), stroke: 'deep-legs', width: 10 },
      { d: loop([[36, 120], [70, 104], [150, 100], [230, 104], [262, 122], [270, 160], [254, 196], [150, 202], [46, 196], [28, 160]]), fill: 'action' },
      { d: loop([[36, 120], [58, 108], [66, 150], [58, 196], [44, 194], [28, 160]]), fill: 'middle', flat: true },
      { d: loop([[262, 122], [240, 108], [232, 150], [240, 197], [255, 195], [270, 160]]), fill: 'middle', flat: true },
      { d: line([82, 120], [150, 116], [220, 120]), stroke: 'page', width: 3, dash: '7 6', flat: true }),
    { pin: [150, 54], swing: 20, parts: [{ d: line([150, 54], [156, 74], [160, 92]), stroke: 'ink', width: 2.6, flat: true }, { d: cut([[142, 98], [160, 88], [180, 96], [182, 150], [144, 152]], 5), fill: 'sun' }, { d: disc(161, 100, 3.6), fill: 'action', flat: true },
      { d: 'M154 118c0-6 4-8.5 9-8.5s9 3 9 8c0 6-8.5 6-8.5 12', stroke: 'ink', width: 4.6, flat: true }, { d: 'M163.5 140h.1', stroke: 'ink', width: 6, flat: true }] },
    { pin: [255, 196], parts: [{ d: cut([[214, 170], [296, 164], [297, 175], [215, 181]]), fill: 'soft' }, { d: slip(222, 176, 17, 46, -4, 1, 6), fill: 'ink' }, { d: slip(239, 174, 11, 34, -4, 2, 5), fill: 'ink' }, { d: slip(289, 170, 17, 46, -4, 3, 6), fill: 'ink' }, { d: slip(272, 171, 11, 34, -4, 4, 5), fill: 'ink' }] },
  ],
  spots: [{ pieces: [1], box: [62, 18, 64, 138] }, { pieces: [4], box: [130, 50, 64, 108] }, { pieces: [5], box: [206, 138, 98, 68] }, { pieces: [2], box: [160, 44, 84, 100] }],
};

/** Nobody is keeping count tonight, least of all the cat. */
const rest: Art = {
  outline: loop([[10, 120], [22, 60], [70, 22], [140, 12], [220, 16], [284, 36], [314, 92], [312, 160], [276, 204], [196, 216], [110, 212], [36, 200]]), sheet: 'ink', onSheet: 'page', base: 'deep-back', onBase: 'page',
  pieces: [
    only({ d: spark(76, 60, 9), fill: 'sunPale', flat: true }, { d: spark(182, 26, 11), fill: 'sun', flat: true }, { d: spark(300, 124, 8), fill: 'sunPale', flat: true }, { d: spark(122, 32, 6), fill: 'page', flat: true }, { d: spark(222, 108, 5), fill: 'page', flat: true }),
    { pin: [254, 0], swing: 9, parts: [{ d: line([254, 0], [254, 16], [253, 30]), stroke: 'soft', width: 2.4, flat: true }, { d: loop([[262, 26], [282, 40], [290, 66], [278, 92], [252, 102], [226, 92], [216, 78], [240, 80], [260, 66], [264, 46]]), fill: 'sun' }] },
    ground({ d: loop([[-20, 240], [-10, 188], [80, 180], [180, 188], [330, 178], [340, 240]]), fill: 'deep-back' }),
    only({ d: cut([[62, 96], [186, 88], [200, 194], [50, 200]], 5), fill: 'page' }, { d: cut([[60, 98], [187, 89], [190, 112], [58, 121]], 5), fill: 'chest', flat: true },
      ...[0, 1, 2, 3, 4, 5].map((i): Part => ({ d: disc(76 + (i % 4) * 32 + (i > 3 ? 2 : 0), (i > 3 ? 172 : 140) - (i % 4) * 2, [9, 6, 10, 7, 8, 5][i], 1, i), fill: (['middle', 'pale-middle', 'sun', 'pale-chest', 'back', 'pale-middle'] as const)[i], flat: true })),
      { d: 'M92 84v18M154 80v18', stroke: 'soft', width: 5, flat: true }),
    { pin: [24, 0], swing: 13, parts: [
      { d: disc(26, 14, 14, 0.72, 1), stroke: 'hips', width: 8 }, { d: disc(34, 34, 10, 1.3, 2), stroke: 'back', width: 8 }, { d: disc(42, 58, 14, 0.76, 3), stroke: 'middle', width: 8 }, { d: 'M38 74C30 92 40 104 52 98', stroke: 'chest', width: 8 }] },
    only(
      { d: loop([[276, 178], [300, 168], [306, 184], [294, 198], [262, 202], [240, 200]]), fill: 'hips' },
      { d: loop([[150, 184], [164, 160], [200, 148], [246, 150], [280, 170], [286, 192], [262, 204], [200, 206], [158, 202]]), fill: 'hips' },
      { d: line([214, 150], [218, 160], [216, 168]), stroke: 'deep-hips', width: 5, flat: true }, { d: line([234, 150], [239, 161], [237, 170]), stroke: 'deep-hips', width: 5, flat: true }, { d: line([253, 155], [258, 165], [257, 174]), stroke: 'deep-hips', width: 5, flat: true },
      { d: cut([[140, 168], [142, 144], [160, 158], [176, 156], [190, 142], [194, 168]], 4), fill: 'hips', flat: true },
      { d: loop([[138, 178], [148, 160], [168, 154], [188, 160], [198, 178], [188, 196], [168, 202], [148, 196]]), fill: 'hips' },
      { d: 'M150 178q5 5 10 0M176 178q5 5 10 0', stroke: 'ink', width: 3, flat: true }, { d: 'M165 185h6l-3 4Z', fill: 'deep-hips', flat: true },
      { d: loop([[186, 204], [204, 196], [222, 200], [220, 208], [196, 210]]), fill: 'pale-hips', flat: true }),
  ],
  spots: [{ pieces: [1], box: [206, 6, 92, 102] }, { pieces: [4], box: [4, 0, 58, 108] }, { pieces: [3], box: [46, 76, 158, 128] }, { pieces: [5], box: [132, 136, 180, 80] }],
};

/** A way in that works: ramp, rail, wide door, light on. */
const door: Art = {
  outline: cut([[8, 74], [70, 28], [160, 14], [262, 16], [312, 60], [316, 206], [160, 216], [4, 208]], 26), sheet: 'back', onSheet: 'ink', base: 'deep-back', onBase: 'page',
  pieces: [
    only({ d: loop([[46, 74], [57, 60], [75, 62], [90, 51], [112, 58], [119, 70], [108, 81], [60, 83]]), fill: 'page' }),
    only({ d: cut([[146, 40], [294, 30], [298, 200], [148, 200]], 4), fill: 'page' },
      { d: cut([[190, 88], [256, 85], [258, 190], [190, 190]], 4), fill: 'sun', flat: true },
      { d: cut([[190, 190], [258, 190], [240, 164], [206, 164]], 2), fill: 'sunPale', flat: true },
      { d: disc(168, 112, 12), fill: 'arms', flat: true }),
    { parts: [{ d: cut([[256, 85], [286, 74], [288, 204], [258, 190]], 3), fill: 'action' }, { d: disc(279, 142, 3.8), fill: 'sun', flat: true }] },
    only({ d: loop([[136, 52], [140, 28], [300, 16], [308, 42], [292, 56], [276, 45], [258, 58], [242, 47], [224, 60], [207, 50], [190, 63], [173, 53], [156, 66]]), fill: 'hips' }),
    { pin: [122, 76], swing: 14, parts: [{ d: 'M104 74h46', stroke: 'ink', width: 4, flat: true }, { d: 'M114 76v10M136 76v10', stroke: 'ink', width: 2.4, flat: true }, { d: slip(125, 101, 46, 32, 0, 4, 5), fill: 'ink' }, { d: 'M112 101h22M127 93l8 8-8 8', stroke: 'page', width: 4, flat: true }] },
    ground({ d: cut([[-20, 200], [190, 180], [262, 182], [340, 192], [340, 240], [-20, 240]], 3), fill: 'deep-back' }),
    only({ d: cut([[14, 202], [188, 176], [260, 180], [260, 208], [14, 210]], 4), fill: 'legs' }, { d: 'M36 202L182 181', stroke: 'page', width: 3, dash: '9 8', flat: true }),
    only({ d: line([28, 166], [36, 158], [104, 148], [178, 137]), stroke: 'ink', width: 6 }, { d: 'M42 160L44 194M106 150L108 186M172 140L174 176', stroke: 'ink', width: 5, flat: true }),
    { pin: [302, 196], swing: 8, parts: [{ d: leaf(300, 176, 34, 15, -112), fill: 'middle' }, { d: leaf(302, 176, 36, 15, -72), fill: 'deep-middle' }, { d: leaf(302, 178, 24, 13, -32), fill: 'middle' }, { d: cut([[288, 174], [316, 172], [312, 200], [292, 201]], 4), fill: 'hips' }] },
  ],
  spots: [{ pieces: [4], box: [98, 66, 58, 56] }, { pieces: [8], box: [268, 132, 52, 72] }, { pieces: [1, 2, 3], box: [130, 12, 184, 196] }, { pieces: [6, 7], box: [6, 128, 262, 88] }],
};

/** One signed note, its limits still attached. */
const note: Art = {
  outline: loop([[14, 118], [26, 54], [70, 20], [140, 10], [224, 10], [292, 34], [312, 104], [300, 176], [246, 210], [160, 217], [70, 214], [22, 180]]), sheet: 'arms', onSheet: 'ink', base: 'arms', onBase: 'ink',
  pieces: [
    { pin: [150, 214], swing: 5, parts: [{ d: slip(172, 116, 150, 176, 8, 2, 4), fill: 'pale-arms' }] },
    { pin: [120, 30], swing: -4, parts: [{ d: slip(142, 114, 150, 176, -5, 5, 4), fill: 'page' },
      { d: 'M84 62L146 57', stroke: 'ink', width: 9, flat: true }, { d: 'M88 86L204 76M90 102L188 94M91 118L198 109M93 134L166 128', stroke: 'arms', width: 6, flat: true },
      { d: 'M98 172C104 150 114 150 112 166C110 180 118 170 124 160C130 150 132 172 140 164C146 158 150 162 164 156', stroke: 'action', width: 4.4, flat: true }] },
    only({ d: 'M104 44V20a9 9 0 0 1 18 0V54a14 14 0 0 1-28 0V26', stroke: 'deep-arms', width: 4.6 }),
    { pin: [214, 152], swing: 16, parts: [{ d: cut([[198, 160], [216, 156], [212, 212], [202, 200], [190, 208]], 2), fill: 'heat' }, { d: cut([[214, 156], [232, 158], [244, 204], [230, 200], [222, 212]], 2), fill: 'heat' }, { d: burst(214, 148, 35, 13, 0.15), fill: 'hips' }, { d: disc(214, 148, 22), fill: 'pale-hips', flat: true }, { d: tick(214, 149, 11), stroke: 'deep-hips', width: 6, flat: true }] },
    { pin: [250, 168], swing: -10, parts: [{ d: cut(turned([[-46, -9], [40, -9], [40, 9], [-46, 9]], 272, 92, -64), 5), fill: 'legs' }, { d: cut(turned([[-64, 0], [-44, -9], [-44, 9]], 272, 92, -64), 2), fill: 'ink', flat: true }, { d: cut(turned([[28, -9.5], [42, -9.5], [42, 9.5], [28, 9.5]], 272, 92, -64), 4), fill: 'heat', flat: true }] },
  ],
  spots: [{ pieces: [4], box: [230, 36, 84, 124] }, { pieces: [3], box: [174, 108, 80, 108] }, { pieces: [1, 2], box: [58, 4, 172, 204] }, { pieces: [2], box: [86, 6, 44, 68] }],
};

/** An ordinary route with a hill, a pond and a way round. */
const map: Art = (() => {
  const x = (i: number) => 30 + i * 66;
  const lift = (i: number) => i % 2 ? 20 : 0;
  const panel = (i: number): Part => ({ d: cut([[x(i), 40 + lift(i)], [x(i + 1), 40 + lift(i + 1)], [x(i + 1), 184 + lift(i + 1)], [x(i), 184 + lift(i)]], 2), fill: i % 2 ? 'middle' : 'pale-middle' });
  const route = line([54, 172], [84, 146], [128, 160], [150, 116], [126, 88], [176, 82], [220, 106]);
  return {
    outline: cut([[14, 20], [120, 26], [220, 12], [312, 28], [304, 112], [314, 204], [196, 214], [104, 204], [6, 212], [16, 112]], 14), sheet: 'hips', onSheet: 'ink', base: 'hips', onBase: 'ink',
    pieces: [
      only(panel(0), panel(1), panel(2), panel(3),
        { d: loop([[166, 134], [192, 122], [222, 134], [254, 128], [266, 150], [240, 168], [206, 160], [176, 162]]), fill: 'back', flat: true },
        { d: 'M206 142q7-5 14 0t14 0', stroke: 'page', width: 3, flat: true }),
      only({ d: loop([[44, 92], [58, 62], [70, 92]]), fill: 'deep-middle' }, { d: loop([[64, 102], [80, 68], [94, 104]]), fill: 'action' }, { d: loop([[262, 104], [274, 78], [287, 106]]), fill: 'deep-middle' }),
      only({ d: route, stroke: 'page', width: 11, flat: true }, { d: route, stroke: 'heat', width: 5, dash: '11 9', flat: true }, { d: disc(54, 172, 9), fill: 'ink' }),
      { pin: [222, 108], swing: 15, parts: [{ d: loop([[222, 110], [204, 78], [194, 52], [206, 26], [226, 18], [248, 28], [256, 54], [244, 80]]), fill: 'heat' }, { d: disc(225, 52, 13), fill: 'sunPale', flat: true }] },
      { pin: [106, 180], swing: -12, parts: [{ d: 'M112 176L104 118', stroke: 'ink', width: 5, flat: true }, { d: cut([[103, 118], [142, 120], [130, 132], [144, 146], [107, 146]], 3), fill: 'sun' }] },
    ],
    spots: [{ pieces: [3], box: [186, 10, 78, 104] }, { pieces: [2], box: [38, 70, 194, 116] }, { pieces: [4], box: [96, 108, 56, 74] }, { pieces: [1], box: [38, 54, 62, 56] }],
  };
})();

/** Every instruction in one folder, and the right glasses to read it with. */
const folder: Art = {
  outline: loop([[12, 122], [20, 74], [56, 60], [82, 30], [130, 34], [168, 14], [214, 34], [258, 38], [280, 70], [310, 96], [306, 150], [282, 188], [230, 204], [160, 214], [84, 206], [36, 180]]), sheet: 'middle', onSheet: 'ink', base: 'middle', onBase: 'ink',
  pieces: [
    only({ d: cut([[42, 62], [52, 44], [112, 40], [122, 56], [262, 48], [268, 194], [48, 202]], 7), fill: 'deep-legs' }),
    { pin: [90, 190], swing: -8, parts: [{ d: slip(130, 98, 116, 150, -11, 3, 3), fill: 'pale-back' }, { d: 'M78 50L138 38', stroke: 'back', width: 8, flat: true }] },
    { pin: [220, 190], swing: 7, parts: [{ d: slip(180, 98, 122, 150, 6, 6, 3), fill: 'page' }, { d: 'M136 44L196 50', stroke: 'ink', width: 9, flat: true }, { d: 'M134 68L228 78M132 86L214 95M130 104L222 114', stroke: 'middle', width: 6, flat: true }, { d: slip(242, 60, 26, 20, 6, 2, 3), fill: 'hips' }] },
    only({ d: cut([[34, 106], [70, 100], [84, 116], [282, 106], [272, 206], [46, 210]], 8), fill: 'sun' }),
    { pin: [196, 120], swing: 10, parts: [
      { d: disc(140, 160, 34, 0.94, 2), fill: 'page' }, { d: disc(222, 155, 34, 0.94, 3), fill: 'page' },
      { d: 'M122 150h36M122 164h28M204 145h36M204 159h30', stroke: 'action', width: 8, flat: true },
      { d: disc(140, 160, 34, 0.94, 2), stroke: 'ink', width: 8, flat: true }, { d: disc(222, 155, 34, 0.94, 3), stroke: 'ink', width: 8, flat: true },
      { d: 'M174 154q7-9 14-1M107 154Q92 138 80 128M255 148Q268 132 282 124', stroke: 'ink', width: 8, flat: true }] },
  ],
  spots: [{ pieces: [2], box: [112, 18, 146, 162] }, { pieces: [0, 1, 3], box: [28, 14, 262, 200] }, { pieces: [4], box: [72, 112, 218, 92] }, { pieces: [1], box: [58, 14, 144, 168] }],
};

/** For an article nobody has drawn a picture for yet. */
const plain: Art = {
  outline: loop([[10, 118], [30, 50], [100, 26], [180, 18], [266, 34], [308, 84], [310, 160], [262, 204], [160, 214], [54, 202]]), sheet: 'pale-legs', onSheet: 'ink', base: 'middle', onBase: 'ink',
  pieces: [
    ground({ d: loop([[-20, 240], [-10, 190], [80, 180], [190, 190], [330, 178], [340, 240]]), fill: 'middle' }),
    { parts: [{ d: cut([[160, 84], [120, 64], [40, 70], [36, 186], [118, 182], [160, 204]], 5), fill: 'page' }, { d: cut([[160, 84], [200, 64], [282, 70], [286, 186], [204, 182], [160, 204]], 5), fill: 'page' },
      { d: 'M62 98L116 94M62 116L132 114M62 134L120 132M190 114L258 116M194 132L246 134', stroke: 'arms', width: 6, flat: true }, { d: 'M160 86V202', stroke: 'soft', width: 3, flat: true }] },
    { pin: [226, 56], swing: 16, parts: [{ d: cut([[212, 60], [240, 59], [241, 112], [226, 100], [213, 113]], 2), fill: 'heat' }] },
    { pin: [160, 82], swing: 10, parts: [{ d: leaf(160, 82, 66, 34, -104), fill: 'middle' }, { d: leaf(160, 82, 56, 30, -52), fill: 'back' }, { d: leaf(158, 82, 54, 28, -152), fill: 'hips' }] },
  ],
  spots: [{ pieces: [3], box: [102, 8, 104, 80] }, { pieces: [2], box: [206, 54, 40, 64] }],
};

export type ArtName = 'week' | 'bag' | 'rest' | 'door' | 'note' | 'map' | 'folder' | 'plain';
export const arts: Record<ArtName, Art> = { week, bag, rest, door, note, map, folder, plain };
