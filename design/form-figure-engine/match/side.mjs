// ESBUILD=<esbuild package folder> node design/form-figure-engine/match/side.mjs <scratch folder> [lift ...] [--athlete id,id] [--file changed-exercise.json] [--out folder]
//     [--bare] writes our figure alone, one file per moment with its true joints, for build/marks.py to track
// Puts our figure beside real frames at six matched moments, seen by the same camera, one picture per lift. The frames
// come from the clips in the scratch folder and the pictures stay there: neither may be committed.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { camera, chord, EXERCISES, flat, LEVELS, LIMBS, MARKS, motion, place, progress, readReference, references } from './lib.mjs';

const args = process.argv.slice(2), take = (flag) => { const i = args.indexOf(flag); return i < 0 ? null : args.splice(i, 2)[1]; };
const bareAt = args.indexOf('--bare'), bare = bareAt >= 0 && !!args.splice(bareAt, 1);
const only = take('--athlete')?.split(','), file = take('--file'), outTo = take('--out'), scratch = resolve(args.shift() ?? ''), raw = file && JSON.parse(readFileSync(file, 'utf8'));
const lifts = raw ? [raw.id] : args.length ? args : references(), out = resolve(outTo ?? join(scratch, 'side')), frames = join(out, 'frames');
const root = fileURLToPath(new URL('../../../', import.meta.url)), clips = JSON.parse(readFileSync(new URL('build/clips.json', import.meta.url), 'utf8'));
mkdirSync(frames, { recursive: true });

// Out: start, 30, 60, 80 and 100 percent. Back: half way.
const MOMENTS = [0, 3, 6, 8, 10, 16], WORD = (k) => (k === 0 ? 'start' : k === 10 ? 'far end' : k < 11 ? `${k * 10}% out` : `${(21 - k) * 10}%, coming back`);
const jobs = lifts.map((lift) => {
  const ref = readReference(lift), m = motion(raw ?? EXERCISES[lift]), ways = [m.out, m.back], tempo = m.exercise.tempo;
  // Two camera angles that differ, so an arm hidden in one can be seen in the other.
  const all = ref.athletes.flatMap((a) => a.views.map((v) => ({ a, v }))).filter(({ a, v }) => !only || only.includes(a.id) || only.includes(v.shot));
  const seen = ({ v }) => ['upperArm', 'forearm', 'thigh'].reduce((s, n) => s + MOMENTS.reduce((q, k) => q + v.limbs[n].seen[k][0] + v.limbs[n].seen[k][1], 0), 0) * 4, rank = [...all].sort((a, b) => seen(b) - seen(a));
  const turn = (a, b) => Math.abs(((a.v.camera.yaw - b.v.camera.yaw + 540) % 360) - 180), pair = only ? rank : [rank[0], rank.slice(1).sort((a, b) => Math.min(60, turn(b, rank[0])) + seen(b) / 4 - Math.min(60, turn(a, rank[0])) - seen(a) / 4)[0]].filter(Boolean);
  const rows = pair.map(({ a, v }) => {
    const R = camera(v.camera), p = ways.map((w) => progress(lift, w, R)), clip = clips[lift].flatMap((g) => g.views).find((x) => x.shot === v.shot).clip;
    const source = readdirSync(join(scratch, 'clips')).find((f) => f.startsWith(`${clip}.`) && /\.(mp4|webm)$/.test(f));
    const cells = MOMENTS.map((k) => {
      const way = k < LEVELS ? 0 : 1, level = way ? (k - LEVELS) / 10 : k / 10, i = p[way].reduce((b, x, j) => (Math.abs(x - level) < Math.abs(p[way][b] - level) ? j : b), 0), f = ways[way][i];
      const time = v.picture.times[k], name = `${v.shot.replace('/', '-')}-${Math.round(time * 1000)}.jpg`;
      if (!bare && time != null && !existsSync(join(frames, name))) execFileSync('ffmpeg', ['-v', 'error', '-threads', '2', '-ss', String(Math.max(0, time - 0.004)), '-i', join(scratch, 'clips', source), '-frames:v', '1', '-q:v', '2', '-y', join(frames, name)]);
      const real = {}, ours = {}, asked = {}, errors = [];
      for (const [n, [from, to, middle]] of Object.entries(LIMBS)) for (let s = 0; s < 2; s += 1) {
        const J = v.picture.joints, ok = Math.min(v.picture.seen[from][k][s], v.picture.seen[to][k][s]) > 0.1, a2 = J[from][k][s], b2 = J[to][k][s], id = `${n}${s}`;
        ours[id] = [place(v.camera, f.marks[from][s]), place(v.camera, f.marks[to][s])];
        if (time == null || !ok) continue;
        real[id] = [a2, b2];
        const t = middle ? 0 : s, d = flat(R, f.limbs[n][t]), at = v.limbs[n].at[k][t];
        if (middle) continue;
        const long = Math.hypot(...at), size = long > 0.2 ? Math.hypot(b2[0] - a2[0], b2[1] - a2[1]) / long : 0;
        if (size) asked[id] = [a2, [a2[0] + d[0] * size, a2[1] + d[1] * size]];
      }
      for (const n of Object.keys(LIMBS)) { const L = v.limbs[n], e = L.at[k].map((at, s) => (L.seen[k][s] ? chord(flat(R, f.limbs[n][s]), at) : null)).filter((x) => x != null); if (e.length) errors.push([n, Math.max(...e)]); }
      const t = (way ? tempo.start + tempo.out + tempo.end + tempo.back * i / (ways[1].length - 1) : tempo.start + tempo.out * i / (ways[0].length - 1));
      return { way, i, frame: time == null || bare ? null : name, marks: bare ? Object.fromEntries(Object.entries(f.marks).map(([n, p2]) => [n, p2.map((q) => place(v.camera, q))])) : null, t, word: WORD(k), real, ours, asked, errors: errors.sort((x, y) => y[1] - x[1]).slice(0, 3) };
    });
    return { id: a.id, shot: v.shot, title: a.title, holdout: !!a.holdout, camera: v.camera, aspect: v.picture.aspect, mirror: v.picture.mirror, cells };
  });
  return { lift, bare, raw: raw ?? EXERCISES[lift], rows };
});

