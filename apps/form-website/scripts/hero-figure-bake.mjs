// Bakes the 3D person of the Form app into one small text file for the website: public/hf-figure-data.txt.
//
//   node scripts/hero-figure-bake.mjs <app folder> <tools folder> [output file]
//
// <app folder>   apps/form of the branch that holds src/features/shared/figure3d and assets/figure (figure.bin, figure.json, anatomy.json).
// <tools folder> a folder whose node_modules holds esbuild and meshoptimizer. Neither is needed by the website itself.
//
// Provenance: body from Human Base Meshes, Blender Studio, CC0 1.0. Muscle borders from BodyParts3D, (c) The Database Center for
// Life Science, licensed under CC Attribution 4.0 International. Movements and muscle timing come from the app's own exercise files and
// solver; nothing about a movement is changed here. New here: plain clothes, shoes and hair made from the body's surface, softer
// muscles, a closed mouth, fewer triangles, and poses stored at about 14 a second.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import zlib from 'node:zlib'; import { createRequire } from 'node:module'; import { fileURLToPath, pathToFileURL } from 'node:url';

const [app, tools, out = fileURLToPath(new URL('../public/hf-figure-data.txt', import.meta.url))] = process.argv.slice(2);
if (!app || !tools) { console.error('Usage: node hero-figure-bake.mjs <app folder> <tools folder> [output file]'); process.exit(1); }
const need = createRequire(path.resolve(tools, 'package.json')), { build } = need('esbuild'), { MeshoptSimplifier } = await import(pathToFileURL(path.resolve(tools, 'node_modules/meshoptimizer/index.js')));
const POSES = 14, LEVELS = 48, DEFINITION = 0.35, MASS = -0.42;
const MOVES = ['back-squat', 'bent-over-row', 'bench-press', 'push-up', 'romanian-deadlift', 'reverse-lunge', 'overhead-press', 'lateral-raise', 'biceps-curl', 'calf-raise'];

const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'figure-')), 'engine.mjs');
await build({ stdin: { contents: ['variants/d/body/asset', 'features/shared/figure3d/body', 'features/shared/figure3d/exercise', 'features/shared/figure3d/track', 'variants/d/body/timing', 'features/shared/figure3d/exercises'].map((f) => `export * from './src/${f}';`).join('\n'), resolveDir: path.resolve(app), loader: 'ts' }, bundle: true, format: 'esm', outfile: tmp, logLevel: 'error' });
const E = await import(pathToFileURL(tmp)), json = (f) => JSON.parse(fs.readFileSync(path.join(app, 'assets/figure', f))), bin = fs.readFileSync(path.join(app, 'assets/figure/figure.bin'));
const head = json('figure.json'), fig = E.readFigure(head, bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length)), body = E.createBody(json('anatomy.json'));
const names = head.bones, B = names.length, groups = [...new Set(fig.labels.map((l) => l.group))], G = groups.length;

