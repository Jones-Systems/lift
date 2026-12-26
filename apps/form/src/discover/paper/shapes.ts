import type { Family } from '../contract';

// Shapes are cut in a 200 x 200 square around its middle: large, quiet outlines with a slight unevenness
// from the scissors. Nothing here should look like a sticker.
type Point = readonly [number, number];

function ring(points: Point[]) {
  const n = points.length;
  const at = (i: number) => points[(i + n) % n];
  const f = (v: number) => v.toFixed(1);
  let path = `M${f(at(0)[0])} ${f(at(0)[1])}`;
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    path += `C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (d[0] - b[0]) / 6)} ${f(c[1] - (d[1] - b[1]) / 6)} ${f(c[0])} ${f(c[1])}`;
  }
  return path + 'Z';
}
function polar(steps: number, radius: (angle: number, i: number) => number, squash = 1) {
  return ring(Array.from({ length: steps }, (_, i) => {
    const angle = i / steps * Math.PI * 2 - Math.PI / 2;
    const r = radius(angle, i) * (1 + 0.022 * Math.sin(i * 2.4) + 0.014 * Math.cos(i * 5.1));
    return [100 + r * Math.cos(angle), 100 + r * Math.sin(angle) * squash] as const;
  }));
}

export const cutouts = {
  /** Legs: a tall arch, with room to stand in it. */
  arch: ring([[20, 188], [16, 124], [26, 66], [58, 24], [102, 9], [148, 25], [176, 68], [185, 126], [180, 189], [140, 194], [98, 191], [56, 195]]),
  /** Hips: a smooth pebble, heavier on one side. */
  pebble: polar(12, a => 86 + 9 * Math.cos(2 * a + 0.7) + 5 * Math.sin(3 * a), 0.96),
  /** Chest: a broad shield. */
  shield: ring([[12, 34], [44, 14], [100, 20], [158, 11], [188, 32], [192, 84], [176, 136], [138, 176], [100, 192], [60, 176], [24, 138], [9, 86]]),
  /** Back: a wide blade, from hip to shoulder. */
  blade: ring([[8, 176], [14, 112], [44, 58], [92, 24], [146, 11], [190, 16], [192, 78], [168, 132], [122, 170], [66, 188], [28, 190]]),
  /** Arms: two rounds with a waist between them. */
  bean: ring([[62, 12], [116, 8], [160, 34], [172, 76], [158, 106], [174, 142], [154, 180], [104, 194], [52, 180], [28, 140], [42, 104], [28, 66], [36, 30]]),
  /** Core: a low dome, close to the floor. */
  dome: ring([[7, 156], [14, 102], [44, 56], [92, 30], [142, 38], [180, 78], [194, 130], [190, 168], [146, 178], [98, 174], [48, 180], [14, 174]]),
  leaf: ring([[100, 8], [134, 40], [156, 84], [152, 132], [124, 170], [100, 192], [74, 168], [50, 130], [46, 82], [68, 38]]),
  drop: ring([[100, 10], [128, 52], [160, 96], [164, 142], [134, 180], [100, 190], [64, 180], [36, 142], [42, 94], [74, 50]]),
  dot: polar(14, () => 90),
  strip: ring([[6, 96], [14, 70], [60, 74], [110, 66], [160, 74], [192, 68], [196, 100], [188, 130], [140, 124], [92, 132], [44, 126], [10, 132]]),
  /** A chart bar: straight-ish sides, a snipped top. */
  tower: ring([[14, 14], [60, 6], [110, 10], [160, 3], [188, 12], [192, 60], [189, 120], [193, 185], [150, 198], [90, 196], [40, 198], [8, 188], [11, 120], [7, 60]]),
  page: ring([[10, 22], [60, 10], [130, 14], [186, 26], [194, 60], [190, 130], [194, 180], [140, 172], [70, 170], [12, 180], [6, 130], [9, 60]]),
  /** A long rounded piece, for switches. */
  pill: ring([[4, 100], [10, 40], [30, 10], [70, 5], [130, 8], [172, 12], [190, 42], [196, 98], [189, 160], [168, 190], [128, 194], [72, 191], [30, 189], [9, 158]]),
  tab: polar(22, a => 88 - 7 * Math.cos(4 * a), 0.94),
} as const;
export type Shape = keyof typeof cutouts;

export const familyShape: Record<Family, Shape> = {
  legs: 'arch', hips: 'pebble', chest: 'shield', back: 'blade', arms: 'bean', middle: 'dome',
};
export const familyName: Record<Family, string> = {
  legs: 'Legs', hips: 'Hips', chest: 'Chest', back: 'Back', arms: 'Shoulders & arms', middle: 'Core',
};
export const families: Family[] = ['legs', 'hips', 'chest', 'back', 'arms', 'middle'];
