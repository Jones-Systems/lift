// Bundle the viewer into one folder of static files.
// Run from the repository root: node design/form-figure-engine/tools/build.mjs <out dir>
// esbuild is found from the working directory or from ESBUILD (a path to its package folder).
import { copyFileSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const out = resolve(process.argv[2] ?? join(root, '.scratch/figure-viewer'));
const { buildSync } = createRequire(join(process.cwd(), 'x.js'))(process.env.ESBUILD ? resolve(process.env.ESBUILD) : 'esbuild');
const view = join(root, 'design/form-figure-engine/view'), bodies = join(root, 'design/form-figure-engine/bodies'), asset = join(root, 'apps/form/assets/figure');

mkdirSync(out, { recursive: true });
for (const name of ['app', 'shot']) {
  buildSync({ entryPoints: [join(view, `${name}.ts`)], bundle: true, minify: name === 'app', format: 'iife', target: 'es2022', outfile: join(out, `${name}.js`) });
}
buildSync({ entryPoints: [join(bodies, 'page.ts')], bundle: true, minify: true, format: 'iife', target: 'es2022', outfile: join(out, 'bodies.js') });
copyFileSync(join(view, 'index.html'), join(out, 'index.html')); copyFileSync(join(bodies, 'page.html'), join(out, 'bodies.html'));
for (const name of ['figure.json', 'figure.bin']) copyFileSync(join(asset, name), join(out, name));
writeFileSync(join(out, 'shot.html'), '<!doctype html><meta charset=utf-8><style>*{margin:0}canvas{display:block}</style><canvas></canvas><script src=shot.js></script>\n');
console.log(out, 'app.js', statSync(join(out, 'app.js')).size, 'bytes');

// One file per look with everything inside, for places that cannot serve files next to the page.
const page = readFileSync(join(view, 'index.html'), 'utf8'), code = readFileSync(join(out, 'app.js'), 'utf8').replaceAll('</script', '<\\/script');
const packed = `window.FIGURE={header:${readFileSync(join(asset, 'figure.json'), 'utf8')},data:"${gzipSync(readFileSync(join(asset, 'figure.bin')), { level: 9 }).toString('base64')}"}`;
for (const [name, body, set] of [['full', '', ''], ['live-chart', ' class="live"', 'window.LOOK="chart";'], ['live-evening', ' class="live"', 'window.LOOK="evening";']]) {
  writeFileSync(join(out, `${name}.html`), (set ? page.replace('min(66svh,680px)', '560px') : page).replace('<body>', `<body${body}>`).replace('<script src="app.js"></script>', () => `<script>${set}${packed}</script><script>${code}</script>`));
}
