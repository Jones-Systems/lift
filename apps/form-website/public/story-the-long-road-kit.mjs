// Drawing kit for The long road: colour, light, easing and a small figure rig.
// Everything draws through the plain Canvas 2D subset that src/story-the-long-road-svg.mjs can
// also record, so one set of drawings makes both the moving story and the finished still pictures.
export const TAU = Math.PI * 2;
export const RAD = Math.PI / 180;
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const span = (v, a, b) => clamp((v - a) / (b - a));
export const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
export const smoother = t => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
export const easeOut = t => 1 - (1 - clamp(t)) ** 3;
export const easeIn = t => clamp(t) ** 3;
export const wave = (t, period = 1, phase = 0) => Math.sin((t / period + phase) * TAU);
export const pt = (x, y) => [x, y];
export const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
export const mul = (a, k) => [a[0] * k, a[1] * k];
export const mid = (a, b, t = .5) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** Point at `len` from `a`, `deg` measured from straight down, positive towards the facing side (+x). */
export const polar = (a, len, deg) => [a[0] + Math.sin(deg * RAD) * len, a[1] + Math.cos(deg * RAD) * len];
export const rng = seed => { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };
const hash = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
/** Smooth 1D noise in -1..1, the same everywhere for the same x. */
export const noise = (x, seed = 0) => { const i = Math.floor(x), f = x - i; return lerp(hash(i + seed * 57), hash(i + 1 + seed * 57), smooth(f)) * 2 - 1; };

// ---------- colour ----------
const rgbCache = new Map();
export function rgb(hex) {
  let c = rgbCache.get(hex);
  if (!c) { const h = hex.slice(1); const n = parseInt(h.length === 3 ? [...h].map(x => x + x).join('') : h, 16); c = [n >> 16 & 255, n >> 8 & 255, n & 255]; rgbCache.set(hex, c); }
  return c;
}
const toHex = c => '#' + c.map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
export const mix = (a, b, t) => { const A = rgb(a), B = rgb(b); return toHex([0, 1, 2].map(i => lerp(A[i], B[i], clamp(t)))); };
export const alpha = (hex, a) => { const [r, g, b] = rgb(hex); return `rgba(${r},${g},${b},${+a.toFixed(3)})`; };
export const darker = (hex, k = .16) => mix(hex, '#20363a', k);
export const lighter = (hex, k = .2) => mix(hex, '#fff6df', k);

export const palette = {
  paper: '#fcfbf7', paper2: '#f5f2ea', ink: '#193d38', ink2: '#2c4f49', soft: '#506d65', green: '#0b6957',
  paleBlue: '#ddf3f5', sun: '#fff3d6', glow: '#ffe7b3', core: '#f6c96b', line: '#d5e3de',
  hiker: '#f6c96b', player: '#d9674a', dancer: '#5d9bb0',
};

/**
 * Light for a place in life. `drain` 0..1 pulls colour out, `gold` 0..1 warms, `side` is where the
 * sun is (-1 left, 1 right). env.c(hex) returns the colour as it looks in this light.
 */
export function makeEnv({drain = 0, gold = 0, side = -1, dusk = 0} = {}) {
  const cache = new Map();
  const c = hex => {
    let out = cache.get(hex);
    if (!out) {
      const [r, g, b] = rgb(hex), l = r * .3 + g * .59 + b * .11;
      let v = [r, g, b].map(x => lerp(x, l, drain * .62));
      const grey = [206, 209, 207];
      v = v.map((x, i) => lerp(x, grey[i], drain * .17));
      const warm = [255, 214, 138];
      v = v.map((x, i) => lerp(x, x * (.86 + .14 * warm[i] / 255) + warm[i] * .045, gold));
      const cool = [92, 104, 136];
      v = v.map((x, i) => lerp(x, x * .72 + cool[i] * .2, dusk));
      out = toHex(v); cache.set(hex, out);
    }
    return out;
  };
  return {drain, gold, side, dusk, c, dark: (h, k) => c(darker(h, k)), light: (h, k) => c(lighter(h, k))};
}

