// Write how every bone turns and moves, in every lift over the whole rep, for bake/skin.py to fit the skin to.
// Run from the folder of the bake: node <repository>/design/form-figure-engine/tools/poses.mjs [build]
// It reads build/anatomy.json there and writes build/poses.json and build/poses.f32.
// esbuild is found from the working directory or from ESBUILD (a path to its package folder).
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const STEPS = 48;
const engine = fileURLToPath(new URL('../../../apps/form/src/features/shared/figure3d', import.meta.url)), dir = resolve(process.argv[2] ?? 'build');
const { buildSync } = createRequire(join(process.cwd(), 'x.js'))(process.env.ESBUILD ? resolve(process.env.ESBUILD) : 'esbuild');
const contents = ['body', 'exercise', 'exercises/index', 'math', 'track'].map(n => `export * from './${n}';`).join('');
const code = buildSync({ stdin: { contents, resolveDir: engine, loader: 'ts' }, bundle: true, write: false, logLevel: 'error', format: 'esm', target: 'es2022' }).outputFiles[0].text;
const { createBody, parseExercise, EXERCISE_FILES, inv, mul, rotate, sub, compileTrack, sampleTrack, STRIDE } = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);

const header = JSON.parse(readFileSync(join(dir, 'anatomy.json'), 'utf8')), body = createBody(header), ids = Object.keys(EXERCISE_FILES), out = [];
for (const id of ids) {
  const parsed = parseExercise(EXERCISE_FILES[id]);
  if (!parsed.ok) throw new Error(`${id}: ${parsed.errors.join(' ')}`);
  const track = compileTrack(body, parsed.exercise), row = new Float32Array(track.row);
  for (let i = 0; i < STEPS; i += 1) {
    sampleTrack(track, i / STEPS, row);
    header.bind.forEach((bind, k) => {
      const now = [...row.subarray(k * STRIDE, k * STRIDE + 7)], turn = mul(now.slice(0, 4), inv(bind.slice(3, 7)));
      const axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(a => rotate(turn, a));
      for (let r = 0; r < 3; r += 1) for (let c = 0; c < 3; c += 1) out.push(axes[c][r]);
      out.push(...sub(now.slice(4), rotate(turn, bind.slice(0, 3))));
    });
  }
}
writeFileSync(join(dir, 'poses.f32'), new Uint8Array(new Float32Array(out).buffer));
writeFileSync(join(dir, 'poses.json'), JSON.stringify({ ids, N: STEPS, bones: body.names, rest: body.names.map(n => body.rest[n]) }));
console.log(ids.length, 'lifts,', STEPS, 'poses each,', body.names.length, 'bones');
