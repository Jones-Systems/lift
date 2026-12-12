'use strict';

// Process-wide cache of deterministic TypeScript transpile output only.
// Module execution (`new Function(...)` with per-test mocks and module caches) stays isolated per caller.
const cache = new Map();

function transpileCached(ts, file, source, compilerOptions) {
  const key = `${file}\0${JSON.stringify(compilerOptions ?? null)}`;
  const entry = cache.get(key);
  if (entry !== undefined && entry.source === source) {
    return entry.code;
  }
  const code = ts.transpileModule(source, { fileName: file, compilerOptions }).outputText;
  cache.set(key, { source, code });
  return code;
}

module.exports = { transpileCached };