// ---- small tools
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), step = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, k) => a + (b - a) * k;
const curve = (pts, x) => { if (x <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i += 1) if (x <= pts[i][0]) return mix(pts[i - 1][1], pts[i][1], step(pts[i - 1][0], pts[i][0], x)); return pts.at(-1)[1]; };
const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, y, z) => { const i = [x, y, z].map(Math.floor), f = [x - i[0], y - i[1], z - i[2]].map((t) => t * t * (3 - 2 * t)); let n = 0; for (let k = 0; k < 8; k += 1) { const o = [k & 1, (k >> 1) & 1, k >> 2]; n += hash(i[0] + o[0], i[1] + o[1], i[2] + o[2]) * o.reduce((w, b, a) => w * (b ? f[a] : 1 - f[a]), 1); } return n * 2 - 1; };
/** A mesh holds one wide row per corner: place, normal, contact shade, share of each muscle group, share of each bone, material. */
const AO = 6, GR = 7, BO = GR + G, MAT = BO + B, W = MAT + 1, count = (m) => m.v.length / W;
function normals(m) {
  const { v, f } = m, n = count(m); for (let i = 0; i < n; i += 1) v[i * W + 3] = v[i * W + 4] = v[i * W + 5] = 0;
  for (let i = 0; i < f.length; i += 3) { const [a, b, c] = [f[i] * W, f[i + 1] * W, f[i + 2] * W], u = [0, 1, 2].map((k) => v[b + k] - v[a + k]), w = [0, 1, 2].map((k) => v[c + k] - v[a + k]), x = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; for (const o of [a, b, c]) for (let k = 0; k < 3; k += 1) v[o + 3 + k] += x[k]; }
  for (let i = 0; i < n; i += 1) { const o = i * W + 3, l = Math.hypot(v[o], v[o + 1], v[o + 2]) || 1; for (let k = 0; k < 3; k += 1) v[o + k] /= l; } return m;
}
const rows = new WeakMap();
function around(m) { let a = rows.get(m.f); if (a) return a; const n = count(m), near = Array.from({ length: n }, () => new Set()); for (let i = 0; i < m.f.length; i += 3) for (let k = 0; k < 3; k += 1) { const [p, q] = [m.f[i + k], m.f[i + (k + 1) % 3]]; near[p].add(q); near[q].add(p); } a = near.map((s) => [...s]); rows.set(m.f, a); return a; }
/** Moves columns `from` to `to` of every corner towards the mean of the corners round it, by `share(i)`. */
function relax(m, from, to, passes, share) {
  const near = around(m), n = count(m), w = to - from, next = new Float32Array(n * w); const by = Float32Array.from({ length: n }, (_, i) => typeof share === 'number' ? share : share(i));
  for (let p = 0; p < passes; p += 1) { for (let i = 0; i < n; i += 1) { if (!by[i]) continue; const a = near[i]; for (let k = 0; k < w; k += 1) { let s = 0; for (const j of a) s += m.v[j * W + from + k]; next[i * w + k] = s / (a.length || 1); } } for (let i = 0; i < n; i += 1) if (by[i]) for (let k = 0; k < w; k += 1) m.v[i * W + from + k] += (next[i * w + k] - m.v[i * W + from + k]) * by[i]; }
  return m;
}
/** Keeps the part of a mesh where `keep(values, row offset)` is above 0, cutting triangles exactly on the line. */
function cut(m, keep) {
  const { v, f } = m, n = count(m), d = Float32Array.from({ length: n }, (_, i) => { const x = keep(v, i * W); return Math.abs(x) < 1e-5 ? 1e-5 : x; }), nv = [], nf = [], id = new Int32Array(n).fill(-1), mid = new Map(); let made = 0;
  const own = (i) => { if (id[i] < 0) { id[i] = made; made += 1; nv.push(v.subarray(i * W, i * W + W)); } return id[i]; };
  const on = (a, b) => { const key = a < b ? a * n + b : b * n + a; if (!mid.has(key)) { const t = d[a] / (d[a] - d[b]), r = new Float32Array(W); for (let k = 0; k < W; k += 1) r[k] = v[a * W + k] + (v[b * W + k] - v[a * W + k]) * t; mid.set(key, made); made += 1; nv.push(r); } return mid.get(key); };
  for (let i = 0; i < f.length; i += 3) { const poly = []; for (let k = 0; k < 3; k += 1) { const [a, b] = [f[i + k], f[i + (k + 1) % 3]]; if (d[a] > 0) poly.push(own(a)); if (d[a] > 0 !== d[b] > 0) poly.push(on(a, b)); } for (let k = 2; k < poly.length; k += 1) nf.push(poly[0], poly[k - 1], poly[k]); }
  const o = new Float32Array(made * W); nv.forEach((r, i) => o.set(r, i * W)); return { v: o, f: Uint32Array.from(nf) };
}
const paint = (m, mat) => { for (let i = 0; i < count(m); i += 1) m.v[i * W + MAT] = mat; return m; };

