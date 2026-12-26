// Loads the real capture and scan sources for tests. Only files under src/body may be reached.
const { readFileSync } = require('node:fs');
const { dirname, join, resolve, sep } = require('node:path');
const ts = require('typescript');
const { transpileCached } = require('../../../integration/tests/fixtures/transpile-cache.cjs');

const root = join(__dirname, '../..');
const modules = new Map();
function load(name, from = join(root, 'capture')) {
  const filename = `${resolve(from, name)}.ts`;
  if (!filename.startsWith(join(root, 'capture') + sep) && !filename.startsWith(join(root, 'scan') + sep)) {
    throw new Error(`Unexpected import: ${name}`);
  }
  if (modules.has(filename)) return modules.get(filename);
  const code = transpileCached(ts, filename, readFileSync(filename, 'utf8'), {
    target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS,
  });
  const mod = { exports: {} };
  modules.set(filename, mod.exports);
  new Function('require', 'module', 'exports', code)(next => load(next, dirname(filename)), mod, mod.exports);
  return mod.exports;
}
module.exports = { load };