const { build } = createRequire(join(process.cwd(), 'x.js'))(process.env.ESBUILD ? resolve(process.env.ESBUILD) : 'esbuild');
const bundle = await build({ entryPoints: [fileURLToPath(new URL('side.ts', import.meta.url))], bundle: true, format: 'iife', target: 'es2022', write: false, plugins: [{ name: 'lens', setup(b) {
  // The viewer has one fixed lens. Real clips do not, so this copy of it takes the lens of each clip.
  b.onLoad({ filter: /view\/renderer\.ts$/ }, ({ path }) => { const code = readFileSync(path, 'utf8'), changed = code.replaceAll('fov = FOV', 'fov = (globalThis as any).LENS'); if (code === changed) throw new Error('The viewer no longer sets its lens with "fov = FOV"'); return { contents: changed, loader: 'ts' }; });
} }] });
const files = { '/side.js': ['text/javascript', bundle.outputFiles[0].contents], '/': ['text/html', '<!doctype html><meta charset=utf-8><body><script src=side.js></script>'], '/jobs.json': ['application/json', JSON.stringify(jobs)] };
let left = bare ? jobs.reduce((s, j) => s + j.rows.reduce((q, r) => q + r.cells.length, 0), 0) : jobs.length, finish;
const each = () => jobs.flatMap((j) => { const m = motion(j.raw); return j.rows.flatMap((r) => r.cells.map((c) => Object.fromEntries(Object.entries([m.out, m.back][c.way][c.i].marks).map(([n, two]) => [n, two.map((q) => place(r.camera, q))])))); });
// For build/marks.py: how each joint would move in the picture if its marker sat a little further along each axis.
const base = bare && each(), shifted = bare && [0, 1, 2].map((k) => { const move = (by) => { for (const m of Object.values(MARKS)) m[1][k] += by; }; move(0.01); const got = each(); move(-0.01); return got; });
const slopes = (at) => Object.fromEntries(Object.entries(base[at]).map(([n, two]) => [n, two.map((q, s) => [0, 1].map((r) => shifted.map((d) => (d[at][n][s][r] - q[r]) * 100)))]));
if (bare) writeFileSync(join(out, 'bare.json'), JSON.stringify(jobs.flatMap((j) => j.rows.flatMap((r) => r.cells.map((c, i) => ({ file: `${j.lift}_${r.shot.replace('/', '-')}_${i}.jpg`, aspect: r.aspect, camera: r.camera, marks: c.marks, lift: j.lift })))).map((c, i) => ({ ...c, slopes: slopes(i) }))));
const done = new Promise((r) => { finish = r; });
const server = createServer((req, res) => {
  const path = decodeURIComponent(req.url.split('?')[0]);
  if (req.method === 'POST') {
    const parts = []; req.on('data', (d) => parts.push(d)); req.on('end', () => {
      res.end(); const data = Buffer.concat(parts);
      if (path === '/error') { console.error(data.toString()); finish(1); return; }
      const to = join(out, `${path.slice(1).replace(/[^\w-]/g, '')}${raw ? '-changed' : ''}.jpg`); writeFileSync(to, data); console.log(to); left -= 1; if (!left) finish(0);
    }); return;
  }
  const known = files[path], asset = /^\/figure\.(json|bin)$/.test(path) ? join(root, 'apps/form/assets/figure', path) : /^\/frames\/[\w-]+\.jpg$/.test(path) ? join(out, path) : null;
  if (known) { res.setHeader('content-type', known[0]); res.end(known[1]); } else if (asset && existsSync(asset)) res.end(readFileSync(asset)); else { res.statusCode = 404; res.end(); }
});
await new Promise((r) => { server.listen(0, '127.0.0.1', r); });
const profile = mkdtempSync(join(out, 'chrome-'));
const chrome = spawn(process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--use-angle=metal', '--no-first-run', '--disable-background-networking', '--disable-component-update', '--password-store=basic', '--use-mock-keychain', `--user-data-dir=${profile}`, `http://127.0.0.1:${server.address().port}/`], { stdio: 'ignore' });
const timer = setTimeout(() => { console.error('The page did not finish in 100 seconds'); finish(2); }, 100000), code = await done;
clearTimeout(timer); chrome.kill('SIGKILL'); await new Promise((r) => { chrome.once('exit', r); setTimeout(r, 2000); });
try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { console.error(`Could not remove ${profile}`); }
process.exit(code);