// ---- the body: softer muscles, ordinary size, some softness at the waist, a closed mouth
const isArm = names.map((n) => /^(hum|ulna|rad|elbH|hand|th[ABC]|[imrl]\d)/.test(n)), armOf = (v, o) => { let s = 0; for (let b = 0; b < B; b += 1) if (isArm[b]) s += v[o + BO + b]; return s; };
const GROWTH = { pecs: 13, deltFront: 12, deltSide: 13, deltRear: 11, biceps: 11, triceps: 11, forearm: 6, lats: 13, cuff: 8, trapUpper: 12, trapMid: 9, trapLower: 7, erectors: 7, serratus: 4, abs: 2, obliques: 1, neck: 6, gluteMax: 7, gluteMed: 5, quads: 14, hams: 11, adductors: 5, sartorius: 9, calves: 9, shin: 4 };
const skin = { v: new Float32Array(fig.count * W), f: fig.indices };
for (let i = 0; i < fig.count; i += 1) {
  const o = i * W; skin.v.set(fig.base.subarray(i * 3, i * 3 + 3), o); skin.v[o + AO] = fig.ao[i];
  skin.v[o + GR + groups.indexOf(fig.labels[fig.label[i]].group)] += 0.5; skin.v[o + GR + groups.indexOf(fig.labels[fig.other[i]].group)] += 0.5;
  let sum = 0; for (let k = 0; k < 4; k += 1) { skin.v[o + BO + fig.bones[i * 4 + k]] += fig.weights[i * 4 + k]; sum += fig.weights[i * 4 + k]; } for (let b = 0; b < B; b += 1) skin.v[o + BO + b] /= sum;
}
relax(skin, GR, GR + G, 26, 0.6); normals(skin);
{ const grow = { v: new Float32Array(fig.count * W), f: fig.indices }; for (let i = 0; i < fig.count; i += 1) grow.v[i * W] = (GROWTH[fig.labels[fig.label[i]].group] ?? 0) / 1000; relax(grow, 0, 1, 30, 1);
  for (let i = 0; i < fig.count; i += 1) { const o = i * W, v = skin.v, [x, y, z] = [v[o], v[o + 1], v[o + 2]], n = [v[o + 3], v[o + 4], v[o + 5]], trunk = 1 - armOf(v, o);
    const belly = Math.exp(-(((y - 1.0) / 0.085) ** 2)) * trunk * (0.017 * clamp(n[2]) + 0.011 * Math.abs(n[0])), by = fig.height[i] * DEFINITION + grow.v[o] * MASS + belly; for (let k = 0; k < 3; k += 1) v[o + k] += n[k] * by;
    // The scan's lips stand a few millimetres apart. Everything near the gap moves in until they touch.
    if (y > 1.48 && y < 1.53 && z > 0.09 && Math.abs(x) < 0.03) { const gap = 0.0027 * Math.sqrt(Math.max(0, 1 - (x / 0.0235) ** 2)), R = 0.013, d = y - 1.5062, a = Math.abs(d); if (gap > 0 && a < R) v[o + 1] = 1.5062 + Math.sign(d) * (a < gap ? 0 : (a - gap) * R / (R - gap)); }
    if (z > 0.08) v[o + 1] += 0.0021 * Math.exp(-(((Math.abs(x) - 0.024) / 0.009) ** 2) - ((y - 1.506) / 0.012) ** 2);
  } }
normals(skin);

// ---- hair: the scalp itself, raised, with a hairline that goes round the ears
const LINE = [[0, 1.644], [0.3, 1.647], [0.55, 1.65], [0.8, 1.634], [0.98, 1.604], [1.1, 1.578], [1.2, 1.568], [1.27, 1.578], [1.36, 1.601], [1.75, 1.6], [1.95, 1.56], [2.3, 1.512], [2.7, 1.497], [3.15, 1.494]];
const hairAt = (x, y, z) => y - curve(LINE, Math.abs(Math.atan2(x, z - 0.03)));

