// node build/guess.mjs : writes guess.json, our figure's joints at each stored level. The camera solver starts from it, and
// check.py uses it as a body whose true pose is known. Run it again after the phase rule in lib.mjs changes.
import { writeFileSync } from 'node:fs';
import { EXERCISES, LEVELS, motion, progress } from '../lib.mjs';

const ORDER = ['shoulder', 'elbow', 'wrist', 'knuckle', 'hip', 'knee', 'ankle', 'heel', 'toe', 'ear'], level = [[1, 0, 0], [0, 1, 0]], out = {};
for (const id of Object.keys(EXERCISES)) {
  const m = motion(EXERCISES[id], 240);
  out[id] = [m.out, m.back].flatMap((frames) => {
    const p = progress(id, frames, level);
    return Array.from({ length: LEVELS }, (_, k) => {
      const { marks } = frames[p.reduce((b, x, i) => (Math.abs(x - k / 10) < Math.abs(p[b] - k / 10) ? i : b), 0)];
      return [...ORDER.map((n) => marks[n][0]), ...(id === 'reverse-lunge' ? ['knee', 'ankle', 'heel', 'toe'].map((n) => marks[n][1]) : [])].map((q) => q.map((v) => Math.round(v * 1000) / 1000));
    });
  });
}
writeFileSync(new URL('guess.json', import.meta.url), JSON.stringify(out));