// ---------- shapes ----------
/** A closed or open soft curve through points (Catmull-Rom as beziers). Adds to the current path. */
export function curve(ctx, pts, closed = false, tension = .5) {
  const n = pts.length, k = tension / 3 * 2;
  const at = i => closed ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)];
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    ctx.bezierCurveTo(p1[0] + (p2[0] - p0[0]) * k / 2, p1[1] + (p2[1] - p0[1]) * k / 2, p2[0] - (p3[0] - p1[0]) * k / 2, p2[1] - (p3[1] - p1[1]) * k / 2, p2[0], p2[1]);
  }
  if (closed) ctx.closePath();
}
export const fillCurve = (ctx, pts, color) => { ctx.beginPath(); curve(ctx, pts, true); ctx.fillStyle = color; ctx.fill(); };
export const strokeCurve = (ctx, pts, color, w = 2) => { ctx.beginPath(); curve(ctx, pts, false); ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke(); };
export const oval = (ctx, x, y, rx, ry, color, rot = 0) => { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, TAU); ctx.fillStyle = color; ctx.fill(); };
export const box = (ctx, x, y, w, h, r, color) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fillStyle = color; ctx.fill(); };
export const poly = (ctx, pts, color) => { ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.fillStyle = color; ctx.fill(); };

/** Width at s (0..1) from stops [[s, w], ...]. */
export function profile(stops, s) {
  if (s <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i++) if (s <= stops[i][0]) { const [a, wa] = stops[i - 1], [b, wb] = stops[i]; return lerp(wa, wb, smooth((s - a) / (b - a))); }
  return stops[stops.length - 1][1];
}
/** Centre line a-b-c with a soft joint at b. Returns [{p, s}] with s 0..1 (the joint sits at .5). */
export function jointLine(a, b, c, round = .3, n = 5) {
  const out = [], b1 = mid(b, a, round), b2 = mid(b, c, round);
  for (let i = 0; i < 4; i++) out.push({p: mid(a, b1, i / 4), s: .5 * (1 - round) * i / 4});
  for (let i = 0; i <= n; i++) { const t = i / n, q = mid(mid(b1, b, t), mid(b, b2, t), t); out.push({p: q, s: lerp(.5 - .5 * round, .5 + .5 * round, t)}); }
  for (let i = 1; i <= 4; i++) out.push({p: mid(b2, c, i / 4), s: lerp(.5 + .5 * round, 1, i / 4)});
  return out;
}
/** Centre line through any points. */
export const pointLine = pts => { let total = 0; const at = pts.map((p, i) => total += i ? dist(p, pts[i - 1]) : 0); return pts.map((p, i) => ({p, s: total ? at[i] / total : 0})); };
/**
 * A soft tube along a centre line. `front`/`back` are width stops either side: front is towards +x for a
 * line that runs downwards. `from`/`to` clip it by s, so sleeves and trousers can follow the same limb.
 */
export function tube(ctx, line, front, back, color, {from = 0, to = 1, capA = true, capB = true} = {}) {
  const L = [], R = [];
  const pts = line.filter(q => q.s >= from - 1e-6 && q.s <= to + 1e-6);
  const cut = s => { for (let i = 1; i < line.length; i++) if (line[i].s >= s) { const a = line[i - 1], b = line[i]; return {p: mid(a.p, b.p, (s - a.s) / (b.s - a.s || 1)), s}; } return line[line.length - 1]; };
  if (!pts.length || pts[0].s > from + .01) pts.unshift(cut(from));
  if (pts[pts.length - 1].s < to - .01) pts.push(cut(to));
  const n = pts.length;
  let first, last;
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)].p, b = pts[Math.min(n - 1, i + 1)].p, d = dist(a, b) || 1, tx = (b[0] - a[0]) / d, ty = (b[1] - a[1]) / d;
    const f = profile(front, pts[i].s), k = profile(back, pts[i].s), p = pts[i].p;
    if (!i) first = [tx, ty, (f + k) / 2]; if (i === n - 1) last = [tx, ty, (f + k) / 2];
    L.push([p[0] + ty * f, p[1] - tx * f]); R.push([p[0] - ty * k, p[1] + tx * k]);
  }
  const out = [...L];
  if (capB) out.push(add(pts[n - 1].p, [last[0] * last[2] * .8, last[1] * last[2] * .8]));
  out.push(...R.reverse());
  if (capA) out.push(add(pts[0].p, [-first[0] * first[2] * .8, -first[1] * first[2] * .8]));
  fillCurve(ctx, out, color);
  return out;
}
/** A tube with a soft darker side, for volume. side: 1 shades the front, -1 the back. */
export function shadedTube(ctx, line, front, back, color, shadeColor, side = -1, opts = {}) {
  tube(ctx, line, front, back, color, opts);
  const thin = stops => stops.map(([s, w]) => [s, -w * .18]);
  if (side > 0) tube(ctx, line, front, thin(front), shadeColor, {...opts, capA: false, capB: false});
  else tube(ctx, line, thin(back), back, shadeColor, {...opts, capA: false, capB: false});
}