// ---- clothes: a copy of the body's surface, smoothed until the muscles no longer show, then stood off the skin
const J = Object.fromEntries(names.map((n, i) => [n, head.bind[i].slice(0, 3)])), armDir = (() => { const d = [0, 1, 2].map((k) => J.ulnaL[k] - J.humL[k]), l = Math.hypot(...d); return d.map((x) => x / l); })();
const along = (v, o) => (Math.abs(v[o]) - J.humL[0]) * armDir[0] + (v[o + 1] - J.humL[1]) * armDir[1] + (v[o + 2] - J.humL[2]) * armDir[2];
const CUT = { neck: (v, o) => { const x = v[o]; return mix(1.426 - 1.6 * x * x, 1.367 + 5.8 * x * x, step(-0.035, 0.05, v[o + 2])) + 45 * Math.max(0, Math.abs(x) - 0.07) ** 2 - v[o + 1]; }, hem: 0.838, sleeve: 0.172, waist: 0.9, knee: 0.48, sock: 0.142, shoe: 0.09 };
function garment(keep, passes, off) {
  const m = cut(skin, keep), n = count(m), was = m.v.slice(), edge = new Uint8Array(n), seen = new Map();
  for (let i = 0; i < m.f.length; i += 3) for (let k = 0; k < 3; k += 1) { const [a, b] = [m.f[i + k], m.f[i + (k + 1) % 3]], key = Math.min(a, b) * n + Math.max(a, b); seen.set(key, (seen.get(key) ?? 0) + 1); } for (const [key, c] of seen) if (c === 1) edge[Math.floor(key / n)] = edge[key % n] = 1;
  for (let p = 0; p < passes; p += 1) { relax(m, 0, 3, 1, (i) => edge[i] ? 0 : 0.6); relax(m, 0, 3, 1, (i) => edge[i] ? 0 : -0.615); } normals(m); relax(m, 3, 6, 10, 0.6);
  for (let i = 0; i < n; i += 1) { const o = i * W, N = [m.v[o + 3], m.v[o + 4], m.v[o + 5]], l = Math.hypot(...N) || 1; let inside = 0; for (let k = 0; k < 3; k += 1) inside += (was[o + k] - m.v[o + k]) * N[k] / l; const by = Math.max(0, inside) + off(m.v, o); for (let k = 0; k < 3; k += 1) m.v[o + k] += N[k] / l * by; }
  relax(m, 0, 3, 6, (i) => edge[i] ? 0 : 0.5); relax(m, BO, BO + B, 5, 0.5); return m;
}
const spread = 0.03;
let shirt = garment((v, o) => armOf(v, o) > 0.5 ? CUT.sleeve + spread - along(v, o) : Math.min(v[o + 1] - CUT.hem + spread, CUT.neck(v, o) + spread), 60, (v, o) => { const a = armOf(v, o); return mix(0.007 + 0.006 * step(1.2, 0.95, v[o + 1]), 0.008 + 0.008 * step(0.06, 0.17, along(v, o)), step(0.4, 0.9, a)) * (0.45 + 0.55 * step(-0.02, 0.05, CUT.neck(v, o))); });
{ // Below the chest the cloth falls straight instead of following the waist.
  const bins = 72, R = new Float32Array(bins), c = new Float32Array(bins), slot = (a) => ((Math.round(a / (2 * Math.PI) * bins) % bins) + bins) % bins, v = shirt.v, n = count(shirt);
  for (let i = 0; i < n; i += 1) { const o = i * W; if (armOf(v, o) < 0.3 && v[o + 1] > 1.13 && v[o + 1] < 1.2) { const s = slot(Math.atan2(v[o], v[o + 2] - 0.01)); R[s] += Math.hypot(v[o], v[o + 2] - 0.01); c[s] += 1; } }
  for (let s = 0; s < bins; s += 1) R[s] = c[s] ? R[s] / c[s] : 0; const smooth = R.map((_, s) => { let t = 0; for (let k = -4; k <= 4; k += 1) t += R[(s + k + bins) % bins]; return t / 9; });
  for (let i = 0; i < n; i += 1) { const o = i * W; if (armOf(v, o) > 0.4) continue; const x = v[o], z = v[o + 2] - 0.01, r = Math.hypot(x, z), a = Math.atan2(x, z) / (2 * Math.PI) * bins, s = Math.floor(a), f = a - s, want = mix(smooth[(s + bins) % bins], smooth[(s + 1 + bins) % bins], f), k = 0.8 * step(1.2, 1.03, v[o + 1]);
    const fold = 0.0035 * step(1.2, 0.9, v[o + 1]) * noise(a * 0.42 + v[o + 1] * 2.2, v[o + 1] * 4.5, 3) + 0.0018 * noise(x * 26, v[o + 1] * 12, z * 26), to = Math.max(r, mix(r, want * 0.985, k)) + fold; v[o] *= to / r; v[o + 2] = 0.01 + z * to / r; }
}
shirt = paint(normals(cut(shirt, (v, o) => armOf(v, o) > 0.5 ? CUT.sleeve - along(v, o) : Math.min(v[o + 1] - CUT.hem, CUT.neck(v, o)))), 2);
let shorts = garment((v, o) => armOf(v, o) > 0.5 ? -1 : Math.min(CUT.waist + spread - v[o + 1], v[o + 1] - CUT.knee + 0.03), 45, (v, o) => 0.008 + 0.017 * step(0.86, 0.56, v[o + 1]) + 0.0025 * noise(v[o] * 30, v[o + 1] * 11, v[o + 2] * 30));
{ // The legs of the shorts swing from the hip, so they do not fold in behind a bent knee.
  const v = shorts.v, id = Object.fromEntries(names.map((n, i) => [n, BO + i])); for (let i = 0; i < count(shorts); i += 1) for (const S of 'LR') for (const b of ['tib', 'pat', 'kneeH']) { v[i * W + id['fem' + S]] += v[i * W + id[b + S]]; v[i * W + id[b + S]] = 0; } }
