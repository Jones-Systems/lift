// Small vector and quaternion kit. Plain arrays, no dependencies, so the core runs in Hermes, a worklet,
// Node and a browser unchanged. Vectors are [x, y, z]; quaternions are [x, y, z, w].
export type Vec = [number, number, number];
export type Quat = [number, number, number, number];

export const RAD = Math.PI / 180;
export const add = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a: Vec, k: number): Vec => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: Vec, b: Vec): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a: Vec): number => Math.hypot(a[0], a[1], a[2]);
export const unit = (a: Vec): Vec => scale(a, 1 / (len(a) || 1));
export const mix = (a: Vec, b: Vec, t: number): Vec => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
/** The part of `a` at right angles to unit vector `n`, normalized. */
export const reject = (a: Vec, n: Vec): Vec => unit(sub(a, scale(n, dot(a, n))));
/** Unsigned angle between two directions, in degrees. */
export const angle = (a: Vec, b: Vec): number => Math.acos(clamp(dot(unit(a), unit(b)), -1, 1)) / RAD;

export const IDENTITY: Quat = [0, 0, 0, 1];
export const mul = (a: Quat, b: Quat): Quat => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];
export const inv = (q: Quat): Quat => [-q[0], -q[1], -q[2], q[3]];
/** Rotation of `degrees` about unit `axis` (right-handed). */
export const turn = (axis: Vec, degrees: number): Quat => {
  const s = Math.sin(degrees * RAD / 2);
  return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(degrees * RAD / 2)];
};
export const rotate = (q: Quat, v: Vec): Vec => {
  // Twice the cross product, without allocating the intermediate vectors on every solver step.
  const x = 2 * (q[1] * v[2] - q[2] * v[1]), y = 2 * (q[2] * v[0] - q[0] * v[2]), z = 2 * (q[0] * v[1] - q[1] * v[0]);
  return [v[0] + x * q[3] + (q[1] * z - q[2] * y), v[1] + y * q[3] + (q[2] * x - q[0] * z), v[2] + z * q[3] + (q[0] * y - q[1] * x)];
};
export const slerp = (a: Quat, b: Quat, t: number): Quat => {
  let c = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  const s = c < 0 ? -1 : 1;
  c = Math.min(1, c * s);
  const th = Math.acos(c);
  const [ka, kb] = th < 1e-5 ? [1 - t, t * s] : [Math.sin((1 - t) * th) / Math.sin(th), (Math.sin(t * th) / Math.sin(th)) * s];
  const q: Quat = [a[0] * ka + b[0] * kb, a[1] * ka + b[1] * kb, a[2] * ka + b[2] * kb, a[3] * ka + b[3] * kb];
  const n = Math.hypot(...q);
  return [q[0] / n, q[1] / n, q[2] / n, q[3] / n];
};
/** Quaternion of the right-handed frame with unit y and x made square to it (z = x cross y). */
export const frame = (yAxis: Vec, xHint: Vec): Quat => {
  const y = unit(yAxis);
  const x = reject(xHint, y);
  const z = cross(x, y);
  const t = x[0] + y[1] + z[2];
  let q: Quat;
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4]; }
  else if (x[0] > y[1] && x[0] > z[2]) { const s = Math.sqrt(1 + x[0] - y[1] - z[2]) * 2; q = [s / 4, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s]; }
  else if (y[1] > z[2]) { const s = Math.sqrt(1 + y[1] - x[0] - z[2]) * 2; q = [(y[0] + x[1]) / s, s / 4, (z[1] + y[2]) / s, (z[0] - x[2]) / s]; }
  else { const s = Math.sqrt(1 + z[2] - x[0] - y[1]) * 2; q = [(z[0] + x[2]) / s, (z[1] + y[2]) / s, s / 4, (x[1] - y[0]) / s]; }
  return q;
};
/** Signed rotation of `q` about unit `axis`, in degrees (-180..180]. */
export const twist = (q: Quat, axis: Vec): number => {
  const a = 2 * Math.atan2(q[0] * axis[0] + q[1] * axis[1] + q[2] * axis[2], q[3]) / RAD;
  return a > 180 ? a - 360 : a <= -180 ? a + 360 : a;
};
