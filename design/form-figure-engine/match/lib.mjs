// Loads the engine and compares its poses with tracked athletes. No dependencies, so it runs with plain Node 24 from
// committed data.
import { registerHooks } from 'node:module';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('../../../apps/form/', import.meta.url), engine = new URL('src/features/shared/figure3d/', root);
// The engine is TypeScript written for a bundler: its imports have no file endings and it imports JSON directly.
registerHooks({
  resolve(name, context, next) {
    if (/^\.\.?\//.test(name) && context.parentURL?.startsWith(engine.href) && !/\.\w+$/.test(name)) {
      const file = new URL(`${name}.ts`, context.parentURL);
      return next(existsSync(file) ? file.href : new URL(`${name}/index.ts`, context.parentURL).href, context);
    }
    return next(name, context);
  },
  load(url, context, next) {
    if (url.startsWith(engine.href) && url.endsWith('.json')) return { format: 'module', shortCircuit: true, source: `export default ${readFileSync(fileURLToPath(url), 'utf8')}` };
    return next(url, url.startsWith(engine.href) ? { ...context, format: 'module-typescript' } : context);
  },
});
const part = (name) => import(new URL(`${name}.ts`, engine).href);
const [{ createBody }, { parseExercise }, { createClip, phaseAt }, { at, measure }, { EXERCISE_FILES }] = await Promise.all(['body', 'exercise', 'motion', 'solve', 'exercises/index'].map(part));
export const body = createBody(JSON.parse(readFileSync(new URL('assets/figure/anatomy.json', root), 'utf8')));
export const EXERCISES = EXERCISE_FILES;
export { measure };

/**
 * Places on the figure that a pose tracker marks on a person: the bone that carries each one, and where it lies on the
 * resting body (left side). Ears, heel and toe tip are read off the model's skin.
 */
const REST = body.rest, knuckles = ['i1L', 'm1L', 'r1L', 'l1L'].map((n) => REST[n]);
/**
 * A tracker does not mark the exact centre of a joint. These are its steady habits in metres (across, up, forward on the
 * resting body), measured by running it on pictures of this figure: see build/marks.py. They keep to within a centimetre
 * from lift to lift. Without them the score would ask for wrists and a head bent 5 to 8 degrees too far.
 */
const HABIT = {
  shoulder: [-0.001, 0.005, 0.013], elbow: [0.001, 0.001, -0.002], wrist: [0.002, -0.007, -0.002], knuckle: [-0.007, 0.003, 0.003], hip: [0.013, 0.013, 0.005],
  knee: [-0.001, 0.018, 0.003], ankle: [0.006, 0.012, -0.001], heel: [0.012, 0.019, 0.016], toe: [-0.027, 0.008, -0.01], ear: [-0.009, -0.009, 0.019],
};
export const MARKS = Object.fromEntries(Object.entries({
  shoulder: ['hum', REST.humL], elbow: ['ulna', REST.ulnaL], wrist: ['hand', REST.handL], knuckle: ['hand', [0, 1, 2].map((k) => knuckles.reduce((s, p) => s + p[k] / 4, 0))],
  hip: ['fem', REST.femL], knee: ['tib', REST.tibL], ankle: ['foot', REST.footL], heel: ['foot', [0.158, 0.02, -0.092]], toe: ['toe', [0.247, 0.016, 0.125]], ear: ['head', [0.088, 1.565, 0.027]],
}).map(([name, [bone, p]]) => [name, [bone, p.map((x, k) => x + HABIT[name][k])]]));
export const JOINTS = Object.keys(MARKS);
export const SIDES = ['L', 'R'];

/** From, to. A middle point is the average of left and right. */
export const LIMBS = {
  upperArm: ['shoulder', 'elbow'], forearm: ['elbow', 'wrist'], hand: ['wrist', 'knuckle'], trunk: ['hip', 'shoulder', true], thigh: ['hip', 'knee'], shin: ['knee', 'ankle'], neck: ['shoulder', 'ear', true],
};
/** The hand is short and the neck is loose in real lifters, so neither may drown out an arm or the trunk. */
export const WEIGHT = { upperArm: 1, forearm: 1, hand: 0.5, trunk: 1, thigh: 1, shin: 0.75, neck: 0.5 };