shorts = paint(normals(cut(shorts, (v, o) => Math.min(CUT.waist - v[o + 1], v[o + 1] - CUT.knee))), 3);
const sock = paint(normals(garment((v, o) => armOf(v, o) > 0.5 ? -1 : Math.min(CUT.sock - v[o + 1], v[o + 1] - CUT.shoe + 0.028), 6, () => 0.0022)), 4);

// ---- shoes: a plain trainer drawn round the measured foot. Along the foot from the heel, and across it, in metres.
const HEEL = body.leg.L.heel, YAW = body.leg.L.yaw * Math.PI / 180, FOOT = [Math.sin(YAW), Math.cos(YAW)];
function trainer(S) {
  const edge = [[0.247, -0.026], [0.237, -0.046], [0.205, -0.054], [0.15, -0.054], [0.1, -0.046], [0.055, -0.046], [0.012, -0.038], [-0.018, -0.024], [-0.029, -0.004], [-0.018, 0.017], [0.02, 0.034], [0.06, 0.037], [0.1, 0.045], [0.145, 0.053], [0.182, 0.05], [0.214, 0.034], [0.238, 0.005]], n = 72, ring = [];
  const round = (u) => { const f = u * edge.length, i = Math.floor(f), t = f - i, p = [-1, 0, 1, 2].map((k) => edge[(i + k + edge.length) % edge.length]); return [0, 1].map((k) => 0.5 * (2 * p[1][k] + (p[2][k] - p[0][k]) * t + (2 * p[0][k] - 5 * p[1][k] + 4 * p[2][k] - p[3][k]) * t * t + (3 * p[1][k] - p[0][k] - 3 * p[2][k] + p[3][k]) * t ** 3)); };
  const O = Array.from({ length: n }, (_, i) => round(i / n)), out = O.map((_, i) => { const [a, b] = [O[(i + n - 1) % n], O[(i + 1) % n]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
  const C = O.map((_, i) => { const a = i / n * 2 * Math.PI, far = Math.cos(a); return [0.036 + 0.06 * far, -0.013 - 0.0375 * Math.sin(a), 0.083 + 0.006 * step(0.3, 1, far) + 0.013 * step(-0.6, -1, far)]; }), spring = (s) => 0.007 * step(0.185, 0.247, s);
  const flat = (y, grow, mat) => ring.push(O.map(([s, t], i) => [s + out[i][0] * grow, y + spring(s), t + out[i][1] * grow, mat]));
  flat(0, -0.006, 6); flat(0.0012, -0.0015, 6); flat(0.005, 0.0008, 6); flat(0.013, 0.0012, 6); flat(0.021, 0.0026, 6); flat(0.0238, 0.0016, 6); flat(0.0242, -0.0012, 6); flat(0.0242, -0.0012, 5);
  const toe = [[0, 0.0242], [0.02, 0.031], [0.06, 0.039], [0.14, 0.046], [0.28, 0.051], [0.5, 0.0565], [0.7, 0.066], [0.88, 0.08], [1, 0.089]];
  for (let k = 1; k <= 22; k += 1) { const v = (k / 22) ** 1.25; ring.push(O.map(([s, t], i) => { const c = C[i], far = Math.hypot(c[0] - s, c[1] - t), w = step(0.025, 0.12, far), x = mix(v ** 1.7 - 0.05 * Math.sin(v * Math.PI), v, w), tall = mix(0.0242 + (c[2] - 0.0242) * v, curve(toe, v) + (c[2] - 0.089) * v, w); return [mix(s, c[0], x) + out[i][0] * -0.0012 * (1 - v), tall + spring(s) * (1 - v), mix(t, c[1], x) + out[i][1] * -0.0012 * (1 - v), 5]; })); }
  const hand = S === 'L' ? 1 : -1, v = new Float32Array((ring.length * n + 1) * W), f = [], foot = BO + names.indexOf('foot' + S), toes = BO + names.indexOf('toe' + S);
  const point = (o, [s, y, t, mat]) => { v[o] = hand * (HEEL[0] + s * FOOT[0] + t * FOOT[1]); v[o + 1] = y; v[o + 2] = HEEL[2] + s * FOOT[1] - t * FOOT[0]; v[o + AO] = 1; v[o + GR + groups.indexOf('')] = 1; const w = step(0.13, 0.172, s); v[o + foot] = 1 - w; v[o + toes] = w; v[o + MAT] = mat; };
  ring.forEach((r, j) => r.forEach((p, i) => point((j * n + i) * W, p))); point(ring.length * n * W, [0.11, 0, 0, 6]);
  const tri = (a, b, c) => f.push(...(hand > 0 ? [a, b, c] : [a, c, b])); for (let i = 0; i < n; i += 1) { const m = (i + 1) % n; tri(ring.length * n, i, m); for (let j = 0; j + 1 < ring.length; j += 1) { if (j === 6) continue; const [a, b, c, d] = [j * n + i, j * n + m, (j + 1) * n + i, (j + 1) * n + m]; tri(a, c, b); tri(b, c, d); } }
  return normals({ v, f: Uint32Array.from(f) });
}
const join = (...m) => { const f = []; let o = 0; for (const x of m) { for (const i of x.f) f.push(i + o); o += count(x); } const v = new Float32Array(o * W); o = 0; for (const x of m) { v.set(x.v, o); o += x.v.length; } return { v, f: Uint32Array.from(f) }; };
const shoe = join(trainer('L'), trainer('R'));

// ---- what still shows of the skin, with the hair raised on it
{ const v = skin.v; for (let i = 0; i < fig.count; i += 1) { const o = i * W, [x, y, z] = [v[o], v[o + 1], v[o + 2]]; v[o + MAT] = 0; if (y < 1.46 || armOf(v, o) > 0) continue; const h = hairAt(x, y, z), k = step(-0.001, 0.022, h); v[o + MAT] = clamp(0.5 + h / 0.012);
  if (k) { const top = step(1.585, 1.675, y), back = step(0.02, -0.05, z), clump = noise(x * 55 + 3, y * 30, z * 38) * 0.6 + noise(x * 130, y * 60, z * 90) * 0.4, by = k * (mix(0.0055, 0.0165, top) - 0.003 * back * (1 - top) + 0.004 * top * step(0.03, 0.1, z) + clump * mix(0.0008, 0.0026, top)); v[o] += v[o + 3] * by; v[o + 1] += v[o + 4] * by; v[o + 2] += v[o + 5] * by; } } normals(skin); }
const neck = cut(skin, (v, o) => armOf(v, o) > 0.4 || v[o + 1] < 1.2 ? -1 : spread - CUT.neck(v, o)), arms = cut(skin, (v, o) => armOf(v, o) > 0.6 ? along(v, o) - CUT.sleeve + spread : -1), shins = cut(skin, (v, o) => armOf(v, o) > 0.5 ? -1 : Math.min(CUT.knee + spread - v[o + 1], v[o + 1] - CUT.sock + 0.01));

// ---- fewer triangles, where nobody sees the difference
await MeshoptSimplifier.ready;
function fewer(m, error, turn) {
  const n = count(m), p = new Float32Array(n * 3), a = new Float32Array(n * 4); for (let i = 0; i < n; i += 1) { for (let k = 0; k < 3; k += 1) { p[i * 3 + k] = m.v[i * W + k]; a[i * 4 + k] = m.v[i * W + 3 + k]; } a[i * 4 + 3] = m.v[i * W + MAT]; }
  const [f] = MeshoptSimplifier.simplifyWithAttributes(m.f, p, 3, a, 4, [turn, turn, turn, turn], null, 12, error, ['ErrorAbsolute', 'Prune']);
  const id = new Int32Array(n).fill(-1), order = []; for (const i of f) if (id[i] < 0) { id[i] = order.length; order.push(i); } const v = new Float32Array(order.length * W); order.forEach((i, k) => v.set(m.v.subarray(i * W, i * W + W), k * W)); return { v, f: f.map((i) => id[i]) };
}
const PARTS = { neck: [neck, 0.00042, 0.0018], arms: [arms, 0.0011, 0.0022], shins: [shins, 0.0016, 0.004], shirt: [shirt, 0.0011, 0.005], shorts: [shorts, 0.0011, 0.005], sock: [sock, 0.0016, 0.003], shoe: [shoe, 0.0009, 0.003] };
const parts = Object.entries(PARTS).map(([id, [m, e, t]]) => { const s = fewer(m, e, t); console.log(id.padEnd(8), m.f.length / 3, '->', s.f.length / 3, 'triangles,', count(s), 'points'); return s; });
const N = parts.reduce((n, m) => n + count(m), 0), index = []; { let o = 0; for (const m of parts) { for (const i of m.f) index.push(i + o); o += count(m); } }
const V = new Float32Array(N * W); { let o = 0; for (const m of parts) { V.set(m.v, o); o += m.v.length; } }
if (N > 65535) throw new Error('Too many points');

// ---- packing: whole numbers, one column after the other, each as the step from the one before. Steps are small, so they pack well.
const chunks = [], views = {}; let used = 0;
const put = (id, bytes) => { views[id] = [used, bytes.length]; chunks.push(Buffer.from(bytes)); used += bytes.length; };
/** `cols` columns of `n` whole numbers, stored as steps; low bytes first, then high bytes. */
const steps16 = (n, cols, get) => { const o = new Uint8Array(n * cols * 2); for (let c = 0; c < cols; c += 1) { let was = 0; for (let i = 0; i < n; i += 1) { const x = Math.round(get(i, c)), d = (x - was) & 65535, z = ((d << 1) ^ (d & 32768 ? 65535 : 0)) & 65535; was = x; o[c * n + i] = z & 255; o[n * cols + c * n + i] = z >> 8; } } return o; };
const steps8 = (n, cols, get) => { const o = new Uint8Array(n * cols); for (let c = 0; c < cols; c += 1) { let was = 0; for (let i = 0; i < n; i += 1) { const x = Math.round(get(i, c)); o[c * n + i] = (x - was) & 255; was = x; } } return o; };
const lo = [9, 9, 9], hi = [-9, -9, -9]; for (let i = 0; i < N; i += 1) for (let k = 0; k < 3; k += 1) { lo[k] = Math.min(lo[k], V[i * W + k]); hi[k] = Math.max(hi[k], V[i * W + k]); }
const span = Math.max(...hi.map((h, k) => h - lo[k]));
put('pos', steps16(N, 3, (i, k) => (V[i * W + k] - lo[k]) / span * 16383)); put('nor', steps8(N, 3, (i, k) => 128 + V[i * W + 3 + k] * 127)); put('ao', steps8(N, 1, (i) => clamp(V[i * W + AO]) * 255));
put('mat', steps8(N, 1, (i) => V[i * W + MAT] <= 1.001 ? V[i * W + MAT] * 63 : 62 + V[i * W + MAT]));
const best = (i, from, n, keep) => { const a = Array.from({ length: n }, (_, k) => [V[i * W + from + k], k]).sort((p, q) => q[0] - p[0]).slice(0, keep), s = a.reduce((t, p) => t + p[0], 0) || 1; return a.map(([w, k]) => [w, k, w / s]); };
{ const bones = Array.from({ length: N }, (_, i) => { const b = best(i, BO, B, 4).map(([, k, w]) => [Math.round(w * 255), k]); b[0][0] += 255 - b.reduce((s, p) => s + p[0], 0); return b.map((p) => p[0] ? p : [0, 0]); }); put('bone', steps8(N, 4, (i, k) => bones[i][k][1])); put('weight', steps8(N, 4, (i, k) => bones[i][k][0]));
  const soft = Array.from({ length: N }, (_, i) => best(i, GR, G, 3).map(([w, k]) => w > 0.02 ? [w, k] : [0, 0])); put('group', steps8(N, 3, (i, k) => soft[i][k][1])); put('share', steps8(N, 3, (i, k) => clamp(soft[i][k][0]) * 255)); }
put('idx', steps16(index.length / 3, 3, (i, k) => index[i * 3 + k]));

// ---- movements
const REST = { id: 'standing', version: 2, name: 'Standing', group: 'Rest', root: { mode: 'stand', over: 0 }, hands: { mode: 'free', elevation: 4, plane: 14, bend: 13, rotation: 12, pronation: 88 }, load: { kind: 'none', share: 0 }, tempo: { first: 'lift', start: 1, out: 1, end: 1, back: 1 }, feet: { width: 1.05, toeOut: 9 }, pose: { knee: 5, pelvis: 2, lumbar: 0, neck: 3, retract: 5 }, muscles: { primary: ['quads'], secondary: [], stabilizer: [] }, cues: ['Stand tall'], targets: {}, sources: [] };
const mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]], inv = (q) => [-q[0], -q[1], -q[2], q[3]], rot = (q, v) => { const [x, y, z, w] = q, t = [2 * (y * v[2] - z * v[1]), 2 * (z * v[0] - x * v[2]), 2 * (x * v[1] - y * v[0])]; return [v[0] + w * t[0] + y * t[2] - z * t[1], v[1] + w * t[1] + z * t[0] - x * t[2], v[2] + w * t[2] + x * t[1] - y * t[0]]; };
const parent = body.parent, rest = names.map((n) => body.rest[n]), TURN = 4000, PLACE = 5000, tracks = [];
for (const [ti, id] of [...MOVES, 'standing'].entries()) {
  const file = id === 'standing' ? REST : E.EXERCISE_FILES[id], read = E.parseExercise(file); if (!read.ok) throw new Error(id + ': ' + read.errors.join('; ')); const e = read.exercise, t = E.compileTrack(body, e), n = id === 'standing' ? 1 : Math.round(t.seconds * POSES), row = new Float32Array(t.row), cols = B * 7 + 24, all = new Float64Array(n * cols);
  for (let i = 0; i < n; i += 1) {
    E.sampleTrack(t, i / n, row); const q = (b) => [...row.subarray(b * 7, b * 7 + 4)], p = (b) => [...row.subarray(b * 7 + 4, b * 7 + 7)];
    for (let b = 0; b < B; b += 1) { const a = parent[b]; let r = q(b), at3 = p(b); if (a >= 0) { const qa = q(a), pa = p(a), off = rot(qa, [0, 1, 2].map((k) => rest[b][k] - rest[a][k])); r = mul(inv(qa), r); at3 = rot(inv(qa), [0, 1, 2].map((k) => at3[k] - pa[k] - off[k])); }
      if (id === 'standing' && /^(th[ABC]|[imrl]\d)/.test(names[b])) { const open = mul(inv(head.bind[a].slice(3)), head.bind[b].slice(3)), s = open.reduce((t, x, k) => t + x * r[k], 0) < 0 ? -1 : 1; r = open.map((x, k) => mix(x, r[k] * s, 0.22)); }
      const l = Math.hypot(...r), o = i * cols + b * 7; if (i ? [0, 1, 2, 3].reduce((s, k) => s + r[k] * all[o - cols + k], 0) < 0 : r[3] < 0) r = r.map((x) => -x); for (let k = 0; k < 4; k += 1) all[o + k] = r[k] / l * TURN; for (let k = 0; k < 3; k += 1) all[o + 4 + k] = at3[k] * PLACE; }
    for (let k = 0; k < 24; k += 1) all[i * cols + B * 7 + k] = k >= 18 && k < 23 ? 0 : row[B * 7 + k] * PLACE;
  }
  put('t' + ti, steps16(n, cols, (i, c) => all[i * cols + c]));
  const timing = E.TIMINGS[id], L = timing ? E.levelsOf(e, timing) : null; if (L) put('l' + ti, Uint8Array.from({ length: L.muscles.length * LEVELS }, (_, i) => clamp(E.readAt(L.level[Math.floor(i / LEVELS)], (i % LEVELS) / LEVELS)) * 255));
  tracks.push({ id, n, seconds: +t.seconds.toFixed(3), bar: t.hasBar, bells: t.bells, bench: t.bench, main: e.muscles.primary, help: e.muscles.secondary, timed: L ? L.muscles : [], side: timing?.side ?? null });
}
const raw = Buffer.concat(chunks), packed = zlib.deflateRawSync(raw, { level: 9 });
const info = { version: 1, points: N, corners: index.length, lo: lo.map((x) => +x.toFixed(5)), span: +span.toFixed(5), names, parent, rest: rest.map((r) => r.map((x) => +x.toFixed(5))), bind: head.bind, groups, turn: TURN, place: PLACE, levels: LEVELS, views, tracks };
const note = 'Form 3D person, made by scripts/hero-figure-bake.mjs. Body: Human Base Meshes, Blender Studio, CC0 1.0. Muscle borders: BodyParts3D, (c) The Database Center for Life Science, licensed under CC Attribution 4.0 International. Line 2 describes the bytes, line 3 holds them (deflate, base64).';
fs.writeFileSync(out, [note, JSON.stringify(info), packed.toString('base64'), ''].join('\n'));
console.log(`${index.length / 3} triangles, ${N} points, ${raw.length} bytes raw, ${fs.statSync(out).size} bytes in ${path.basename(out)}`); if (process.env.SIZES) { for (const [k, [o, l]] of Object.entries(views)) process.stdout.write(`${k}:${l}>${zlib.deflateRawSync(raw.subarray(o, o + l), { level: 9 }).length} `); console.log(); }
fs.rmSync(path.dirname(tmp), { recursive: true });
