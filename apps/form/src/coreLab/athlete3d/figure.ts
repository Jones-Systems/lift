// Loads the 3D body file and dresses it: a loose tee, loose trousers and plain shoes on an adult body.
// The loader and the shoe smoothing are adapted from design/form-figure-engine/view; only what a dressed figure needs is kept.
export type FigureHeader = { schema: string; lo: number[]; hi: number[]; count: number; bones: string[]; bind: number[][]; views: Record<string, [number, number, string]>; bytes: number; adler: number };
export type Figure = { count: number; joints: string[]; /** Where each joint sits in the sculpted pose, then the turn from the solver's rest pose to it (xyzw). */ bind: number[][]; base: Float32Array; indices: Uint32Array; bones: Uint8Array; weights: Uint8Array; ao: Float32Array };
export type Surface = { pos: Float32Array; nor: Float32Array; /** Contact shade, share of arm, share of head. */ extra: Float32Array };

function adler32(b: Uint8Array): number {
  let x = 1, y = 0;
  for (let i = 0; i < b.length;) { const end = Math.min(i + 3800, b.length); for (; i < end; i += 1) { x += b[i]; y += x; } x %= 65521; y %= 65521; }
  return ((y << 16) | x) >>> 0;
}

export function readFigure(header: FigureHeader, bin: ArrayBuffer): Figure {
  if (header.schema !== 'form.figure/2') throw new Error('This figure file is a newer or unknown format');
  // The index and the mesh are two files. A stale one paired with the other would draw a tangle instead of failing.
  if (bin.byteLength !== header.bytes || adler32(new Uint8Array(bin)) !== header.adler) throw new Error('The figure files do not match');
  const { lo, hi, views, count } = header, u8 = (k: string) => new Uint8Array(bin, views[k][0], views[k][1]), pos = new Uint16Array(bin, views.pos[0], views.pos[1]);
  return {
    count, joints: header.bones, bind: header.bind, base: Float32Array.from(pos, (p, i) => lo[i % 3] + p / 65535 * (hi[i % 3] - lo[i % 3])),
    indices: views.idx[2] === 'u2' ? Uint32Array.from(new Uint16Array(bin, views.idx[0], views.idx[1])) : new Uint32Array(bin, views.idx[0], views.idx[1]),
    bones: u8('bone'), weights: u8('weight'), ao: Float32Array.from(u8('ao'), x => x / 255),
  };
}