// ---------- figure rig ----------
// Body units: a person is 100 tall. Origin is the ground under them, up is negative y, facing +x.
export const adult = {head: 14, neck: 3.2, torso: 29, upper: 16.2, fore: 14.4, thigh: 24, shin: 23.6, foot: 3.6, shoulder: 5.2, hipw: 3.2};
export const bodyOf = (o = {}) => ({...adult, ...o});

function ik(a, target, l1, l2, bend) {
  const d = clamp(dist(a, target), Math.abs(l1 - l2) + .01, l1 + l2 - .01), base = Math.atan2(target[0] - a[0], target[1] - a[1]);
  const A = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  const j = [a[0] + Math.sin(base + A * bend) * l1, a[1] + Math.cos(base + A * bend) * l1];
  const e = d < dist(a, target) - .02 ? [a[0] + Math.sin(base) * d, a[1] + Math.cos(base) * d] : target;
  return [j, e];
}
/**
 * pose: {hip:[x,y], lean, curve, head, turn, armN, armF, legN, legF}
 *  lean/curve/head are degrees, + is forward. turn 0 is a side view, 1 faces us.
 *  a limb is {to:[x,y], bend:1|-1, tip} for a reached target, or {a, b, tip} for upper/lower angles from straight
 *  down (+ is forward). For legs `to` is the ankle; tip is the foot angle (0 flat, 90 pointed down).
 */
export function solve(pose, body = adult) {
  const {hip = [0, -51], lean = 0, curve: bend = 0, head = 0, turn = .35} = pose;
  const up = (p, len, deg) => polar(p, len, 180 - deg);
  const waist = up(hip, body.torso * .42, lean * .75), chest = up(waist, body.torso * .58, lean + bend);
  const dir = lean + bend, neckTop = up(chest, body.neck + 2, dir * .8 + head * .4), skull = up(neckTop, body.head * .47, dir * .35 + head);
  const across = [Math.cos(dir * RAD), Math.sin(dir * RAD)], sw = body.shoulder * (.25 + turn), hw = body.hipw * (.3 + turn * .8);
  const drop = up(chest, -1.8, dir);
  const shN = add(drop, mul(across, -sw * .72)), shF = add(drop, mul(across, sw * .9));
  const hipN = add(hip, [-hw * .7, .6]), hipF = add(hip, [hw * .7, 0]);
  const limb = (root, spec, l1, l2, defBend) => {
    if (spec?.to) { const [j, e] = ik(root, spec.to, l1, l2, spec.bend ?? defBend); return [root, j, e, spec.tip]; }
    const j = polar(root, l1, spec?.a ?? 0), e = polar(j, l2, spec?.b ?? spec?.a ?? 0); return [root, j, e, spec?.tip];
  };
  return {
    hip, waist, chest, neckTop, skull, headTilt: dir * .35 + head, dir, turn,
    armN: limb(shN, pose.armN, body.upper, body.fore, -1), armF: limb(shF, pose.armF, body.upper, body.fore, -1),
    legN: limb(hipN, pose.legN, body.thigh, body.shin, 1), legF: limb(hipF, pose.legF, body.thigh, body.shin, 1), body,
  };
}
const angleOf = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]) / RAD;
const near = (a, b) => { while (b - a > 180) b -= 360; while (b - a < -180) b += 360; return b; };
/** Blend two poses. Limbs with matching forms blend directly; mixed forms blend by joint angle. */
export function mixPose(p, q, t, body = adult) {
  const out = {};
  for (const k of ['lean', 'curve', 'head', 'turn']) out[k] = lerp(p[k] ?? (k === 'turn' ? .35 : 0), q[k] ?? (k === 'turn' ? .35 : 0), t);
  out.hip = mid(p.hip ?? [0, -51], q.hip ?? [0, -51], t);
  let P, Q;
  for (const k of ['armN', 'armF', 'legN', 'legF']) {
    const a = p[k] ?? {}, b = q[k] ?? {}, tip = lerp(a.tip ?? 0, b.tip ?? 0, t);
    if (a.to && b.to && (a.bend ?? 0) === (b.bend ?? 0)) { out[k] = {to: mid(a.to, b.to, t), bend: a.bend, tip}; continue; }
    P ??= solve(p, body); Q ??= solve(q, body);
    const a1 = angleOf(P[k][0], P[k][1]), a2 = angleOf(P[k][1], P[k][2]), b1 = near(a1, angleOf(Q[k][0], Q[k][1])), b2 = near(a2, angleOf(Q[k][1], Q[k][2]));
    out[k] = {a: lerp(a1, b1, t), b: lerp(a2, b2, t), tip};
  }
  return out;
}
/** Keyframes [[time, pose, ease?], ...]; the last time is the loop length and should repeat the first pose. */
export function play(t, keys, body = adult) {
  const end = keys[keys.length - 1][0]; t = ((t % end) + end) % end;
  for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) { const [a, p] = keys[i - 1], [b, q, ease = smooth] = keys[i]; return mixPose(p, q, ease((t - a) / (b - a || 1)), body); }
  return keys[0][1];
}