/** What shows how far a rep has gone: height of the first joint above the second. */
export const DRIVER = {
  'back-squat': ['hip', 'ankle'], 'bench-press': ['wrist', 'shoulder'], 'bent-over-row': ['wrist', 'ankle'], 'biceps-curl': ['wrist', 'elbow'], 'calf-raise': ['hip', 'toe'], 'deadlift': ['shoulder', 'ankle'],
  'lateral-raise': ['wrist', 'shoulder'], 'overhead-press': ['wrist', 'shoulder'], 'pull-up': ['shoulder', 'wrist'], 'push-up': ['shoulder', 'wrist'], 'reverse-lunge': ['hip', 'heel'], 'romanian-deadlift': ['shoulder', 'ankle'],
};

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = (a) => Math.hypot(...a), unit = (a) => { const l = len(a) || 1; return a.map((x) => x / l); }, dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
const mid = (a, b) => a.map((x, i) => (x + b[i]) / 2), RAD = Math.PI / 180;

/** Every tracked place on the figure, for both sides, in metres. */
export function marks(bones) {
  const out = {};
  for (const [name, [bone, p]] of Object.entries(MARKS)) out[name] = SIDES.map((S) => at(body, bones, bone + S === 'headL' || bone + S === 'headR' ? 'head' : bone + S, S === 'L' ? p : [-p[0], p[1], p[2]]));
  return out;
}
/** Unit direction of each limb, left then right. */
export function limbs(m) {
  const out = {};
  for (const [name, [a, b, middle]] of Object.entries(LIMBS)) out[name] = middle ? [unit(sub(mid(...m[b]), mid(...m[a])))] : [0, 1].map((s) => unit(sub(m[b][s], m[a][s])));
  return out;
}

/** The whole rep of an exercise, out and back, finely enough that nothing can happen between two samples. */
export function motion(raw, steps = 60) {
  const parsed = parseExercise(raw);
  if (!parsed.ok) throw new Error(`${raw?.id}: ${parsed.errors.join(' ')}`);
  const e = parsed.exercise, clip = createClip(body, e), { start, out, end, back } = e.tempo;
  const run = (from, time) => Array.from({ length: steps + 1 }, (_, i) => {
    const bones = clip.pose(Math.min(0.999999, (from + time * i / steps) / clip.seconds)).bones, m = marks(bones);
    return { marks: m, limbs: limbs(m), angles: { L: measure(body, bones, 'L'), R: measure(body, bones, 'R') } };
  });
  return { id: e.id, exercise: e, out: run(start, out), back: run(start + out + end, back) };
}

/** Rows of the camera that look right and up. Yaw 0 faces the lifter, 90 sees their left side; pitch looks down. */
export function camera({ yaw, pitch, roll = 0 }) {
  const [cy, sy, cp, sp, cr, sr] = [yaw, pitch, roll].flatMap((a) => [Math.cos(a * RAD), Math.sin(a * RAD)]);
  const x = [cy, 0, -sy], y = [-sp * sy, cp, -sp * cy];
  return [x.map((v, i) => cr * v - sr * y[i]), x.map((v, i) => sr * v + cr * y[i])];
}

/** Where a point in space lands in a clip's picture: across and up from its middle, in picture heights. */
export function place(cam, p) {
  const [x, y] = camera(cam), [sy, cy, sp, cp] = [cam.yaw, cam.pitch].flatMap((a) => [Math.sin(a * RAD), Math.cos(a * RAD)]), k = cam.focal / (cam.distance - dot([sy * cp, sp, cy * cp], p));
  return [(dot(x, p) + cam.across) * k, (dot(y, p) + cam.up) * k];
}

