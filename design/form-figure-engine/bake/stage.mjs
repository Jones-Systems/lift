// Stage the existing engine tests against a packed figure without replacing any files in the checkout.
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expandFigure, readFigure } from '../view/asset.ts';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const dir = 'apps/form/assets/figure', base = join(root, dir), packed = join(base, 'female');
const bytes = (path) => Uint8Array.from(readFileSync(path)).buffer;
const header = JSON.parse(readFileSync(join(packed, 'figure.json'), 'utf8'));
const bin = expandFigure(header, bytes(join(packed, 'figure.bin')), bytes(join(base, 'figure.bin')));
readFigure(header, bin);

if (!process.argv[2]) throw new Error('Give a new directory for the tests');
const dest = resolve(process.argv[2]), assets = join(dest, dir);
mkdirSync(dest);
for (const path of ['apps/form/src/features/shared/figure3d', 'apps/form/src/integration/tests/fixtures/transpile-cache.cjs', 'design/form-figure-engine/view']) {
  cpSync(join(root, path), join(dest, path), { recursive: true });
}
mkdirSync(assets, { recursive: true });
cpSync(join(packed, 'anatomy.json'), join(assets, 'anatomy.json'));
writeFileSync(join(assets, 'figure.json'), JSON.stringify(header));
writeFileSync(join(assets, 'figure.bin'), new Uint8Array(bin));