// Half-widths along limbs, in body units, scaled by a look's `build`.
export const legWidth = {front: [[0, 4.9], [.22, 4.7], [.5, 2.9], [.66, 2.5], [1, 1.7]], back: [[0, 5], [.2, 4.2], [.46, 2.6], [.66, 3.5], [.84, 2.3], [1, 1.7]]};
export const armWidth = {front: [[0, 2.7], [.2, 2.7], [.48, 1.9], [.62, 2.1], [1, 1.25]], back: [[0, 2.7], [.24, 2.5], [.48, 1.9], [.64, 1.9], [1, 1.25]]};
export const scaleStops = (stops, k, plus = 0) => stops.map(([s, w]) => [s, w * k + plus]);
export const limbLine = j => jointLine(j[0], j[1], j[2]);

/** A relaxed hand at the end of an arm. curl 0 open .. 1 closed. */
export function hand(ctx, arm, color, {size = 1, curl = .4, thumb = 1} = {}) {
  const [, e, w] = arm, a = angleOf(e, w) + (arm[3] ?? 0), k = size;
  const palm = polar(w, 2.4 * k, a), tip = polar(w, (5.8 - curl * 2) * k, a + curl * 22 * thumb), side = polar(palm, 2.3 * k, a + 58 * thumb);
  tube(ctx, pointLine([w, palm, tip]), [[0, 1.3 * k], [.5, 1.9 * k], [1, .9 * k]], [[0, 1.3 * k], [.5, 1.8 * k], [1, .9 * k]], color);
  tube(ctx, pointLine([polar(w, 1 * k, a), side]), [[0, .9 * k], [1, .6 * k]], [[0, .9 * k], [1, .6 * k]], color);
}
/** A shoe or bare foot. kind: 'boot' | 'sneaker' | 'slipper' | 'bare'. */
export function foot(ctx, leg, color, {sole = '#fbf4e4', kind = 'sneaker', size = 1, sock} = {}) {
  const [, , ank, tip = 0] = leg;
  ctx.save(); ctx.translate(ank[0], ank[1]); ctx.rotate(tip * RAD); ctx.scale(size, size);
  if (sock) tube(ctx, pointLine([[0, -5], [0, 1]]), [[0, 2.1], [1, 2]], [[0, 2.1], [1, 2]], sock);
  if (kind === 'boot') { fillCurve(ctx, [[-2.6, -5.4], [2.4, -5.4], [2.8, -1.2], [7, .6], [8.6, 2.4], [8.4, 3.6], [-3, 3.6], [-3.2, 0]], color); box(ctx, -3.4, 2.6, 12.4, 1.5, .7, sole); }
  else if (kind === 'sneaker') { fillCurve(ctx, [[-2.4, -2.4], [2, -2.8], [4, -.6], [8, .8], [9, 2.4], [8.6, 3.4], [-2.8, 3.4], [-3, .4]], color); box(ctx, -3.2, 2.4, 12.6, 1.6, .8, sole); }
  else fillCurve(ctx, [[-1.9, -2], [1.7, -2], [3.6, .6], [8.6, 1.9], [9, 2.9], [8, 3.4], [-1.4, 3.4], [-2.5, 1.4]], color);
  ctx.restore();
}
/**
 * Head in its own frame (origin mid-skull, facing +x, chin down). `hair.back(ctx, r)` and `hair.front(ctx, r)` draw
 * inside the same frame with r the skull radius. smile -1..1, eyes 'open' | 'shut'. view 'three' | 'profile' | 'back'.
 */
