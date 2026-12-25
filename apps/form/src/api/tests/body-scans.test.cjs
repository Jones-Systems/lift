const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), ts = require('typescript');
const { transpileCached } = require('../../integration/tests/fixtures/transpile-cache.cjs');
const { newerReply } = require('../../integration/tests/fixtures/newer-server.cjs');
const root = path.resolve(__dirname, '../..'), cache = new Map();
function load(relative) {
  const file = path.resolve(root, relative);
  assert.ok(file.startsWith(root + path.sep));
  if (cache.has(file)) return cache.get(file).exports;
  const module = { exports: {} }; cache.set(file, module);
  const code = transpileCached(ts, file, fs.readFileSync(file, 'utf8'), {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
  });
  new Function('require', 'module', 'exports', code)(name => {
    assert.ok(name.startsWith('.'));
    return load(path.relative(root, path.resolve(path.dirname(file), name + '.ts')));
  }, module, module.exports);
  return module.exports;
}
const { createBodyScanStore, decodeSavedBodyScan } = load('api/bodyScans.ts');
const { ApiError } = load('api/transport.ts');

const range = (value, low, high) => ({ value, low, high });
const input = () => ({
  schema: 'form.body-scan/v1', method: 'projected_2d_v1', confidence: 'medium', minimumConfidence: 0.8, disagreement: 0.03,
  ranges: { torsoToLeg: range(0.615, 0.55, 0.68), shoulderToHip: range(1.5, 1.31, 1.69),
    upperArmToForearm: range(1.1, 0.96, 1.24), armSpanToHeight: range(1.01, 0.88, 1.14) },
  femurToTibiaRatio: 1.2,
  capture: { motion: 'measured', maxTiltDeg: 1.2, shortEdgePx: 3024, lensType: 'rear_wide', zoomFactor: 1, visionRevision: 1 },
  consentedAt: '2026-12-15T10:00:00.000Z',
});
const lengths = (changes = {}) => ({
  method: 'height_scaled_pose_v1', heightCm: 178, armSpan: { cm: 181.4, errorCm: 3.1 }, hipToAnkle: { cm: 84.2, errorCm: 1.9 },
  rounds: 2, shotsPerView: 10, depth: 'none', correction: { version: 'pose-2026-12', testedOn: 'public_data' }, ...changes,
});
const saved = (changes = {}) => ({ ...input(), id: '0b6f8a2e-1c1d-4c55-9f00-000000000001', createdAt: '2026-12-15T10:00:01.000Z', ...changes });
function fixture(respond) {
  const calls = [], state = { current: true };
  const store = createBodyScanStore(async (...args) => { calls.push(args); return respond(...args); }, () => state.current, 'account-1');
  return { calls, state, store };
}

test('save, latest, list and delete use the exact derived-only contract and keys', async () => {
  const f = fixture(async (url, method) => {
    if (method === 'POST') return saved();
    if (method === 'DELETE') return { deleted: true, id: saved().id };
    return url.endsWith('/latest') ? { scan: saved() } : { items: [saved(), saved({ id: 'second' })] };
  });
  const value = input();
  assert.equal((await f.store.save(value, 'intent-1')).id, saved().id);
  assert.deepEqual(f.calls[0], ['/v1/body/scans', 'POST', value, 'intent-1']);
  assert.equal((await f.store.latest()).ranges.torsoToLeg.low, 0.55);
  assert.equal((await f.store.list()).length, 2);
  await f.store.remove(saved().id, 'intent-2');
  assert.deepEqual(f.calls.slice(1).map(call => call.slice(0, 2)), [
    ['/v1/body/scans/latest', 'GET'], ['/v1/body/scans', 'GET'], [`/v1/body/scans/${saved().id}`, 'DELETE']]);
  assert.equal(f.calls[3][3], 'intent-2');
  assert.equal(/photo|image|joint|frame|pixel/i.test(JSON.stringify(f.calls)), false);
});

test('latest proportions expose the normalized critique input with structural notes', async () => {
  const f = fixture(async () => ({ scan: saved() }));
  const proportions = await f.store.latestProportions();
  assert.equal(proportions.schema, 'form.body-proportions/v1');
  assert.deepEqual(proportions.torsoToLegRange, { low: 0.55, high: 0.68 });
  assert.equal(proportions.torsoToLegMidpoint, 0.615);
  assert.equal(proportions.femurToTibiaRatio, 1.2);
  assert.deepEqual(proportions.structuralNotes.map(note => note.expectation), ['more_hip_travel']);
  assert.equal(await fixture(async () => ({ scan: null })).store.latestProportions(), null);
});

test('responses from another sign-in are refused, and writes after a switch report an unknown effect', async () => {
  let release;
  const f = fixture(() => new Promise(resolve => { release = resolve; }));
  const pending = f.store.save(input(), 'intent-1');
  f.state.current = false;
  release(saved());
  await assert.rejects(pending, error => error instanceof ApiError && error.code === 'session_changed' && error.originalEffectUnknown === true);
  await assert.rejects(f.store.latest(), { code: 'session_changed' });
  assert.equal(f.calls.length, 1);
});

