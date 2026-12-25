// Compiles the engine in memory for its tests. It has no imports outside its own folder, and this loader keeps it that way.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { dirname, join, resolve } = require('node:path');
const ts = require('typescript');
const { transpileCached } = require('../../../../integration/tests/fixtures/transpile-cache.cjs');

const root = join(__dirname, '..');
const modules = new Map();
function load(file) {
  if (file.endsWith('.json')) return JSON.parse(readFileSync(file, 'utf8'));
  if (modules.has(file)) return modules.get(file).exports;
  const mod = { exports: {} };
  modules.set(file, mod);
  const code = transpileCached(ts, file, readFileSync(file, 'utf8'), { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true });
  new Function('require', 'module', 'exports', code)(name => {
    const target = resolve(dirname(file), name);
    assert.ok(name.startsWith('.') && target.startsWith(root), `the engine must stay free of outside imports: ${name}`);
    return load(target.endsWith('.json') ? target : `${target}.ts`);
  }, mod, mod.exports);
  return mod.exports;
}
const part = name => load(join(root, `${name}.ts`));
module.exports = { load, part, root };