export function head(ctx, joints, look, env, {t = 0, smile = .5, eyes = 'open', view = 'three', blush = .5} = {}) {
  const {skull, headTilt, body} = joints, r = body.head * .44, skin = env.c(look.skin), shade = env.dark(look.skin, .2), ink = env.c(look.brow ?? '#2b2a2a');
  ctx.save(); ctx.translate(skull[0], skull[1]); ctx.rotate(headTilt * RAD);
  look.hair?.back?.(ctx, r, env, t);
  const face = [[-.2 * r, -1.02 * r], [.42 * r, -.92 * r], [.82 * r, -.42 * r], [.86 * r, .1 * r], [.78 * r, .62 * r], [.5 * r, 1.06 * r], [.14 * r, 1.04 * r], [-.36 * r, .68 * r], [-.72 * r, .2 * r], [-.84 * r, -.36 * r], [-.66 * r, -.82 * r]];
  fillCurve(ctx, face, skin);
  if (view !== 'back') {
    fillCurve(ctx, view === 'profile' ? [[.8 * r, -.04 * r], [1.14 * r, .4 * r], [.8 * r, .5 * r]] : [[.72 * r, -.02 * r], [1.03 * r, .38 * r], [.72 * r, .48 * r]], skin);
    fillCurve(ctx, [[.66 * r, .3 * r], [view === 'profile' ? 1.08 * r : .99 * r, .42 * r], [.68 * r, .5 * r]], shade);
    if (blush) oval(ctx, .3 * r, .42 * r, .24 * r, .15 * r, alpha(env.c('#d5553f'), .16 * blush));
    const eye = (x, k) => { const y = .06 * r;
      if (eyes === 'shut') { ctx.beginPath(); ctx.moveTo(x - .13 * r * k, y); ctx.quadraticCurveTo(x, y + .13 * r, x + .13 * r * k, y); ctx.strokeStyle = ink; ctx.lineWidth = .085 * r; ctx.lineCap = 'round'; ctx.stroke(); }
      else oval(ctx, x, y, .07 * r * k, .1 * r, ink);
      ctx.beginPath(); ctx.moveTo(x - .19 * r * k, y - .24 * r); ctx.quadraticCurveTo(x, y - .36 * r, x + .17 * r * k, y - .24 * r); ctx.strokeStyle = env.c(look.browHair ?? look.brow ?? '#2b2a2a'); ctx.lineWidth = .09 * r; ctx.lineCap = 'round'; ctx.stroke(); };
    eye(.32 * r, 1); if (view === 'three') eye(.7 * r, .7);
    ctx.beginPath(); ctx.moveTo(.32 * r, .7 * r - smile * .05 * r); ctx.quadraticCurveTo(.52 * r, .7 * r + smile * .2 * r, .72 * r, .66 * r - smile * .05 * r); ctx.strokeStyle = env.dark(look.skin, .5); ctx.lineWidth = .085 * r; ctx.lineCap = 'round'; ctx.stroke();
  }
  oval(ctx, -.3 * r, .14 * r, .15 * r, .23 * r, shade); oval(ctx, -.27 * r, .13 * r, .1 * r, .17 * r, skin);
  look.hair?.front?.(ctx, r, env, t);
  ctx.restore();
}
/**
 * A dressed figure. look: {skin, hair, build, top:{color, sleeve 0..1, hem, loose}, bottom:{color, length 0..1, loose}, shoe:{...}, belly}
 * Hooks draw extra pieces in body units: hooks.behind, hooks.back (over far limbs), hooks.torso, hooks.over.
 */