test('a newer server’s extra fields are ignored and never kept', async () => {
  assert.deepEqual(decodeSavedBodyScan(newerReply(saved())), saved());
  const f = fixture(async (path, method) => newerReply(method === 'DELETE' ? { deleted: true, id: saved().id }
    : path.endsWith('/latest') ? { scan: saved() } : { items: [saved()] }));
  assert.deepEqual(await f.store.latest(), saved()); assert.deepEqual(await f.store.list(), [saved()]);
  await f.store.remove(saved().id, 'intent');
});

test('a reply about another account or scan is refused', async () => {
  const foreign = saved({ accountId: 'account-2' });
  for (const [reply, run] of [[{ scan: foreign }, s => s.latest()], [{ items: [saved(), foreign] }, s => s.list()], [{ items: [], accountId: 'account-2' }, s => s.list()],
    [foreign, s => s.save(input(), 'intent')], [{ deleted: true, id: 'other' }, s => s.remove(saved().id, 'intent')],
    [{ deleted: true, id: saved().id, accountId: 'account-2' }, s => s.remove(saved().id, 'intent')]])
    await assert.rejects(run(fixture(async () => reply).store), { code: 'invalid_response' });
  assert.deepEqual(await fixture(async () => ({ scan: saved({ accountId: 'account-1' }), accountId: 'account-1' })).store.latest(), saved());
});

test('a scan is saved only when the reply holds the scan that was sent', async () => {
  const other = { ...input().ranges, torsoToLeg: range(0.7, 0.6, 0.8) };
  for (const reply of [saved({ femurToTibiaRatio: 1.3 }), saved({ ranges: other }), saved({ confidence: 'high' }), saved({ capture: { ...input().capture, maxTiltDeg: 2 } }),
    saved({ consentedAt: '2026-12-14T10:00:00.000Z' }), saved({ deleted: true })])
    await assert.rejects(fixture(async () => reply).store.save(input(), 'intent'), { code: 'invalid_response' });
  assert.deepEqual(await fixture(async () => newerReply(saved())).store.save(input(), 'intent'), saved());
  // A scan that was deleted is never shown as a saved one.
  for (const [reply, run] of [[{ scan: saved({ deleted: true }) }, s => s.latest()], [{ items: [saved({ deleted: true })] }, s => s.list()]])
    await assert.rejects(run(fixture(async () => reply).store), { code: 'invalid_response' });
});

test('lengths are saved and read back, and a reply that changes or drops them is refused', async () => {
  const sent = { ...input(), minimumConfidence: 0.43, disagreement: 0.053, lengths: lengths() };
  const reply = changes => saved({ ...sent, ...changes });
  assert.deepEqual(await fixture(async () => reply()).store.save(sent, 'intent'), reply());
  assert.deepEqual(decodeSavedBodyScan(newerReply(reply())), reply());
  assert.equal('lengths' in decodeSavedBodyScan(saved()), false);
  assert.ok(Object.isFrozen(decodeSavedBodyScan(reply()).lengths.armSpan));
  for (const changed of [undefined, lengths({ heightCm: 180 }), lengths({ armSpan: undefined }), lengths({ armSpan: { cm: 182, errorCm: 3.1 } })])
    await assert.rejects(fixture(async () => reply({ lengths: changed })).store.save(sent, 'intent'), { code: 'invalid_response' });
});

test('malformed server results are rejected rather than displayed', () => {
  const incomplete = saved(); delete incomplete.consentedAt;
  for (const value of [
    incomplete, { ...saved(), ranges: { ...input().ranges, torsoToLeg: range(0.7, 0.55, 0.68) } },
    saved({ disagreement: 0.101 }), saved({ confidence: 'low' }), saved({ schema: 'other' }),
    saved({ capture: { ...input().capture, zoomFactor: 2 } }), saved({ capture: { ...input().capture, motion: 'unavailable' } }),
    ...[{ armSpan: undefined, hipToAnkle: undefined }, { armSpan: { cm: 99, errorCm: 3 } }, { armSpan: { cm: 180, errorCm: 0 } },
      { armSpan: { cm: 180 } }, { insideLeg: { cm: 131, errorCm: 2 } }, { heightCm: '178' }, { rounds: 4 }, { shotsPerView: 1.5 },
      { depth: 'guess' }, { method: 'other' }, { correction: { version: 'v1', testedOn: 'nobody' } }].map(changes => saved({ lengths: lengths(changes) })),
    saved({ lengths: null }), saved({ id: '../other' }), saved({ createdAt: 'yesterday' }), saved({ femurToTibiaRatio: -1 }),
  ]) assert.throws(() => decodeSavedBodyScan(value), { code: 'invalid_response' });
  assert.equal(decodeSavedBodyScan(saved()).id, saved().id);
  assert.ok(Object.isFrozen(decodeSavedBodyScan(saved()).ranges));
});

test('deleting an unsafe identifier is refused before dispatch', async () => {
  const f = fixture(async () => ({ deleted: true, id: 'x' }));
  await assert.rejects(f.store.remove('../x', 'intent'), { code: 'body_scan_invalid_input' });
  assert.equal(f.calls.length, 0);
});
