// The paper landscape's shapes, drawn once when the module loads. Every layer is measured in points: x runs along the
// walk, y is negative above the ground line (the top edge of the answer sheet). Ridges are sums of slow waves, so the
// land stays varied over the whole walk without any repeated tile.

export type Wave = readonly [height: number, length: number, shift: number];
export type Ridge = Readonly<{ base: number; waves: readonly Wave[] }>;

/** Farthest point any layer can reveal: a wide window plus the longest layer travel. */
export const WORLD = 1500;
const STEP = 26;

const round = (value: number) => Math.round(value * 10) / 10;

/** Height of a ridge at x (negative is up). */
export function heightAt(ridge: Ridge, x: number): number {
  return -(ridge.base + ridge.waves.reduce((sum, [height, length, shift]) => sum + height * Math.sin((x / length) * 2 * Math.PI + shift), 0));
}

/** The ridge as one smooth line. */
export function ridgeLine(ridge: Ridge): string {
  let path = `M-20 ${round(heightAt(ridge, -20))}`;
  for (let x = -20; x < WORLD; x += STEP) {
    const mid = x + STEP / 2;
    path += ` Q${x} ${round(heightAt(ridge, x))} ${mid} ${round((heightAt(ridge, x) + heightAt(ridge, x + STEP)) / 2)}`;
  }
  return path;
}

/** The ridge closed down to `depth` points below the ground line. */
export function ridgeFill(ridge: Ridge, depth: number): string {
  return `${ridgeLine(ridge)} L${WORLD} ${depth} L-20 ${depth} Z`;
}

/** A fir as three cut tiers standing on (x, y). */
export function fir(x: number, y: number, h: number): string {
  const w = h * 0.24;
  const p = (dx: number, up: number) => `${round(x + dx)} ${round(y - h * up)}`;
  return `M${p(0, 1)} L${p(w * 0.62, 0.62)} L${p(w * 0.34, 0.62)} L${p(w * 0.84, 0.34)} L${p(w * 0.46, 0.34)} L${p(w, 0.06)} L${p(w * 0.14, 0.06)} L${p(w * 0.14, -0.06)}`
    + ` L${p(-w * 0.14, -0.06)} L${p(-w * 0.14, 0.06)} L${p(-w, 0.06)} L${p(-w * 0.46, 0.34)} L${p(-w * 0.84, 0.34)} L${p(-w * 0.34, 0.62)} L${p(-w * 0.62, 0.62)} Z`;
}

/** A tuft of three blades. */
export function tuft(x: number, y: number, h: number): string {
  const blade = (lean: number, tall: number) => `M${round(x + lean * 0.3)} ${round(y + 2)} Q${round(x + lean * 0.4)} ${round(y - h * tall * 0.6)} ${round(x + lean)} ${round(y - h * tall)}`;
  return `${blade(-h * 0.42, 0.78)} ${blade(h * 0.06, 1)} ${blade(h * 0.5, 0.7)}`;
}

/** Peaks as sharp folded paper: each has a lit face and a shaded one. */
export type Peak = Readonly<{ x: number; top: number; half: number }>;
export const PEAKS: readonly Peak[] = Array.from({ length: 16 }, (_, i) => ({
  x: -40 + i * 92 + 22 * Math.sin(i * 2.3),
  top: 92 + 22 * Math.sin(i * 1.7 + 0.8) + 9 * Math.sin(i * 3.1),
  half: 78 + 16 * Math.sin(i * 1.1 + 2),
}));
export const peakLit = PEAKS.map(({ x, top, half }) => `M${round(x)} ${round(-top)} L${round(x + half)} -34 L${round(x - half)} -34 Z`).join(' ');
export const peakShade = PEAKS.map(({ x, top, half }) =>
  `M${round(x)} ${round(-top)} L${round(x + half)} -34 L${round(x + half * 0.16)} -34 L${round(x + half * 0.22)} ${round(-top * 0.66)} L${round(x - half * 0.06)} ${round(-top * 0.78)} Z`).join(' ');

/** Evenly spread places with an organic wobble, thinned by `keep`. */
function scatter(count: number, gap: number, seed: number, keep: (i: number) => boolean): number[] {
  return Array.from({ length: count }, (_, i) => i).filter(keep).map((i) => i * gap + gap * 0.38 * Math.sin(i * 12.9898 + seed));
}

export const midRidge: Ridge = { base: 62, waves: [[9, 420, 0.4], [4, 170, 1.9]] };
export const nearRidge: Ridge = { base: 48, waves: [[11, 520, 2.4], [5, 210, 0.6]] };
export const frontRidge: Ridge = { base: 34, waves: [[9, 460, 0.9], [3.5, 190, 2.2]] };

export const midFirs = scatter(74, 20, 1, (i) => Math.sin(i * 0.52) > 0.05).map((x, i) => fir(x, heightAt(midRidge, x) + 2, 13 + 5 * Math.abs(Math.sin(i * 2.1)))).join(' ');
export const nearFirs = scatter(46, 33, 4, (i) => Math.sin(i * 0.47 + 1.1) > 0.22).map((x, i) => fir(x, heightAt(nearRidge, x) + 3, 25 + 11 * Math.abs(Math.sin(i * 1.7)))).join(' ');

export type Spot = Readonly<{ x: number; y: number; size: number }>;
/** Round trees stand apart from the firs. */
export const nearTrees: readonly Spot[] = scatter(9, 168, 2, () => true).map((x, i) => ({ x: x + 96, y: heightAt(nearRidge, x + 96), size: 11 + 3 * Math.sin(i * 2.6) }));
export const frontTufts = scatter(70, 22, 7, (i) => i % 4 !== 2).map((x, i) => tuft(x, heightAt(frontRidge, x) + 3, 8 + 4 * Math.abs(Math.sin(i * 1.9)))).join(' ');
export const flowers: readonly Spot[] = scatter(36, 42, 9, (i) => i % 3 !== 1).map((x, i) => ({ x, y: heightAt(frontRidge, x) + 13 + 7 * Math.sin(i * 2.2), size: 2.6 + 0.8 * Math.sin(i * 3.7) }));

/** A footpath over the near hills: it starts at the cottage and ends at the flag. */
export const cottage: Spot = { x: 58, y: heightAt(nearRidge, 58), size: 1 };
export const flag: Spot = { x: 566, y: heightAt(nearRidge, 566), size: 1 };
