// Bundle the viewer into one folder of static files.
// Run from the repository root: node design/form-figure-engine/tools/build.mjs <out dir>
// esbuild is found from the working directory or from ESBUILD (a path to its package folder).
import { copyFileSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const out = resolve(process.argv[2] ?? join(root, '.scratch/figure-viewer'));
const { buildSync } = createRequire(join(process.cwd(), 'x.js'))(process.env.ESBUILD ? resolve(process.env.ESBUILD) : 'esbuild');
const view = join(root, 'design/form-figure-engine/view'), asset = join(root, 'apps/form/assets/figure');

mkdirSync(out, { recursive: true });
for (const name of ['app', 'shot']) {
  buildSync({ entryPoints: [join(view, `${name}.ts`)], bundle: true, minify: name === 'app', format: 'iife', target: 'es2022', outfile: join(out, `${name}.js`) });
}
copyFileSync(join(view, 'index.html'), join(out, 'index.html'));
for (const name of ['anatomy.json', 'anatomy.bin']) copyFileSync(join(asset, name), join(out, name));
writeFileSync(join(out, 'shot.html'), '<!doctype html><meta charset=utf-8><style>*{margin:0}canvas{display:block}</style><canvas></canvas><script src=shot.js></script>\n');
console.log(out, 'app.js', statSync(join(out, 'app.js')).size, 'bytes');