export function normals(p: Float32Array, f: Uint32Array): Float32Array {
  const n = new Float32Array(p.length);
  for (let i = 0; i < f.length; i += 3) {
    const a = f[i] * 3, b = f[i + 1] * 3, c = f[i + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    for (const o of [a, b, c]) { n[o] += x; n[o + 1] += y; n[o + 2] += z; }
  }
  for (let o = 0; o < n.length; o += 3) { const l = Math.hypot(n[o], n[o + 1], n[o + 2]) || 1; n[o] /= l; n[o + 1] /= l; n[o + 2] /= l; }
  return n;
}

const step = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const bump = (x: number, at: number, wide: number) => Math.exp(-(((x - at) / wide) ** 2));

/** Lines the clothes follow on the body standing still, in metres. The shader paints with the same numbers. */
export const cut = { waist: 0.905, sleeve: 0.62, shoe: 0.09, sock: 0.12, ankle: 0.112 } as const;
/** Below 0 inside the hair: low at the nape, up over the ear, a short sideburn, then a hairline that gives way a little at the temples. */
export const hairAt = (x: number, y: number, z: number): number => {
  const ax = Math.abs(x);
  return 1.505 + 0.097 * step(-0.05, -0.012, z) - 0.03 * bump(z, 0.03, 0.012) + 0.046 * step(0.04, 0.078, z) + 0.013 * bump(ax, 0.047, 0.016) * step(0.05, 0.08, z) - y;
};
export const hairGLSL = `float hairAt(vec3 p){ float ax=abs(p.x), s=(p.z-.03)/.012, t=(ax-.047)/.016;
  return 1.505+.097*smoothstep(-.05,-.012,p.z)-.03*exp(-s*s)+.046*smoothstep(.04,.078,p.z)+.013*exp(-t*t)*smoothstep(.05,.08,p.z)-p.y; }`;

/** Rounds the feet into trainers: the toes melt together, then the whole foot grows a little. */
function trainers(fig: Figure, pos: Float32Array): void {
  const { base, indices, count } = fig, low = (v: number) => base[v * 3 + 1] < cut.shoe, f: number[] = [];
  for (let i = 0; i < indices.length; i += 3) if (low(indices[i]) || low(indices[i + 1]) || low(indices[i + 2])) f.push(indices[i], indices[i + 1], indices[i + 2]);
  const sum = new Float32Array(count * 3), n = new Float32Array(count), own = [...new Set(f)].filter(low);
  for (const v of f) n[v] += 2;
  for (let pass = 0; pass < 200; pass += 1) {
    for (const v of f) sum[v * 3] = sum[v * 3 + 1] = sum[v * 3 + 2] = 0;
    for (let i = 0; i < f.length; i += 3) for (let k = 0; k < 3; k += 1) { const v = f[i + k], a = f[i + (k + 1) % 3], b = f[i + (k + 2) % 3]; for (let r = 0; r < 3; r += 1) sum[v * 3 + r] += pos[a * 3 + r] + pos[b * 3 + r]; }
    for (const v of own) if (pass < 14 || base[v * 3 + 2] > 0.085) for (let r = 0; r < 3; r += 1) pos[v * 3 + r] += (sum[v * 3 + r] / n[v] - pos[v * 3 + r]) * 0.7;
  }
  const up = normals(pos, indices);
  for (const v of own) { const toe = step(0.06, 0.13, base[v * 3 + 2]), k = step(cut.shoe, cut.shoe - 0.018, base[v * 3 + 1]) * (0.013 + 0.013 * toe) + 0.004; for (let r = 0; r < 3; r += 1) pos[v * 3 + r] += up[v * 3 + r] * k; }
}

/** Gives the trousers a straight leg: below the hip each leg follows one even tube, so cloth hangs from it instead of clinging. */
function straightLegs(pos: Float32Array, share: Float32Array): void {
  const bins = 24, top = 0.78, low = cut.ankle, sum = new Float32Array(bins * 2 * 3), at = (y: number) => Math.min(bins - 1, Math.max(0, (y - low) / (top - low) * bins - 0.5));
  const legs = (each: (v: number, side: number, y: number) => void) => { for (let v = 0; v < share.length; v += 1) { const y = pos[v * 3 + 1]; if (share[v] > 0.05 && y < top + 0.06) each(v, pos[v * 3] > 0 ? 1 : 0, y); } };
  legs((v, side, y) => { const o = (Math.round(at(y)) + side * bins) * 3; sum[o] += pos[v * 3]; sum[o + 1] += pos[v * 3 + 2]; sum[o + 2] += 1; });
  const middle = (side: number, y: number) => { const b = at(y), i = Math.floor(b), j = Math.min(bins - 1, i + 1), k = b - i, o = (i + side * bins) * 3, q = (j + side * bins) * 3, c = (r: number) => sum[o + r] / (sum[o + 2] || 1) * (1 - k) + sum[q + r] / (sum[q + 2] || 1) * k; return [c(0), c(1)]; };
  legs((v, side, y) => {
    const [cx, cz] = middle(side, y), dx = pos[v * 3] - cx, dz = pos[v * 3 + 2] - cz, r = Math.hypot(dx, dz) || 1, wide = 0.067 + 0.024 * step(0.2, 0.72, y), k = share[v] * step(top, top - 0.16, y);
    const to = r + (Math.max(r, wide) * 0.25 + wide * 0.75 - r) * k;
    // The two legs of the cloth never cross the middle.
    pos[v * 3] = cx + dx / r * to; pos[v * 3 + 2] = cz + dz / r * to; if (pos[v * 3] * (side ? 1 : -1) < 0.003) pos[v * 3] = (side ? 1 : -1) * 0.003;
  });
}

/** The front of each shoe is one smooth cap over the toes. Returns the direction its surface faces, where there is one. */
function toeCaps(fig: Figure, pos: Float32Array): (nor: Float32Array) => void {
  const { base, count } = fig, from = 0.075, caps: [number, number, number, number, number][] = [];
  for (const side of [-1, 1]) {
    let n = 0, sx = 0, sz = 0, tip = 0; const own: number[] = [];
    for (let v = 0; v < count; v += 1) if (base[v * 3] * side > 0 && base[v * 3 + 1] < cut.shoe && base[v * 3 + 2] > from) { own.push(v); n += 1; sx += pos[v * 3]; sz += pos[v * 3 + 2]; }
    const cx = sx / n, mid = sz / n; let wide = 0; for (const v of own) { tip = Math.max(tip, pos[v * 3 + 2]); if (pos[v * 3 + 2] < mid) wide = Math.max(wide, Math.abs(pos[v * 3] - cx)); }
    const long = tip - from + 0.004;
    for (const v of own) {
      const d = [(pos[v * 3] - cx) / wide, Math.max(0.02, pos[v * 3 + 1]) / 0.058, Math.max(0, pos[v * 3 + 2] - from) / long], r = Math.hypot(d[0], d[1], d[2]) || 1, k = step(0, 0.035, pos[v * 3 + 2] - from);
      const to = [cx + d[0] / r * wide, d[1] / r * 0.058, from + d[2] / r * long]; for (let i = 0; i < 3; i += 1) pos[v * 3 + i] += (to[i] - pos[v * 3 + i]) * k;
      const m = [d[0] / r / wide, d[1] / r / 0.058, d[2] / r / long], l = Math.hypot(m[0], m[1], m[2]); caps.push([v, m[0] / l, m[1] / l, m[2] / l, k]);
    }
  }
  return nor => { for (const [v, x, y, z, k] of caps) { [x, y, z].forEach((c, i) => { nor[v * 3 + i] += (c - nor[v * 3 + i]) * k; }); } };
}

/** Evens out muscle detail so cloth reads as cloth, by letting each point drift to the middle of its neighbours. */
function relax(pos: Float32Array, f: Uint32Array, share: Float32Array, rounds: number): void {
  const count = share.length, sum = new Float32Array(count * 3), n = new Float32Array(count);
  for (let i = 0; i < f.length; i += 1) n[f[i]] += 2;
  for (let pass = 0; pass < rounds; pass += 1) {
    sum.fill(0);
    for (let i = 0; i < f.length; i += 3) for (let k = 0; k < 3; k += 1) { const v = f[i + k] * 3, a = f[i + (k + 1) % 3] * 3, b = f[i + (k + 2) % 3] * 3; sum[v] += pos[a] + pos[b]; sum[v + 1] += pos[a + 1] + pos[b + 1]; sum[v + 2] += pos[a + 2] + pos[b + 2]; }
    for (let v = 0; v < count; v += 1) if (share[v] > 0.01) for (let r = 0; r < 3; r += 1) pos[v * 3 + r] += (sum[v * 3 + r] / n[v] - pos[v * 3 + r]) * 0.62 * share[v];
  }
}

export type Build = { /** 0 is the scanned adult, 1 a slimmer one. */ slim: number; /** Softer around the middle, from 0 to 1. */ middle: number; /** How long the hair is, in metres. */ hair: number };

export function buildSurface(fig: Figure, build: Build): Surface {
  const { count, base, joints } = fig, extra = new Float32Array(count * 3), raise = new Float32Array(count), soft = new Float32Array(count), leg = new Float32Array(count), pos = base.slice(), k = build.slim;
  const isArm = joints.map(n => /^(hum|ulna|rad|elbH|hand|th[ABC]|[imrl]\d)/.test(n)), isHand = joints.map(n => /^(hand|th[ABC]|[imrl]\d)/.test(n)), isHead = joints.map(n => n === 'head');
  const J = (n: string) => fig.bind[joints.indexOf(n)], shoulder = J('humL'), elbow = J('ulnaL'), axis = [0, 1, 2].map(i => elbow[i] - shoulder[i]), long = axis[0] ** 2 + axis[1] ** 2 + axis[2] ** 2;
  for (let v = 0; v < count; v += 1) {
    let arm = 0, head = 0, hand = 0;
    for (let j = 0; j < 4; j += 1) { const w = fig.weights[v * 4 + j] / 255, b = fig.bones[v * 4 + j]; if (isArm[b]) arm += w; if (isHead[b]) head += w; if (isHand[b]) hand += w; }
    const x = base[v * 3], ax = Math.abs(x), y = base[v * 3 + 1], z = base[v * 3 + 2], down = ((ax - shoulder[0]) * axis[0] + (y - shoulder[1]) * axis[1] + (z - shoulder[2]) * axis[2]) / long;
    const trunk = 1 - Math.max(arm, head), sleeve = arm * (1 - step(cut.sleeve - 0.02, cut.sleeve + 0.02, down)), tee = Math.min(1, trunk * step(cut.waist - 0.004, cut.waist + 0.004, y) + sleeve) * (1 - step(1.43, 1.46, y));
    const tights = (1 - arm) * (1 - step(cut.waist - 0.004, cut.waist + 0.004, y)) * step(cut.ankle - 0.01, cut.ankle + 0.01, y);
    const hair = head > 0.5 ? step(0, 0.02, -hairAt(ax, y, z)) : 0;
    // Loose trousers, widest at the calf, and a short head of hair.
    let r = tights * (0.007 + 0.011 * step(0.6, 0.3, y) + 0.004 * step(0.3, 0.14, y)) + hair * build.hair;
    if (z > 0) r += build.middle * trunk * 0.026 * bump(y, 1.03, 0.1) * step(0.17, 0.05, ax);
    r += build.middle * trunk * 0.008 * bump(y, 1.0, 0.12);
    // The build: lighter arms, neck and waist, a little more at the hips and chest.
    r += k * (-0.006 * arm * (1 - hand) - 0.0025 * hand - 0.008 * bump(y, 1.45, 0.05) * (1 - head) * (1 - arm) - 0.02 * trunk * bump(y, 1.09, 0.075) + 0.012 * trunk * bump(y, 0.87, 0.07) - 0.004 * tights * bump(y, 0.62, 0.16) - 0.004 * tights * bump(y, 0.32, 0.1) - 0.0035 * head * bump(y, 1.52, 0.03) * step(0.075, 0.05, z));
    if (z > 0) r += trunk * (k * 0.017 * Math.exp(-(((ax - 0.062) / 0.075) ** 2) - ((y - 1.222) / 0.062) ** 2) - 0.02 * Math.exp(-((ax / 0.04) ** 2) - ((y - 0.8) / 0.05) ** 2));
    // The tee hangs loose at the waist and opens at the sleeve.
    r += tee * (0.007 + 0.013 * trunk * step(1.16, 0.95, y) + 0.009 * sleeve * step(0.1, cut.sleeve, down));
    leg[v] = tights; raise[v] = r; soft[v] = Math.max(tee, tights, (1 - hand) * arm * 0.7, head > 0.5 ? hair * 0.8 : 0);
    extra.set([fig.ao[v], arm, head], v * 3);
  }
  relax(pos, fig.indices, soft, 26);
  const up = normals(pos, fig.indices);
  for (let o = 0; o < pos.length; o += 1) pos[o] += up[o] * raise[(o / 3) | 0];
  straightLegs(pos, leg);
  relax(pos, fig.indices, leg, 5);
  trainers(fig, pos);
  const caps = toeCaps(fig, pos);
  for (let v = 1; v < pos.length; v += 3) pos[v] = Math.max(0, pos[v]);
  const nor = normals(pos, fig.indices); caps(nor);
  return { pos, nor, extra };
}
