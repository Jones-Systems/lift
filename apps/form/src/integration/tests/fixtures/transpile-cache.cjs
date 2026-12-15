'use strict';

// Process-wide cache of deterministic TypeScript transpile output only.
// Module execution (`new Function(...)` with per-test mocks and module caches) stays isolated per caller.
const cache = new Map();

function transpile(ts, file, source, compilerOptions, reportDiagnostics) {
  const optionKeys = Object.keys(compilerOptions ?? {}).sort();
  const optionsKey = JSON.stringify(optionKeys.map(key => [key, compilerOptions[key]]));
  const key = `${file}\0${optionsKey}\0${reportDiagnostics}`;
  const entry = cache.get(key);
  if (entry !== undefined && entry.source === source) {
    return entry.result;
  }
  const result = ts.transpileModule(source, { fileName: file, compilerOptions, reportDiagnostics });
  cache.set(key, { source, result });
  return result;
}

function transpileCached(ts, file, source, compilerOptions) {
  return transpile(ts, file, source, compilerOptions, false).outputText;
}

function transpileCachedWithDiagnostics(ts, file, source, compilerOptions) {
  return transpile(ts, file, source, compilerOptions, true);
}

module.exports = { transpileCached, transpileCachedWithDiagnostics };
