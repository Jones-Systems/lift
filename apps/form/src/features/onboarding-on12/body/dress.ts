// Where the clothes, the hair and the eyes lie on the bare body standing still. The generator (make/) cuts the cloth along these
// lines and the shader paints with the same ones, so colour and shape always agree.
import type { Age } from './tokens';

/** The left eyeball. */
export const EYE = [0.0329, 1.5780, 0.1218];

/** The upper trapezius between neck and shoulder swells when the shoulder rises: where, how wide, by what share of the rise, and from what rise on. In metres. */
export const SWELL = { at: [0.138, 1.405, 0.0], size: [0.052, 0.06, 0.065], share: 0.26, from: 0.015 };
/** Which way and how far it swells now. `row` holds a turn and a place for every bone. */
export function swell(row: ArrayLike<number>, bind: readonly number[][], names: readonly string[], side: string): number[] {
  const t = names.indexOf('thorax') * 7, c = names.indexOf('clav' + side), s = names.indexOf('scap' + side), [x, y, z, w] = [row[t], row[t + 1], row[t + 2], row[t + 3]];
  const up = [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)], rise = up.reduce((n, u, k) => n + u * (row[s * 7 + 4 + k] - row[c * 7 + 4 + k]), 0) - (bind[s][1] - bind[c][1]);
  return up.map((u) => u * SWELL.share * Math.max(0, rise - SWELL.from));
}
export const step01 = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Clothes are placed on the bare body standing still. The shader paints with the same lines (see `dressGLSL`), so colour and cloth agree. */
export const SHIRT_HEM = 0.85, SLEEVE = 0.66, CUFF = 0.1, SHOULDER = [0.176, 1.338, -0.005], ELBOW = [0.292, 1.094, -0.003];
export const ARM = Math.hypot(ELBOW[0] - SHOULDER[0], ELBOW[1] - SHOULDER[1], ELBOW[2] - SHOULDER[2]), ALONG = [0, 1, 2].map((k) => (ELBOW[k] - SHOULDER[k]) / ARM);
/** How far down the upper arm a point lies: 0 at the shoulder, 1 at the elbow. */
const downArm = (x: number, y: number, z: number) => ((Math.abs(x) - SHOULDER[0]) * ALONG[0] + (y - SHOULDER[1]) * ALONG[1] + (z - SHOULDER[2]) * ALONG[2]) / ARM;
/** Metres outside the crew-neck T-shirt; below 0 inside it. */
export function shirtAt(x: number, y: number, z: number, arm: number): number {
  const neck = y - (1.386 - 0.55 * (z - 0.05) + 2.5 * x * x + 1700 * x ** 4);
  return Math.max(neck, SHIRT_HEM - y, arm > 0.5 ? (downArm(x, y, z) - SLEEVE) * ARM : -1);
}
/** The same for the trousers, which go on under the shirt. */
export const trousersAt = (y: number, arm: number): number => Math.max(y - 0.94, CUFF - y, arm > 0.5 ? 1 : -1);
/** The height of the hairline round the head, for each person: across the forehead, down the temple, over the ear and down to the nape. */
export const HAIR = { younger: { brow: 1.65, arch: -3.2, burn: 1.556, ear: 1.565, nape: 1.493, thick: 0.004 }, older: { brow: 1.634, arch: 2.2, burn: 1.566, ear: 1.58, nape: 1.504, thick: 0.013 } } as const;
export function hairAt(age: Age, x: number, y: number, z: number): number {
  const h = HAIR[age], side = h.nape + (h.ear - h.nape) * step01(-0.022, 0.016, z) + (h.burn - h.ear) * step01(0.05, 0.056, z);
  return side + (h.brow + h.arch * x * x - h.burn) * step01(0.062, 0.088, z) - y + 0.05 * step01(0.0785, 0.0805, Math.abs(x)) * step01(1.612, 1.6, y);
}
export const hairGLSL = (age: Age): string => { const h = HAIR[age], n = (x: number) => x.toFixed(4); return `
float hairAt(vec3 p){ float side=${n(h.nape)}+${n(h.ear - h.nape)}*smoothstep(-.022,.016,p.z)+${n(h.burn - h.ear)}*smoothstep(.05,.056,p.z); return side+(${n(h.brow - h.burn)}+${n(h.arch)}*p.x*p.x)*smoothstep(.062,.088,p.z)-p.y+.05*smoothstep(.0785,.0805,abs(p.x))*smoothstep(1.612,1.6,p.y); }`; };
export const dressGLSL = `
float neckAt(vec3 p){ float x=p.x*p.x; return p.y-(1.386-.55*(p.z-.05)+2.5*x+1700.*x*x); }
float shirtAt(vec3 p, float arm){ float neck=neckAt(p), t=dot(vec3(abs(p.x),p.yz)-vec3(${SHOULDER.map((v) => v.toFixed(4))}),vec3(${ALONG.map((v) => v.toFixed(5))})); return max(max(neck,${SHIRT_HEM.toFixed(3)}-p.y),arm>.5?t-${(SLEEVE * ARM).toFixed(5)}:-1.); }
float trousersAt(vec3 p, float arm){ return max(max(p.y-.94,${CUFF.toFixed(3)}-p.y),arm>.5?1.:-1.); }
float shoeAt(vec3 p){ return p.y-${CUFF.toFixed(3)}; }`;
