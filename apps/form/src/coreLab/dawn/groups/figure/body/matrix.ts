// Column-major 4x4 helpers for the renderer.
export type M4 = Float32Array;
export type V3 = readonly [number, number, number];

const cross = (a: readonly number[], b: readonly number[]): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a: readonly number[]): V3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

export const times = (a: M4, b: M4): M4 => {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c += 1) for (let r = 0; r < 4; r += 1) { let s = 0; for (let k = 0; k < 4; k += 1) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; }
  return o;
};
export const perspective = (fov: number, aspect: number, n: number, f: number): M4 => {
  const t = 1 / Math.tan(fov / 2);
  return new Float32Array([t / aspect, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]);
};
export const ortho = (w: number, h: number, n: number, f: number): M4 =>
  new Float32Array([1 / w, 0, 0, 0, 0, 1 / h, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]);
export const lookAt = (e: V3, c: V3): M4 => {
  const z = unit([e[0] - c[0], e[1] - c[1], e[2] - c[2]]), x = unit(cross([0, 1, 0], z)), y = cross(z, x), at = (a: V3) => -(a[0] * e[0] + a[1] * e[1] + a[2] * e[2]);
  return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, at(x), at(y), at(z), 1]);
};
/** A unit shape stretched along `dir` (its x axis), scaled [length, ry, rz] and moved to `at`. */
export const placeAlong = (at: V3, dir: V3, s: V3): M4 => {
  const x = unit(dir), z = unit(cross(x, Math.abs(x[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0])), y = cross(z, x);
  return new Float32Array([x[0] * s[0], x[1] * s[0], x[2] * s[0], 0, y[0] * s[1], y[1] * s[1], y[2] * s[1], 0, z[0] * s[2], z[1] * s[2], z[2] * s[2], 0, at[0], at[1], at[2], 1]);
};