export const LEVELS = 11;
/** Reference pictures are stored at eleven even steps of the way out, then eleven of the way back. */
const read = new Map();
export function readReference(id, folder = new URL('reference/', import.meta.url)) {
  const { href } = new URL(`${id}.json`, folder);
  if (!read.has(href)) read.set(href, JSON.parse(readFileSync(fileURLToPath(href), 'utf8')));
  return read.get(href);
}
export const references = () => readdirSync(new URL('reference/', import.meta.url)).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort();

// ---- Comparing ----

export const DEG = 180 / Math.PI;
const BINS = 10, mirror = (d) => [-d[0], d[1], d[2]];
/** Limb vectors are in limb lengths, so the gap between two of them is the chord of the angle that parts them. */
export const chord = (a, b) => 2 * Math.asin(Math.min(1, Math.hypot(a[0] - b[0], a[1] - b[1]) / 2)) * DEG;
export const flat = (R, d) => [dot(R[0], d), dot(R[1], d)];

/**
 * How far along its rep the figure is at each sample, measured as in the clips: by the height the load or body has
 * travelled in this camera. Both ends are pinned to the ends of the rep, so a rep that is too shallow stays wrong.
 */
export function progress(lift, frames, R) {
  const [a, b] = DRIVER[lift], left = lift === 'reverse-lunge';
  const height = (f, n) => (left && n === 'heel' ? dot(R[1], f.marks[n][0]) : (dot(R[1], f.marks[n][0]) + dot(R[1], f.marks[n][1])) / 2);
  const g = frames.map((f) => height(f, a) - height(f, b)), from = g[0], to = g.at(-1);
  let far = 0, share = g.map((v) => (v - from) / (to - from || 1e-9));
  // In a lunge the foot goes back before the hips drop, so the share is the mean of both. Same rule as for the clips.
  if (left) {
    const foot = frames.map((f) => f.marks.ankle[1]), out = dot(sub(foot[0], frames[0].marks.ankle[0]), [0, 0, 1]) > dot(sub(foot.at(-1), frames.at(-1).marks.ankle[0]), [0, 0, 1]), stood = out ? foot[0] : foot.at(-1), all = len(sub(foot[0], foot.at(-1))) || 1e-9;
    share = share.map((v, i) => { const gone = Math.min(1, len(sub(foot[i], stood)) / all); return (Math.max(0, Math.min(1, v)) + (out ? gone : 1 - gone)) / 2; });
  }
  return share.map((v, i) => (far = i === share.length - 1 ? 1 : Math.max(far, Math.min(1, v))));
}
/** A body that leaps over part of the rep, or never moves, is held to every moment it skipped, in the pose it had. */
function whole(samples) {
  return samples.flatMap((s, i) => {
    const gap = i + 1 < samples.length ? samples[i + 1].p - s.p : 0, n = gap > 0.05 ? Math.ceil(gap / 0.025) : 1;
    return Array.from({ length: n }, (_, k) => (k ? { ...s, p: s.p + gap * k / n } : s));
  });
}

/** Reads a stored row of eleven levels between its points. Returns null where the athlete could not be seen. */
function readRow(row, seen, side, base, p) {
  const f = Math.min(9.999, Math.max(0, p * 10)), i = Math.floor(f), w = f - i, u = base + i, sa = seen[u][side], sb = seen[u + 1][side];
  if (!(w < 0.5 ? sa : sb)) return null;
  const a = sa ? row[u][side] : row[u + 1][side], b = sb ? row[u + 1][side] : a;
  return { v: [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w], w: w < 0.5 ? sa : sb };
}

/** How sure a clip can be of an athlete's bone lengths. Each limb may be this much longer or shorter than solved. */
const SLACK = 0.06;

/**
 * Compares a moving body with one athlete, limb by limb. `moving` gives, per way (0 out, 1 back), a list of { p, limbs }
 * from start to end of that way. Every sample counts, so a glitch between two levels cannot hide.
 * A limb gets one length for all views and the whole rep. That cannot excuse a wrong direction, but without it a bone
 * length that is 5% out would read as a limb that points 3 degrees wrong.
 */