export function figure(ctx, joints, look, env, {t = 0, face = {}, hooks = {}, hands = {}} = {}) {
  const b = look.build ?? 1, side = env.side < 0 ? 1 : -1, J = joints;
  const LF = scaleStops(legWidth.front, b), LB = scaleStops(legWidth.back, b), AF = scaleStops(armWidth.front, b), AB = scaleStops(armWidth.back, b);
  const drawLeg = (leg, far) => {
    const line = limbLine(leg), skin = far ? env.dark(look.skin, .16) : env.c(look.skin);
    shadedTube(ctx, line, LF, LB, skin, env.dark(look.skin, far ? .28 : .13), side);
    foot(ctx, leg, far ? env.dark(look.shoe.color, .14) : env.c(look.shoe.color), {...look.shoe, sole: env.c(look.shoe.sole ?? '#fbf4e4'), sock: look.shoe.sock && env.c(look.shoe.sock)});
    const B = look.bottom; if (B && B.length > 0) shadedTube(ctx, line, scaleStops(LF, 1, B.loose ?? .5), scaleStops(LB, 1, B.loose ?? .5), far ? env.dark(B.color, .18) : env.c(B.color), env.dark(B.color, far ? .32 : .12), side, {to: B.length, capB: false});
  };
  const drawArm = (arm, far, key) => {
    const line = limbLine(arm), T = look.top;
    shadedTube(ctx, line, AF, AB, far ? env.dark(look.skin, .16) : env.c(look.skin), env.dark(look.skin, far ? .28 : .13), side);
    hand(ctx, arm, far ? env.dark(look.skin, .16) : env.c(look.skin), {size: b * .98, ...hands[key]});
    if (T.sleeve > 0) shadedTube(ctx, line, scaleStops(AF, 1, T.loose ?? .5), scaleStops(AB, 1, T.loose ?? .5), far ? env.dark(T.color, .18) : env.c(T.color), env.dark(T.color, far ? .3 : .12), side, {to: T.sleeve, capB: false});
  };
  hooks.behind?.(ctx, J, env, t);
  drawArm(J.armF, true, 'armF'); drawLeg(J.legF, true);
  hooks.back?.(ctx, J, env, t);
  drawLeg(J.legN, false);
  const w = b * (1 + J.turn * .5), belly = look.belly ?? 0, T = look.top, loose = T.loose ?? .5, end = add(J.hip, mul(sub(J.hip, J.waist), T.hem ?? .18));
  const spine = pointLine([J.chest, mid(J.chest, J.waist), J.waist, J.hip, end]);
  // neck
  tube(ctx, pointLine([J.neckTop, J.chest]), [[0, 2.2 * b], [1, 2.8 * b]], [[0, 2.5 * b], [1, 3.4 * b]], env.dark(look.skin, .12), {capA: false});
  if (look.bottom) tube(ctx, pointLine([mid(J.waist, J.hip, .3), J.hip, add(J.hip, [0, 3])]), [[0, 4.6 * w + belly], [1, 4.8 * b + .4]], [[0, 4.4 * w], [1, 5.3 * b + .4]], env.c(look.bottom.color));
  shadedTube(ctx, spine, [[0, 3.9 * w], [.16, 6 * w], [.5, 4.8 * w + belly], [.8, 4.5 * w + belly + loose], [1, 4.9 * w + belly * .6 + loose]], [[0, 4 * w], [.16, 5.9 * w], [.52, 4.2 * w], [.85, 4.9 * w + loose], [1, 5.2 * w + loose]], env.c(T.color), env.dark(T.color, .12), side);
  hooks.torso?.(ctx, J, env, t);
  head(ctx, J, look, env, {t, ...face});
  hooks.collar?.(ctx, J, env, t);
  drawArm(J.armN, false, 'armN');
  hooks.over?.(ctx, J, env, t);
}
/** Place a figure: x, y is the ground point, h its height in world units, facing 1 or -1. */
export function stand(ctx, {x, y, h, facing = 1, rot = 0}, draw) {
  ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot); ctx.scale(h / 100 * facing, h / 100); draw(ctx); ctx.restore();
}
/** Soft contact shadow under a figure or thing. */
export const shadow = (ctx, x, y, w, env, a = .16, k = .16) => oval(ctx, x, y, w, w * k, alpha(env.c('#29453f'), a));

/** One walking or running stride, 0..1 round the loop. */
export function gait(u, {stride = 14, lift = 7, hip = -50.4, bob = 1.2, lean = 4, arms = 24, elbow = 30, run = 0, turn = .3, curve: bend = 3} = {}) {
  const leg = q => { q = ((q % 1) + 1) % 1; const stance = run ? .42 : .6;
    if (q < stance) { const k = q / stance; return {to: [lerp(stride, -stride, k), -3.6 - (k > .75 ? (k - .75) * 4 * 3.4 : 0)], tip: k > .7 ? (k - .7) / .3 * 34 : lerp(-12, 0, clamp(k * 6))}; }
    const k = (q - stance) / (1 - stance); return {to: [lerp(-stride, stride, smooth(k)) , -3.6 - Math.sin(k * Math.PI) * lift - (1 - k) * 3], tip: lerp(38, -14, smooth(k))}; };
  const s = Math.cos(u * TAU);
  return {hip: [0, hip + Math.cos(u * TAU * 2) * bob - run * Math.max(0, -Math.cos(u * TAU * 2 + .6)) * 3], lean, curve: bend, head: -lean * .5, turn,
    legN: leg(u), legF: leg(u + .5), armN: {a: -s * arms + 2, b: -s * arms + elbow}, armF: {a: s * arms + 2, b: s * arms + elbow}};
}