function compare(moving, views) {
  const pairs = Object.fromEntries(Object.keys(LIMBS).map((n) => [n, []]));
  views.forEach((view, i) => {
    const R = camera(view.camera);
    for (const way of [0, 1]) for (const { p, limbs: L } of moving(way, R)) {
      const bin = way * BINS + Math.min(BINS - 1, Math.floor(p * BINS));
      for (const [n, ref] of Object.entries(view.limbs)) L[n].forEach((d, side) => {
        const r = d && readRow(ref.at, ref.seen, side, way * LEVELS, p);
        if (r) pairs[n].push({ view: i, bin, f: flat(R, d), v: r.v, w: r.w });
      });
    }
  });
  return views.map((_, i) => Object.fromEntries(Object.entries(pairs).map(([n, all]) => {
    const fv = all.reduce((s, o) => s + o.w * (o.f[0] * o.v[0] + o.f[1] * o.v[1]), 0), vv = all.reduce((s, o) => s + o.w * (o.v[0] ** 2 + o.v[1] ** 2), 0);
    const size = Math.max(1 - SLACK, Math.min(1 + SLACK, fv / (vv || 1))), cells = Array.from({ length: 2 * BINS }, () => [0, 0]);
    for (const o of all) if (o.view === i) { cells[o.bin][0] += o.w * chord(o.f, [o.v[0] * size, o.v[1] * size]) ** 2; cells[o.bin][1] += o.w; }
    const seen = cells.filter((c) => c[1] > 0);
    return [n, seen.length < 2 * BINS * 0.25 ? null : { error: Math.sqrt(seen.reduce((s, c) => s + c[0] / c[1], 0) / seen.length), cells: cells.map((c) => (c[1] ? Math.sqrt(c[0] / c[1]) : null)) }];
  })));
}

const rms = (list) => { const v = list.filter((x) => x != null); return v.length ? Math.sqrt(v.reduce((s, x) => s + x * x, 0) / v.length) : null; };
const mean = (list) => { const v = list.filter((x) => x != null); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null; };
/** One number for a set of limb errors. Squares are averaged, so one bad limb is not hidden by six good ones. */
export function total(errors) {
  let s = 0, w = 0;
  for (const [n, k] of Object.entries(WEIGHT)) if (errors[n] != null) { s += k * errors[n] ** 2; w += k; }
  return w ? Math.sqrt(s / w) : null;
}
function athlete(moving, a) {
  const views = compare(moving, a.views), limb = {}, cells = {};
  for (const n of Object.keys(LIMBS)) {
    const got = views.map((v) => v[n]).filter(Boolean);
    limb[n] = rms(got.map((g) => g.error));
    cells[n] = Array.from({ length: 2 * BINS }, (_, k) => rms(got.map((g) => g.cells[k])));
  }
  return { id: a.id, holdout: !!a.holdout, total: total(limb), limbs: limb, cells };
}

/**
 * The direction in space that best explains what several cameras saw of one limb: a small search over the sphere.
 * Right limbs count as mirrored left ones. A picture taken from the front looks the same whether a hand is ahead of the
 * elbow or behind it, so `hint` (the athletes' own solved bodies) has a small say, enough to settle that and no more.
 * `sure` is how firmly the pictures alone fix the answer in its weakest direction.
 */
const HINT = 0.03;
function direction(seenBy, hint) {
  if (!seenBy.length) return null;
  const cost = (d) => seenBy.reduce((s, o) => { const f = flat(o.R, o.flip ? mirror(d) : d); return s + o.w * ((f[0] - o.v[0]) ** 2 + (f[1] - o.v[1]) ** 2); }, HINT * hint.reduce((s, x, i) => s + (d[i] - x) ** 2, 0));
  let best = null;
  for (const start of [hint, [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
    let d = start, c = cost(d), H;
    for (let i = 0; i < 25; i += 1) {
      const a = unit(Math.abs(d[1]) < 0.9 ? [d[2], 0, -d[0]] : [0, d[2], -d[1]]), b = [d[1] * a[2] - d[2] * a[1], d[2] * a[0] - d[0] * a[2], d[0] * a[1] - d[1] * a[0]];
      const toHint = d.map((x, q) => x - hint[q]);
      H = [HINT, 0, HINT]; const g = [HINT * dot(a, toHint), HINT * dot(b, toHint)];
      for (const o of seenBy) {
        const m = (x) => flat(o.R, o.flip ? mirror(x) : x), fa = m(a), fb = m(b), f = m(d), r = [f[0] - o.v[0], f[1] - o.v[1]];
        H[0] += o.w * dot(fa, fa); H[1] += o.w * dot(fa, fb); H[2] += o.w * dot(fb, fb); g[0] += o.w * dot(fa, r); g[1] += o.w * dot(fb, r);
      }
      const det = H[0] * H[2] - H[1] ** 2 + 1e-9;
      let s = [-(H[2] * g[0] - H[1] * g[1]) / det, -(H[0] * g[1] - H[1] * g[0]) / det], l = Math.hypot(...s), k = Math.min(1, 0.5 / (l || 1)), n = d, cn = c;
      for (let j = 0; j < 6; j += 1, k /= 2) { n = unit(d.map((x, q) => x + k * (s[0] * a[q] + s[1] * b[q]))); cn = cost(n); if (cn <= c) break; }
      if (cn > c || c - cn < 1e-10) break;
      d = n; c = cn;
    }
    if (!best || c < best.c - 1e-9) best = { d, c, H };
  }
  const [p, q, r] = [best.H[0] - HINT, best.H[1], best.H[2] - HINT], low = (p + r) / 2 - Math.sqrt(((p - r) / 2) ** 2 + q * q);
  return { d: best.d, sure: low };
}

/** The average athlete, as limb directions at each stored level, left then right. */
export function average(lift, athletes) {
  const lunge = lift === 'reverse-lunge', out = {};
  for (const n of Object.keys(LIMBS)) {
    const single = LIMBS[n][2], split = lunge && (n === 'thigh' || n === 'shin');
    out[n] = Array.from({ length: 2 * LEVELS }, (_, k) => {
      const see = [[], []], hint = [0, 1].map((s) => unit(athletes.reduce((h, a) => { const x = a.solid[n][k]; return h.map((v, q) => v + (split || single ? x[single ? 0 : s] : unit(x[0].map((y, i) => y + mirror(x[1])[i])))[q]); }, [0, 0, 0])));
      for (const a of athletes) for (const v of a.views) for (let s = 0; s < (single ? 1 : 2); s += 1) {
        const w = v.limbs[n].seen[k][s];
        if (w) see[split ? s : 0].push({ R: camera(v.camera), v: v.limbs[n].at[k][s], w: w / a.views.length, flip: s === 1 && !split });
      }
      if (single) for (const o of [...see[0]]) see[0].push({ ...o, flip: true });       // a middle limb has no sideways lean
      const L = direction(see[0], hint[0]), r = split ? direction(see[1], hint[1]) : L && { d: mirror(L.d), sure: L.sure };
      return single ? [L] : [L, r];
    });
  }
  return out;
}
const SURE = 0.25;
const asMotion = (avg) => (way) => Array.from({ length: LEVELS }, (_, i) => ({ p: i / 10, limbs: Object.fromEntries(Object.entries(avg).map(([n, rows]) => [n, rows[way * LEVELS + i].map((x) => (x && x.sure > SURE ? x.d : null))])) }));
/** The average athlete at sixty steps each way, like the figure. */
const smoothMotion = (avg) => (way) => Array.from({ length: 61 }, (_, j) => {
  const f = Math.min(9.999, j / 6), i = Math.floor(f), w = f - i;
  return { p: j / 60, limbs: Object.fromEntries(Object.entries(avg).map(([n, rows]) => [n, rows[way * LEVELS + i].map((x, s) => { const y = rows[way * LEVELS + i + 1][s]; return x && y ? unit(x.d.map((v, q) => v + (y.d[q] - v) * w)) : null; })])) };
});
const levelsOf = (rows, way) => rows.slice(way * LEVELS, (way + 1) * LEVELS);

/** What the measuring alone gets wrong, in degrees (build/check.py). Stands in where too few views show a limb to tell a spread. */
const NOISE = 4;
const floors = new WeakMap();
/** What does not depend on our figure: the average athlete, and how far each athlete is from the average of the others. */
function floor(ref) {
  if (floors.has(ref)) return floors.get(ref);
  const { lift } = ref, tuning = ref.athletes.filter((a) => !a.holdout), avg = average(lift, tuning);
  // An average of only a few is itself off, by a known share, which is taken out so that the floor is not set too high.
  const others = ref.athletes.map((a) => {
    const rest = tuning.filter((b) => b.id !== a.id), k = Math.sqrt(rest.length / (rest.length + 1));
    if (!rest.length) return null;
    const o = athlete(asMotion(average(lift, rest)), a);
    return { ...o, total: o.total == null ? null : o.total * k, limbs: Object.fromEntries(Object.entries(o.limbs).map(([n, v]) => [n, v == null ? null : v * k])) };
  });
  const got = { avg, others, best: gather(tuning.map((a) => athlete(smoothMotion(avg), a))) };
  floors.set(ref, got);
  return got;
}
const gather = (list) => ({ total: mean(list.map((a) => a.total)), limbs: Object.fromEntries(Object.keys(LIMBS).map((n) => [n, mean(list.map((a) => a.limbs[n]))])) });

/**
 * Scores one exercise against its reference. Give a changed copy of the exercise file to try it out.
 * `spoil(limbs, { way, p })` bends the body on purpose, to test the score. `ideal` scores the average of the tuning
 * athletes in place of our figure.
 */
export function score(raw, ref = readReference(raw.id), { spoil = null, ideal = false } = {}) {
  const m = motion(raw), lift = ref.lift, { avg, others, best } = floor(ref), held = ref.athletes.filter((a) => a.holdout);
  const ways = [m.out, m.back];
  // The way back is measured from its own start, the bottom or top of the rep.
  const plain = ideal ? smoothMotion(avg) : (way, R) => { const p = progress(lift, ways[way], R); return whole(ways[way].map((f, i) => ({ p: p[i], limbs: f.limbs }))); };
  const moving = spoil ? (way, R) => plain(way, R).map(({ p, limbs: L }) => ({ p, limbs: spoil(L, { way, p }) })) : plain;
  const each = ref.athletes.map((a) => athlete(moving, a));
  const pick = (list, hold) => list.filter((a) => a && a.holdout === hold);
  const now = gather(pick(each, false)), spread = gather(others.filter(Boolean)), hold = held.length ? gather(pick(each, true)) : null;
  const excess = Object.fromEntries(Object.keys(LIMBS).map((n) => [n, now.limbs[n] == null ? null : Math.sqrt(Math.max(0, now.limbs[n] ** 2 - (spread.limbs[n] ?? NOISE) ** 2))]));
  const phase = Array.from({ length: 2 * BINS }, (_, k) => total(Object.fromEntries(Object.keys(LIMBS).map((n) => [n, mean(pick(each, false).map((a) => a.cells[n][k]))]))));
  return { lift, total: now.total, best: best.total, spread: spread.total, excess: total(excess), within: total(excess) < 2, holdout: hold?.total ?? null, limbs: now.limbs, limbSpread: spread.limbs, limbExcess: excess, holdoutLimbs: hold?.limbs ?? null, phase,
    athletes: each.map((a, i) => ({ id: a.id, holdout: a.holdout, total: a.total, others: others[i]?.total ?? null, limbs: a.limbs })), changes: changes(m, avg, each.filter((a) => !a.holdout), ref), joints: joints(m, avg) };
}

const AXES = { 'bench-press': [['out', 'in'], ['up', 'down'], ['toward the feet', 'toward the head']], 'push-up': [['out', 'in'], ['up', 'down'], ['toward the head', 'toward the feet']] };
const WORDS = { upperArm: 'elbow', forearm: 'wrist', hand: 'knuckles', trunk: 'shoulders', thigh: 'knee', shin: 'ankle', neck: 'head' };
/** Where the figure is furthest from the average athlete, and which way each limb's far end should move. */
function changes(m, avg, each, ref) {
  const list = [], axes = AXES[ref.lift] ?? [['out', 'in'], ['up', 'down'], ['forward', 'back']], lunge = ref.lift === 'reverse-lunge';
  const ways = [m.out, m.back].map((frames) => { const p = progress(ref.lift, frames, [[1, 0, 0], [0, 1, 0]]); return (level) => frames[p.reduce((b, x, i) => (Math.abs(x - level) < Math.abs(p[b] - level) ? i : b), 0)]; });
  for (const [n, rows] of Object.entries(avg)) for (let side = 0; side < (lunge && (n === 'thigh' || n === 'shin') ? 2 : 1); side += 1) {
    const gaps = [];
    for (const way of [0, 1]) levelsOf(rows, way).forEach((row, i) => {
      const t = row[side];
      if (!t || t.sure < SURE) return;
      const level = i / 10, d = ways[way](level).limbs[n][side], k = side ? -1 : 1;
      gaps.push({ way, level, turn: Math.acos(Math.max(-1, Math.min(1, dot(d, t.d)))) * DEG, move: [(t.d[0] - d[0]) * k, t.d[1] - d[1], t.d[2] - d[2]].map((x) => x * DEG) });
    });
    if (!gaps.length) continue;
    const worst = gaps.reduce((a, b) => (b.turn > a.turn ? b : a)), usual = [0, 1, 2].map((k) => mean(gaps.map((g) => g.move[k])));
    const say = (v) => v.map((x, k) => [Math.abs(x), `${Math.round(Math.abs(x))}° ${axes[k][x > 0 ? 0 : 1]}`]).filter(([x]) => x >= 4).sort((a, b) => b[0] - a[0]).map(([, s]) => s).join(', ') || 'no steady way';
    list.push({ limb: n, side: lunge && (n === 'thigh' || n === 'shin') ? ['front', 'rear'][side] : null, end: WORDS[n], mean: mean(gaps.map((g) => g.turn)), usual, usually: say(usual), worst: { way: worst.way ? 'back' : 'out', level: worst.level, turn: worst.turn, move: worst.move, say: say(worst.move) } });
  }
  return list.sort((a, b) => b.mean * WEIGHT[b.limb] - a.mean * WEIGHT[a.limb]);
}

/** Joint angles of the figure and of the average athlete at the start, middle and end of the way out, in degrees. */
function joints(m, avg) {
  const pairs = { elbow: ['upperArm', 'forearm', 1], wrist: ['forearm', 'hand', 1], armToTrunk: ['trunk', 'upperArm', -1], hip: ['trunk', 'thigh', -1], knee: ['thigh', 'shin', 1] };
  const bend = (a, b, k) => Math.acos(Math.max(-1, Math.min(1, dot(a, b) * k))) * DEG;
  const lean = (d) => Math.acos(Math.max(-1, Math.min(1, d[1]))) * DEG;
  const R = [[1, 0, 0], [0, 1, 0]], p = progress(m.id, m.out, R), frame = (l) => m.out[p.reduce((b, x, i) => (Math.abs(x - l) < Math.abs(p[b] - l) ? i : b), 0)].limbs;
  const out = {};
  for (const [name, [a, b, k]] of Object.entries(pairs)) out[name] = [0, 0.5, 1].map((l) => {
    const f = frame(l), x = avg[a][l * 10][0], y = avg[b][l * 10][0];
    return { figure: bend(f[a][0], f[b][0], k), athletes: x && y && x.sure > SURE && y.sure > SURE ? bend(x.d, y.d, k) : null };
  });
  out.trunkFromUpright = [0, 0.5, 1].map((l) => ({ figure: lean(frame(l).trunk[0]), athletes: avg.trunk[l * 10][0] ? lean(avg.trunk[l * 10][0].d) : null }));
  return out;
}
