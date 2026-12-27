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
const { AssessmentConflict, createMovementAssessmentStore, decodeMovementAssessment, decodeMovementCapabilities, matchesAssessment } = load('api/movementAssessments.ts');
const { ApiError } = load('api/transport.ts');

test('the packaged app has the same approved movement claims as the API', () => {
  const app = fs.readFileSync(path.join(root, 'pose/approvedClaims.ts'), 'utf8');
  const api = fs.readFileSync(path.join(root, '../../../services/api/src/movement-assessments/approvedClaims.ts'), 'utf8');
  assert.equal(app.slice(app.indexOf('\n') + 1), api);
});

const id = '0b6f8a2e-1c1d-4c55-9f00-000000000001';
const calibrated = { cameraView: 'side', fps: 30, trackerMode: 'pose_and_plate', plateCalibrated: true, plateDiameterMm: 450,
  protocolFingerprint: 'side-30-plate-450-v1' };
const uncalibrated = { cameraView: 'side', fps: 30, trackerMode: 'pose_only', plateCalibrated: false, plateDiameterMm: null,
  protocolFingerprint: 'side-30-pose-v1' };
const rep = (repIndex, changes = {}) => ({ repIndex, bottomKneeAngleDeg: 78, bottomThighAngleDeg: -4, torsoLeanDeg: 38, eccentricSec: 2.1,
  pauseSec: 0.3, concentricSec: 1.1, horizontalDriftPct: 2.4, horizontalDriftCm: 3.1, meanVelocityMs: 0.52, status: 'pass', ...changes });
const input = (changes = {}) => ({
  schemaVersion: 1, exerciseKind: 'squat', exerciseLabel: 'High-bar squat', workoutSessionId: 'session-1', exerciseOccurrenceId: 'occurrence-1',
  setId: 'set-1', setRevision: 2, bodyScanId: id, captureMode: 'post_clip', captureProtocol: calibrated,
  summary: { repCount: 2, validFrameRatio: 0.96, avgBottomKneeAngleDeg: 78, avgBottomThighAngleDeg: -4, avgTorsoLeanDeg: 38,
    avgEccentricSec: 2.1, avgConcentricSec: 1.1, maxHorizontalDriftPct: 3.2, maxHorizontalDriftCm: 4.1, meanConcentricVelocityMs: 0.52,
    velocityLossPct: 6 },
  reps: [rep(1), rep(2, { status: 'warn' })],
  barPathSummary: [{ x: 0.5, y: 0.1, phase: 'eccentric', repIndex: 1 }, { x: 0.5, y: 0.9, phase: 'concentric', repIndex: 2 }],
  critique: { strengths: ['Consistent depth'], issues: [{ code: 'knee_cave', severity: 'medium', title: 'Knees cave in', cue: 'Push the knees out.', reps: [2] }],
    proportionAdjusted: true },
  capability: { depthConsistency: 80, tempoControl: null, barPathEfficiency: 75, romScore: 88, overallScore: 72 },
  ...changes,
});
const saved = (changes = {}) => ({ ...input(), id, accountId: 'a1b2c3d4-0000-4000-8000-000000000002', createdAt: '2026-12-15T10:00:01.000Z', ...changes });
const trend = (latest, changes = {}) => ({ status: 'trend', sampleCount: 4, latest, baseline: latest - 5, deltaFromBaseline: 5, recentDelta: 4,
  direction: 'up', assessment: 'improving', ...changes });
const fault = (code) => ({ code, title: code, severity: 'medium', occurrences: 2, lastSeenAt: '2026-12-15T10:00:00.000Z' });
const cohort = (changes = {}) => ({
  protocolFingerprint: 'side-30-plate-450-v1', isCurrent: true, cameraView: 'side', trackerMode: 'pose_and_plate', plateCalibrated: true,
  plateDiameterMm: 450, fps: 30, assessmentCount: 4, captureModes: { post_clip: 3, live: 1 },
  firstAt: '2026-12-01T10:00:00.000Z', lastAt: '2026-12-15T10:00:00.000Z', latestAssessmentId: id,
  metrics: { overallScore: trend(78), depthConsistency: trend(76), tempoControl: trend(60, { assessment: 'steady', direction: 'flat' }),
    barPathEfficiency: { status: 'no_data', sampleCount: 0, latest: null, baseline: null, deltaFromBaseline: null, recentDelta: null, direction: null, assessment: null },
    avgEccentricSec: trend(3.5, { assessment: 'unrated' }), maxHorizontalDriftPct: trend(3, { direction: 'down' }) },
  velocity: trend(0.58, { assessment: 'unrated' }),
  faults: { counts: { recurring: 1, resolved: 1, new: 0 }, recurring: [fault('torso_lean')], resolved: [fault('heel_rise')], new: [] },
  ...changes,
});
const capabilities = (changes = {}) => ({
  schema: 'form.movement-capabilities/v1', generatedAt: '2026-12-15T12:00:00.000Z', window: { assessmentCount: 4, limit: 500, truncated: false },
  exercises: [{ exerciseKind: 'squat', assessmentCount: 4, latestAt: '2026-12-15T10:00:00.000Z',
    comparability: { status: 'single_protocol', currentProtocolFingerprint: 'side-30-plate-450-v1', comparableAssessmentCount: 4, excludedAssessmentCount: 0 },
    cohorts: [cohort()] }],
  ...changes,
});
function fixture(respond) {
  const calls = [], state = { current: true };
  const store = createMovementAssessmentStore(async (...args) => { calls.push(args); return respond(...args); }, () => state.current, saved().accountId);
  return { calls, state, store };
}

test('save, list, get, delete and capabilities use the exact contract, paths and keys', async () => {
  const f = fixture(async (url, method) => {
    if (method === 'POST') return saved();
    if (method === 'DELETE') return { deleted: true, id };
    if (url.startsWith('/v1/movement-assessments/capabilities')) return capabilities();
    if (url === `/v1/movement-assessments/${id}?include=unscored`) return saved();
    return { items: [saved(), saved({ id: 'second' })] };
  });
  const value = input();
  assert.equal((await f.store.saveMovementAssessment(value, 'intent-1')).id, id);
  assert.deepEqual(f.calls[0], ['/v1/movement-assessments?include=review', 'POST', value, 'intent-1']);
  assert.equal((await f.store.listMovementAssessments()).items.length, 2);
  assert.equal((await f.store.listMovementAssessments({ exerciseKind: 'squat', workoutSessionId: 'session-1', limit: 10 })).items.length, 2);
  assert.equal((await f.store.getMovementAssessment(id)).captureProtocol.protocolFingerprint, 'side-30-plate-450-v1');
  await f.store.deleteMovementAssessment(id, 'intent-2');
  assert.equal((await f.store.getMovementCapabilities({ exerciseKind: 'squat' })).exercises[0].cohorts[0].metrics.overallScore.latest, 78);
  await f.store.getMovementCapabilities();
  assert.deepEqual(f.calls.slice(1).map(call => call.slice(0, 2)), [
    ['/v1/movement-assessments?include=unscored', 'GET'],
    ['/v1/movement-assessments?exerciseKind=squat&workoutSessionId=session-1&limit=10&include=unscored', 'GET'],
    [`/v1/movement-assessments/${id}?include=unscored`, 'GET'], [`/v1/movement-assessments/${id}`, 'DELETE'],
    ['/v1/movement-assessments/capabilities?exerciseKind=squat', 'GET'], ['/v1/movement-assessments/capabilities', 'GET']]);
  assert.equal(f.calls[4][3], 'intent-2');
});

test('reopening a press retains the full count and both angles, and all three must match the save receipt', async () => {
  const press = input({ exerciseKind: 'overhead_press', summary: { ...input().summary, repCount: 50,
    totalRepCount: 53, avgBottomElbowAngleDeg: 90 }, reps: [rep(1, { bottomElbowAngleDeg: 0 }), rep(50, { bottomElbowAngleDeg: 180 })] });
  const result = saved(press);
  const f = fixture(async () => result);
  assert.deepEqual(await f.store.saveMovementAssessment(press, 'press'), result);
  assert.deepEqual(await f.store.getMovementAssessment(id), result);
  for (const change of [{ summary: { ...press.summary, totalRepCount: 52 } }, { summary: { ...press.summary, avgBottomElbowAngleDeg: 89 } },
    { reps: [rep(1), press.reps[1]] }]) {
    const other = fixture(async () => ({ ...result, ...change }));
    await assert.rejects(other.store.saveMovementAssessment(press, 'press'), { code: 'invalid_response' });
    await assert.rejects(other.store.deleteMovementAssessment(id, 'delete'), { code: 'invalid_response' });
    assert.equal(other.calls.length, 1);
  }
});

test('null angles are omitted, invalid angles and inconsistent counts are refused', async () => {
  const press = input({ exerciseKind: 'bench_press' });
  const nullable = { ...press, summary: { ...press.summary, avgBottomElbowAngleDeg: null },
    reps: [rep(1, { bottomElbowAngleDeg: null }), press.reps[1]] };
  assert.deepEqual(decodeMovementAssessment(saved(nullable)), saved(press));
  const f = fixture(async () => saved(press));
  await f.store.saveMovementAssessment(nullable, 'nulls');
  assert.deepEqual(f.calls[0][2], press);
  for (const angle of [-0.01, 180.01, '90', Infinity, NaN]) {
    assert.throws(() => decodeMovementAssessment(saved({ ...press, reps: [rep(1, { bottomElbowAngleDeg: angle })] })), { code: 'invalid_response' });
    assert.throws(() => decodeMovementAssessment(saved({ ...press, summary: { ...press.summary, avgBottomElbowAngleDeg: angle } })), { code: 'invalid_response' });
  }
  for (const [repCount, totalRepCount] of [[49, 51], [50, 50], [50, 51.5], [50, null], [50, '52'], [50, Number.MAX_SAFE_INTEGER + 1]]) {
    assert.throws(() => decodeMovementAssessment(saved({ summary: { ...press.summary, repCount, totalRepCount } })), { code: 'invalid_response' });
  }
});

test('an older server refusing the review query can still list and open saved checks', async () => {
  const f = fixture(async url => {
    if (url.includes('include=')) throw new ApiError(422, 'movement_assessment_invalid_input', 'Refused.');
    return url.endsWith(id) ? saved() : { items: [saved()] };
  });
  assert.deepEqual((await f.store.listMovementAssessments({ limit: 1 })).items, [saved()]);
  assert.deepEqual(await f.store.getMovementAssessment(id), saved());
  assert.deepEqual(f.calls.map(call => call[0]), ['/v1/movement-assessments?limit=1&include=unscored', '/v1/movement-assessments?limit=1&include=review', '/v1/movement-assessments?limit=1',
    `/v1/movement-assessments/${id}?include=unscored`, `/v1/movement-assessments/${id}?include=review`, `/v1/movement-assessments/${id}`]);
});

test('the shape of the clip is saved, and a server that does not know it yet still saves the check', async () => {
  const landscape = { ...calibrated, aspectRatio: 1.7778 };
  const f = fixture(async (url, method, body) => saved({ captureProtocol: body.captureProtocol }));
  assert.equal((await f.store.saveMovementAssessment(input({ captureProtocol: landscape }), 'intent-1')).captureProtocol.aspectRatio, 1.7778);
  assert.equal(f.calls.length, 1);

  // An older server refuses unknown fields before it keeps anything, so the same command is sent once more without it.
  const refused = () => new ApiError(422, 'movement_assessment_invalid_input', 'Refused.');
  const older = fixture(async (url, method, body) => {
    if ('aspectRatio' in body.captureProtocol) throw refused();
    return saved({ captureProtocol: body.captureProtocol });
  });
  const record = await older.store.saveMovementAssessment(input({ captureProtocol: landscape }), 'intent-2');
  assert.equal(Object.hasOwn(record.captureProtocol, 'aspectRatio'), false);
  assert.deepEqual(older.calls, [
    ['/v1/movement-assessments?include=review', 'POST', input({ captureProtocol: landscape }), 'intent-2'],
    ['/v1/movement-assessments?include=review', 'POST', input(), 'intent-2']]);

  // Nothing else is sent twice: a check that is refused anyway, one without the shape, or an unknown result.
  for (const [captureProtocol, error, calls] of [[landscape, refused(), 2], [calibrated, refused(), 1],
    [landscape, new ApiError(422, 'movement_assessment_uncalibrated_metric', 'Refused.'), 1],
    [landscape, new ApiError(409, 'movement_assessment_capacity', 'Full.'), 1],
    [landscape, new ApiError(0, 'network_unavailable', 'Unknown.', true), 1]]) {
    const other = fixture(async () => { throw error; });
    await assert.rejects(other.store.saveMovementAssessment(input({ captureProtocol }), 'intent-3'), { code: error.code });
    assert.equal(other.calls.length, calls, error.code);
  }
  for (const aspectRatio of [0, 20, null, '1.7778']) {
    assert.throws(() => decodeMovementAssessment(saved({ captureProtocol: { ...calibrated, aspectRatio } })), { code: 'invalid_response' });
  }
});

test('raw media and unsafe requests are refused before dispatch', async () => {
  const f = fixture(async () => saved());
  for (const changes of [{ video: 'x' }, { frames: [] }, { photo: 'x' }, { rawMedia: {} }, { blob: 'x' }, { dataUrl: 'x' }, { videoBase64: 'x' },
    { captureProtocol: { ...calibrated, frameUri: 'x' } }, { exerciseLabel: 'data:image/png;base64,AAAA' },
    { critique: { strengths: ['x'.repeat(300)], issues: [], proportionAdjusted: false } }]) {
    await assert.rejects(f.store.saveMovementAssessment(input(changes), 'k'), { code: 'movement_assessment_media_forbidden' }, JSON.stringify(changes).slice(0, 60));
  }
  // validFrameRatio is a number, not frame content.
  await f.store.saveMovementAssessment(input(), 'ok');
  assert.equal(f.calls.length, 1);
  await assert.rejects(f.store.getMovementAssessment('../x'), { code: 'movement_assessment_invalid_input' });
  await assert.rejects(f.store.getMovementAssessment('capabilities'), { code: 'movement_assessment_invalid_input' });
  await assert.rejects(f.store.deleteMovementAssessment('../x', 'k'), { code: 'movement_assessment_invalid_input' });
  await assert.rejects(f.store.listMovementAssessments({ limit: 0 }), { code: 'movement_assessment_invalid_input' });
  await assert.rejects(f.store.listMovementAssessments({ limit: 201 }), { code: 'movement_assessment_invalid_input' });
  await assert.rejects(f.store.listMovementAssessments({ exerciseKind: 'curl' }), { code: 'movement_assessment_invalid_input' });
  await assert.rejects(f.store.getMovementCapabilities({ exerciseKind: 'curl' }), { code: 'movement_assessment_invalid_input' });
  assert.equal(f.calls.length, 1);
});

test('responses from another sign-in are refused, and writes after a switch report an unknown effect', async () => {
  let release;
  const f = fixture(() => new Promise(resolve => { release = resolve; }));
  const pending = f.store.saveMovementAssessment(input(), 'intent-1');
  f.state.current = false;
  release(saved());
  await assert.rejects(pending, error => error instanceof ApiError && error.code === 'session_changed' && error.originalEffectUnknown === true);
  await assert.rejects(f.store.listMovementAssessments(), { code: 'session_changed' });
  await assert.rejects(f.store.getMovementCapabilities(), { code: 'session_changed' });
  assert.equal(f.calls.length, 1);
});

test('saved assessments decode, freeze and keep optional linkage optional', () => {
  const full = decodeMovementAssessment(saved());
  assert.equal(full.setRevision, 2);
  assert.ok(Object.isFrozen(full) && Object.isFrozen(full.reps) && Object.isFrozen(full.captureProtocol));
  const { exerciseLabel, workoutSessionId, exerciseOccurrenceId, setId, setRevision, bodyScanId, barPathSummary, ...bare } = saved();
  const minimal = decodeMovementAssessment(bare);
  assert.equal(minimal.workoutSessionId, undefined);
  assert.equal(Object.hasOwn(minimal, 'barPathSummary'), false);
  assert.ok(exerciseLabel && workoutSessionId && exerciseOccurrenceId && setId && setRevision !== undefined && bodyScanId && barPathSummary);
});

test('a newer server’s extra fields are ignored and never kept', async () => {
  assert.deepEqual(decodeMovementAssessment(newerReply(saved())), decodeMovementAssessment(saved()));
  assert.deepEqual(decodeMovementCapabilities(newerReply(capabilities())), decodeMovementCapabilities(capabilities()));
  const f = fixture(async (path, method) => newerReply(method === 'DELETE' ? { deleted: true, id: saved().id } : { items: [saved()] }));
  assert.deepEqual(await f.store.listMovementAssessments(), { items: [decodeMovementAssessment(saved())] });
  await f.store.deleteMovementAssessment(saved().id, 'intent');
});

test('a reply about another account, workout, set or movement is refused', async () => {
  const refused = (reply, run) => assert.rejects(run(fixture(async () => reply).store), { code: 'invalid_response' }, JSON.stringify(reply).slice(0, 200));
  const other = saved({ accountId: 'a1b2c3d4-0000-4000-8000-000000000009' });
  for (const [reply, run] of [[other, s => s.saveMovementAssessment(input(), 'intent')], [other, s => s.getMovementAssessment(id)],
    [{ items: [saved(), other] }, s => s.listMovementAssessments()], [{ items: [], accountId: other.accountId }, s => s.listMovementAssessments()],
    [capabilities({ accountId: other.accountId }), s => s.getMovementCapabilities()],
    [{ deleted: true, id, accountId: other.accountId }, s => s.deleteMovementAssessment(id, 'intent')]]) await refused(reply, run);
  for (const change of [{ workoutSessionId: 'session-2' }, { exerciseOccurrenceId: 'occurrence-2' }, { setId: 'set-2' }, { setRevision: 9 },
    { bodyScanId: 'scan-2' }, { exerciseKind: 'deadlift' }, { captureMode: 'live' }, { workoutSessionId: undefined }, { deleted: true },
    { summary: { ...input().summary, avgTorsoLeanDeg: 20 } }, { reps: [rep(1), rep(2)] }, { capability: { ...input().capability, overallScore: 73 } },
    { captureProtocol: { ...calibrated, fps: 60 } }])
    await refused(saved(change), s => s.saveMovementAssessment(input(), 'intent'));
  const filters = { exerciseKind: 'squat', workoutSessionId: 'session-1' };
  for (const change of [{ workoutSessionId: 'session-2' }, { workoutSessionId: undefined }, { exerciseKind: 'deadlift' }])
    await refused({ items: [saved(), saved({ id: 'second', ...change })] }, s => s.listMovementAssessments(filters));
  await refused(capabilities(), s => s.getMovementCapabilities({ exerciseKind: 'deadlift' }));
});

for (const [field, change] of [
  ['bar path', value => { value.barPathSummary[0].x = 0.8; }],
  ['severity', value => { value.critique.issues[0].severity = 'high'; }],
  ['fault reps', value => { value.critique.issues[0].reps = [1]; }],
  ['cue', value => { value.critique.issues[0].cue = 'Different cue'; }],
  ['strengths', value => { value.critique.strengths = []; }],
  ['proportion adjustment', value => { value.critique.proportionAdjusted = false; }],
  ['exercise label', value => { value.exerciseLabel = 'Another squat'; }],
]) {
  test(`a fresh save must confirm the submitted ${field}, allowing only trimmed text`, async () => {
    const submitted = input({ exerciseLabel: ' High-bar squat ' });
    submitted.critique.issues[0].title += ' ';
    submitted.critique.issues[0].cue += ' ';
    submitted.critique.strengths[0] += ' ';
    const f = fixture(async () => saved());
    assert.deepEqual(await f.store.saveMovementAssessment(submitted, 'first'), saved());
    const wrong = saved({ id: 'different' });
    change(wrong);
    const other = fixture(async () => wrong);
    await assert.rejects(other.store.saveMovementAssessment(submitted, 'second'), { code: 'invalid_response' });
    await assert.rejects(other.store.deleteMovementAssessment(wrong.id, 'delete'), { code: 'invalid_response' });
    assert.equal(other.calls.length, 1);
  });
}

test('a fresh save cannot claim an already observed ID even with an identical payload', async () => {
  const f = fixture(async (_, method) => method === 'GET' ? { items: [saved()] } : saved());
  const [prior] = (await f.store.listMovementAssessments()).items;
  await assert.rejects(f.store.saveMovementAssessment(input(), 'new'), { code: 'invalid_response' });
  await assert.rejects(f.store.deleteMovementAssessment(id, 'delete', prior), { code: 'invalid_response' });
  assert.equal(f.calls.length, 2);
});

test('one check newer than the app leaves the others readable, and saving, opening and deleting stay strict', async t => {
  t.mock.method(console, 'warn', () => {});
  const later = change => saved({ id: 'later', ...change });
  const { summary, reps, ...reshaped } = later({ schemaVersion: 3 });
  assert.ok(summary && reps);
  const newer = [reshaped, later({ exerciseKind: 'lunge' }), later({ captureMode: 'upload' }), later({ captureProtocol: { ...calibrated, cameraView: 'front' } }),
    later({ reps: [rep(1, { status: 'great' }), rep(2)] }), later({ critique: { ...input().critique, issues: [{ ...input().critique.issues[0], severity: 'urgent' }] } })];
  const list = (items, filters) => fixture(async () => ({ items })).store.listMovementAssessments(filters);
  const known = decodeMovementAssessment(saved()), { setId, exerciseOccurrenceId } = known;
  for (const item of newer) {
    assert.deepEqual(await list([saved(), item, saved({ id: 'second' })]),
      { items: [known, { ...known, id: 'second' }], newer: [{ id: 'later', setId, exerciseOccurrenceId }] }, JSON.stringify(item).slice(0, 200));
    await assert.rejects(fixture(async () => item).store.saveMovementAssessment(input(), 'intent'), { name: 'ApiError', code: 'invalid_response' });
    await assert.rejects(fixture(async () => item).store.getMovementAssessment('later'), { name: 'ApiError', code: 'invalid_response' });
  }
  const refused = (item, filters) => assert.rejects(list([saved(), item], filters), { code: 'invalid_response' }, JSON.stringify(item).slice(0, 200));
  for (const change of [{ id: undefined }, { accountId: undefined }, { accountId: 'a1b2c3d4-0000-4000-8000-000000000009' }, { deleted: true }]) await refused({ ...reshaped, ...change });
  await refused({ ...reshaped, workoutSessionId: 'session-2' }, { workoutSessionId: 'session-1' });
  await refused({ ...reshaped, workoutSessionId: undefined }, { workoutSessionId: 'session-1' });
  await refused(newer[1], { exerciseKind: 'squat' });
  for (const broken of [later({ schemaVersion: '2' }), later({ schemaVersion: 0 }), later({ exerciseKind: 7 }), later({ summary: { ...input().summary, repCount: 0 } })]) await refused(broken);
});

test('duplicate check IDs refuse the whole list before a badge or Delete can use them', async t => {
  t.mock.method(console, 'warn', () => {});
  const known = saved(), later = saved({ schemaVersion: 3 });
  for (const items of [[known, later], [later, known], [known, known], [later, later]]) {
    await assert.rejects(fixture(async () => ({ items })).store.listMovementAssessments(), { code: 'invalid_response' });
  }
});

for (const change of [
  { exerciseKind: 'lunge', setId: undefined, setRevision: 0 },
  { exerciseKind: 'lunge', critique: { ...input().critique, issues: [...input().critique.issues, ...input().critique.issues] } },
  { exerciseKind: 'lunge', critique: { ...input().critique, issues: [{ ...input().critique.issues[0], reps: [3] }] } },
  { captureProtocol: { ...calibrated, cameraView: 'front', fps: 0 } },
  { captureProtocol: { ...calibrated, cameraView: 'front' }, captureMode: ' ' },
  { schemaVersion: 3, captureMode: '' }, { exerciseKind: 'lunge', setRevision: -1 },
  { reps: [rep(1, { status: 'great' }), rep(2, { repIndex: 0 })] },
  { exerciseKind: ' ' }, { captureMode: 'two words' }, { schemaVersion: 0, exerciseKind: 'lunge' },
  { schemaVersion: 3, setId: ' ' }, { schemaVersion: 3, exerciseOccurrenceId: 42 }, { schemaVersion: 3, id: 'bad:id' }]) {
  test(`damaged check is not a newer check: ${JSON.stringify(change)}`, async t => {
    t.mock.method(console, 'warn', () => {});
    const store = fixture(async () => ({ items: [saved(change)] })).store;
    await assert.rejects(store.listMovementAssessments({ workoutSessionId: 'session-1' }), { code: 'invalid_response' });
  });
}

test('a failed page restricts all changed, unreadable and duplicate IDs without resolving an older dispute', async t => {
  t.mock.method(console, 'warn', () => {});
  const check = (id, changes) => saved({ id, ...changes });
  let items = [check('changed'), check('broken'), check('future'), check('duplicate'), check('disputed', { schemaVersion: 3 })];
  const f = fixture(async (_, method) => method === 'DELETE' ? { deleted: true, id: 'changed' } : { items });
  await f.store.listMovementAssessments();
  items = [check('broken', { captureMode: '' }), check('changed', { setRevision: 3 }), check('duplicate'),
    check('future', { schemaVersion: 3 }), check('duplicate'), check('disputed')];
  await assert.rejects(f.store.listMovementAssessments(), { code: 'invalid_response' });
  for (const key of ['changed', 'broken', 'future', 'duplicate', 'disputed']) {
    await assert.rejects(f.store.deleteMovementAssessment(key, 'blocked'), { code: 'invalid_response' }, key);
  }
  assert.equal(f.calls.length, 2);
  items = [check('changed', { setRevision: 3 })];
  const [verified] = (await f.store.listMovementAssessments()).items;
  await f.store.deleteMovementAssessment('changed', 'verified', verified);
  assert.equal(f.calls.at(-1)[1], 'DELETE');
});

for (const [reason, failed] of [
  ['a replacement at row 201', { items: [saved(), ...Array.from({ length: 199 }, (_, n) => saved({ id: `other-${n}` })), saved({ schemaVersion: 3 })] }],
  ['an echoed workout filter', { workoutSessionId: 'session-1', items: [saved({ schemaVersion: 3 })] }],
  ['an invalid envelope with identical duplicates', { accountId: 'other', items: [saved(), saved()] }],
  ['an invalid envelope with a changed record', { deleted: true, items: [saved({ setRevision: 3 })] }],
]) {
  test(`a rejected page with ${reason} revokes the cached Delete before dispatch`, async () => {
    let page = { items: [saved()] };
    const f = fixture(async (_, method) => method === 'DELETE' ? { id, deleted: true } : page);
    const [cached] = (await f.store.listMovementAssessments()).items;
    assert.equal(matchesAssessment(f.store.identities.snapshot(), cached), true);
    page = failed;
    await assert.rejects(f.store.listMovementAssessments({ workoutSessionId: 'session-1' }), { code: 'invalid_response' });
    await assert.rejects(f.store.deleteMovementAssessment(id, 'blocked', cached), { code: 'invalid_response' });
    assert.equal(matchesAssessment(f.store.identities.snapshot(), cached), false);
    assert.equal(f.calls.some(([, method]) => method === 'DELETE'), false);
  });
}

test('a disputed check cannot be deleted until a clean read confirms that ID', async t => {
  t.mock.method(console, 'warn', () => {});
  let items = [saved(), saved({ schemaVersion: 3 })];
  const f = fixture(async (_, method) => method === 'DELETE' ? { deleted: true, id } : { items });
  await assert.rejects(f.store.listMovementAssessments(), { code: 'invalid_response' });
  items = [saved({ id: 'unrelated' })];
  await f.store.listMovementAssessments();
  await assert.rejects(f.store.deleteMovementAssessment(id, 'blocked'), { code: 'invalid_response' });
  assert.equal(f.calls.filter(([, method]) => method === 'DELETE').length, 0);
  items = [saved()];
  await f.store.listMovementAssessments();
  await f.store.deleteMovementAssessment(id, 'resolved');
  assert.equal(f.calls.filter(([, method]) => method === 'DELETE').length, 1);
});

test('a late clean page cannot release a more recent conflict, even with another bad row', async t => {
  t.mock.method(console, 'warn', () => {});
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  const f = fixture(async (_, method) => method === 'DELETE' ? { deleted: true, id } : f.calls.length === 1 ? pending :
    { items: [saved({ id: 'invalid', captureMode: '' }), saved(), saved({ schemaVersion: 3 })] });
  const stale = f.store.listMovementAssessments();
  await assert.rejects(f.store.listMovementAssessments(), { code: 'invalid_response' });
  release({ items: [saved()] });
  await stale;
  await assert.rejects(f.store.deleteMovementAssessment(id, 'blocked'), { code: 'invalid_response' });
  assert.equal(f.calls.length, 2);
});

for (const previous of [{ workoutSessionId: 'session-2' }, { setId: 'set-2' }, { exerciseKind: 'deadlift' },
  { createdAt: '2026-12-14T10:00:01.000Z' }, { schemaVersion: 3 }]) {
  test(`a receipt cannot reuse a check observed outside the workout: ${JSON.stringify(previous)}`, async t => {
    t.mock.method(console, 'warn', () => {});
    const f = fixture(async (path, method) => method === 'POST' ? saved()
      : { items: path.includes('workoutSessionId') ? [] : [saved(previous)] });
    await f.store.listMovementAssessments();
    await f.store.listMovementAssessments({ workoutSessionId: 'session-1' });
    await assert.rejects(f.store.saveMovementAssessment(input(), 'save'), { code: 'invalid_response' });
    await assert.rejects(f.store.deleteMovementAssessment(id, 'delete'), { code: 'invalid_response' });
    assert.equal(f.calls.length, 3);
    const nextSignIn = fixture(async () => saved());
    assert.equal((await nextSignIn.store.saveMovementAssessment(input(), 'save')).id, id);
  });
}

test('a clean read authorizes the replacement check but never a stale confirmation for the same ID', async t => {
  t.mock.method(console, 'warn', () => {});
  let items = [saved()];
  const f = fixture(async (_, method) => method === 'DELETE' ? { id, deleted: true } : { items });
  const [original] = (await f.store.listMovementAssessments()).items;
  items = [saved({ schemaVersion: 3 })];
  await f.store.listMovementAssessments();
  items = [saved({ workoutSessionId: 'session-2' })];
  const [replacement] = (await f.store.listMovementAssessments()).items;
  await assert.rejects(f.store.deleteMovementAssessment(id, 'stale', original), { code: 'invalid_response' });
  assert.equal(f.calls.length, 3);
  await f.store.deleteMovementAssessment(id, 'verified', replacement);
  assert.equal(f.calls.at(-1)[3], 'verified');
});

for (const method of ['get', 'save']) {
  test(`an unreadable ${method} response immediately restricts an earlier check`, async () => {
    const f = fixture(async (path, verb) => verb === 'DELETE' ? { id, deleted: true }
      : path.endsWith('/movement-assessments?include=unscored') && verb === 'GET' ? { items: [saved()] } : saved({ schemaVersion: 3 }));
    const [original] = (await f.store.listMovementAssessments()).items;
    await assert.rejects(method === 'get' ? f.store.getMovementAssessment(id) : f.store.saveMovementAssessment(input(), 'save'),
      { code: 'invalid_response' });
    await assert.rejects(f.store.deleteMovementAssessment(id, 'stale', original), { code: 'invalid_response' });
    assert.equal(f.calls.length, 2);
  });
}

test('an individual read also reserves the identity for this sign-in', async () => {
  const f = fixture(async (_, method) => method === 'POST' ? saved() : saved({ setRevision: 1 }));
  await f.store.getMovementAssessment(id);
  await assert.rejects(f.store.saveMovementAssessment(input(), 'save'), { code: 'invalid_response' });
});

test('a page waiting for other lifts restricts cached checks immediately, without clearing older disputes', async t => {
  t.mock.method(console, 'warn', () => {});
  let items = [saved(), saved({ id: 'other', schemaVersion: 3 })];
  const f = fixture(async () => ({ items }));
  await f.store.listMovementAssessments();
  items = [saved({ schemaVersion: 3 }), saved({ id: 'other' })];
  await f.store.listMovementAssessments({ exerciseKind: 'squat' }, 'afterMerge');
  for (const check of [id, 'other']) await assert.rejects(f.store.deleteMovementAssessment(check, 'delete'), { code: 'invalid_response' });
  assert.equal(f.calls.length, 2);
});

for (const comparability of [null, { status: ' ' }, { comparableAssessmentCount: -1 }, { excludedAssessmentCount: -1 },
  { currentProtocolFingerprint: 2 }]) {
  test(`a lift without cohorts must validate comparability: ${JSON.stringify(comparability)}`, t => {
    t.mock.method(console, 'warn', () => {});
    const value = capabilities();
    value.exercises.push({ exerciseKind: 'lunge', comparability });
    assert.throws(() => decodeMovementCapabilities(value), { code: 'invalid_response' });
  });
}

test('capabilities require distinct lifts across readable and newer rows', t => {
  t.mock.method(console, 'warn', () => {});
  const squat = capabilities().exercises[0], later = { exerciseKind: 'lunge' };
  const changed = { ...squat, comparability: { ...squat.comparability, status: 'later' } };
  for (const exercises of [Array(7).fill(squat), [squat, changed], [later, later]]) {
    assert.throws(() => decodeMovementCapabilities(capabilities({ exercises })), { code: 'invalid_response' });
  }
});

test('a newer cohort camera view cannot mask an invalid frame rate', t => {
  t.mock.method(console, 'warn', () => {});
  const value = capabilities();
  Object.assign(value.exercises[0].cohorts[0], { cameraView: 'front', fps: 0 });
  assert.throws(() => decodeMovementCapabilities(value), { code: 'invalid_response' });
});

test('a lift newer than the app leaves the other lifts of the summary readable', async t => {
  t.mock.method(console, 'warn', () => {});
  const squat = capabilities().exercises[0], store = exercises => fixture(async () => capabilities({ exercises })).store;
  const unknownWord = capabilities(); unknownWord.exercises[0].cohorts[0].metrics.overallScore.direction = 'sideways';
  const unread = decodeMovementCapabilities(unknownWord); assert.deepEqual([unread.exercises, unread.newer], [[], ['squat']]);
  for (const later of [{ exerciseKind: 'lunge', scores: [] }, { ...squat, exerciseKind: 'lunge' }]) {
    const read = await store([squat, later]).getMovementCapabilities();
    assert.deepEqual([read.exercises, read.newer], [decodeMovementCapabilities(capabilities()).exercises, ['lunge']]);
    await assert.rejects(store([squat, later]).getMovementCapabilities({ exerciseKind: 'squat' }), { code: 'invalid_response' });
  }
  await assert.rejects(store([{ ...squat, exerciseKind: undefined }]).getMovementCapabilities(), { code: 'invalid_response' });
  await assert.rejects(store([squat, { exerciseKind: 'lunge', accountId: 'other' }]).getMovementCapabilities(), { code: 'invalid_response' });
});

test('malformed server results are rejected rather than displayed', () => {
  const dry = (changes = {}) => saved({
    captureProtocol: uncalibrated,
    summary: { ...input().summary, maxHorizontalDriftCm: null, meanConcentricVelocityMs: null },
    reps: [rep(1, { horizontalDriftCm: null, meanVelocityMs: null }), rep(2, { horizontalDriftCm: null, meanVelocityMs: null })], ...changes });
  assert.doesNotThrow(() => decodeMovementAssessment(dry()));
  for (const value of [
    saved({ critique: undefined }), saved({ schemaVersion: 3 }), saved({ exerciseKind: 'curl' }), saved({ captureMode: 'upload' }),
    saved({ id: '../other' }), saved({ createdAt: 'yesterday' }),
    saved({ captureProtocol: { ...calibrated, plateDiameterMm: null } }),
    saved({ captureProtocol: { ...uncalibrated, plateDiameterMm: 450 } }),
    saved({ captureProtocol: { ...calibrated, protocolFingerprint: 'x' } }),
    // Physical units without calibration, in the summary or in a rep.
    dry({ summary: { ...input().summary, maxHorizontalDriftCm: 3, meanConcentricVelocityMs: null } }),
    dry({ summary: { ...input().summary, maxHorizontalDriftCm: null } }),
    dry({ reps: [rep(1, { horizontalDriftCm: null }), rep(2, { horizontalDriftCm: null, meanVelocityMs: null })] }),
    saved({ capability: { ...input().capability, overallScore: 101 } }), saved({ capability: { ...input().capability, overallScore: undefined } }),
    saved({ summary: { ...input().summary, repCount: 0 } }), saved({ summary: { ...input().summary, validFrameRatio: 2 } }),
    saved({ reps: [rep(1), rep(1)] }), saved({ reps: [rep(1), rep(3)] }),
    saved({ barPathSummary: [{ x: 2, y: 0, phase: 'eccentric', repIndex: 1 }] }),
    saved({ barPathSummary: [{ x: 0.5, y: 0.5, phase: 'sideways', repIndex: 1 }] }),
    saved({ barPathSummary: Array.from({ length: 121 }, () => ({ x: 0.5, y: 0.5, phase: 'concentric', repIndex: 1 })) }),
    saved({ critique: { ...input().critique, issues: [{ ...input().critique.issues[0], code: 'Bad Code' }] } }),
    saved({ critique: { ...input().critique, issues: [{ ...input().critique.issues[0], severity: 'urgent' }] } }),
  ]) assert.throws(() => decodeMovementAssessment(value), { code: 'invalid_response' });
});

test('a summary of everything the server looks at is read, even when each check had its own camera setup', () => {
  const total = 500, faults = Array.from({ length: 120 }, (_, index) => fault(`fault_${index}`));
  const cohorts = Array.from({ length: total }, (_, index) => cohort({ protocolFingerprint: `side-30-plate-${index}-v1`, isCurrent: index === 0, assessmentCount: 1 }));
  const summary = (cohorts, assessmentCount) => capabilities({ window: { assessmentCount, limit: 500, truncated: true },
    exercises: [{ ...capabilities().exercises[0], assessmentCount, cohorts, comparability: { status: cohorts.length === 1 ? 'single_protocol' : 'protocol_changed',
      currentProtocolFingerprint: cohorts[0].protocolFingerprint, comparableAssessmentCount: cohorts[0].assessmentCount,
      excludedAssessmentCount: assessmentCount - cohorts[0].assessmentCount } }] });
  assert.equal(decodeMovementCapabilities(summary(cohorts, total)).exercises[0].cohorts.length, total);
  const resolved = cohort({ assessmentCount: total, faults: { counts: { recurring: 0, resolved: faults.length, new: 0 }, recurring: [], resolved: faults, new: [] } });
  assert.equal(decodeMovementCapabilities(summary([resolved], total)).exercises[0].cohorts[0].faults.resolved.length, faults.length);
  // There can't be more camera setups than checks.
  assert.throws(() => decodeMovementCapabilities(summary(cohorts, total - 1)), { code: 'invalid_response' });
});

test('capabilities decode with per-protocol cohorts and refuse mixed or contradictory results', () => {
  const decoded = decodeMovementCapabilities(capabilities());
  assert.equal(decoded.exercises[0].cohorts[0].faults.counts.recurring, 1);
  assert.equal(decoded.exercises[0].cohorts[0].velocity.status, 'trend');
  assert.ok(Object.isFrozen(decoded) && Object.isFrozen(decoded.exercises[0].cohorts[0].metrics));
  assert.deepEqual(decodeMovementCapabilities(capabilities({ exercises: [] })).exercises, []);

  const changed = capabilities({ exercises: [{ ...capabilities().exercises[0], assessmentCount: 6,
    comparability: { status: 'protocol_changed', currentProtocolFingerprint: 'side-30-pose-v1', comparableAssessmentCount: 2, excludedAssessmentCount: 4 },
    cohorts: [cohort({ protocolFingerprint: 'side-30-pose-v1', plateCalibrated: false, plateDiameterMm: null, trackerMode: 'pose_only',
      assessmentCount: 2, velocity: { status: 'uncalibrated', sampleCount: 0 } }), cohort({ isCurrent: false })] }] });
  const mixed = decodeMovementCapabilities(changed).exercises[0];
  assert.equal(mixed.comparability.status, 'protocol_changed');
  assert.deepEqual(mixed.cohorts.map(item => item.isCurrent), [true, false]);

  const bad = (mutate) => { const value = capabilities(); mutate(value.exercises[0]); return value; };
  for (const value of [
    capabilities({ schema: 'other' }),
    capabilities({ window: { assessmentCount: 4, limit: 500, truncated: 'no' } }),
    bad(exercise => { exercise.comparability.status = 'protocol_changed'; }),
    bad(exercise => { exercise.cohorts.push(cohort({ isCurrent: false })); }),
    bad(exercise => { exercise.cohorts[0].isCurrent = false; }),
    bad(exercise => { exercise.comparability.currentProtocolFingerprint = 'someone-else-1'; }),
    bad(exercise => { exercise.cohorts[0].plateCalibrated = false; }),
    bad(exercise => { exercise.cohorts[0].faults.counts.recurring = 3; }),
    bad(exercise => { delete exercise.cohorts[0].metrics.tempoControl; }),
    bad(exercise => { exercise.cohorts[0].metrics.overallScore.direction = 1; }),
    bad(exercise => { exercise.exerciseKind = ''; }),
  ]) assert.throws(() => decodeMovementCapabilities(value), { code: 'invalid_response' });
});

const version2 = { schemaVersion: 2, kind: 'unscored', exerciseKind: 'squat', captureMode: 'live', confirmedRepCount: null };
const version2Record = { ...version2, id, accountId: saved().accountId, createdAt: saved().createdAt };
const v2History = { schema: 'form.movement-history/v2', unscoredSave: true, window: { assessmentCount: 1, limit: 500, truncated: false },
  exercises: [{ exerciseKind: 'squat', assessmentCount: 1, latestAt: saved().createdAt, protocolChanged: false }] };

test('new client negotiates the scoreless write, opens both formats and deletes v2 with opt-in', async () => {
  const f = fixture(async (url, method, body, key) => {
    if (url.endsWith('/capabilities?include=unscored')) return v2History;
    if (method === 'POST') return { saveKey: key, record: { ...version2Record, ...body } };
    if (method === 'DELETE') return { deleted: true, id };
    if (url.endsWith('/' + id + '?include=unscored')) return version2Record;
    return { items: [version2Record, saved({ id: 'old' })] };
  });
  assert.deepEqual(await f.store.saveMovementAssessment(version2, 'new-key'), version2Record);
  assert.deepEqual(f.calls.slice(0, 2), [
    ['/v1/movement-assessments/capabilities?include=unscored', 'GET', undefined, undefined],
    ['/v1/movement-assessments?include=unscored', 'POST', version2, 'new-key'],
  ]);
  assert.deepEqual((await f.store.listMovementAssessments()).items, [version2Record, saved({ id: 'old' })]);
  const reopened = await f.store.getMovementAssessment(id);
  assert.deepEqual(reopened, version2Record);
  await f.store.deleteMovementAssessment(id, 'remove-v2', reopened);
  assert.deepEqual(f.calls.at(-1), [`/v1/movement-assessments/${id}?include=unscored`, 'DELETE', undefined, 'remove-v2']);
});

test('new client on an old API reads old history, refuses an unscored write before sending it, and never makes up a score', async () => {
  const f = fixture(async (url, method) => {
    assert.equal(method, 'GET');
    if (url.includes('include=unscored')) throw new ApiError(422, 'movement_assessment_invalid_input', 'Legacy API');
    return url.endsWith('/capabilities') ? capabilities() : { items: [saved()] };
  });
  assert.deepEqual((await f.store.listMovementAssessments()).items, [saved()]);
  const history = await f.store.getMovementHistory();
  assert.equal(history.unscoredSave, false);
  assert.deepEqual(history.exercises, [{ exerciseKind: 'squat', assessmentCount: 4, latestAt: '2026-12-15T10:00:00.000Z', protocolChanged: false }]);
  await assert.rejects(f.store.saveMovementAssessment(version2, 'unsupported'), { code: 'unscored_review_unavailable' });
  assert.ok(f.calls.every(([, method]) => method === 'GET'));
});

test('new client reconciles a lost unscored reply with the same payload and key, even if history already saw it', async () => {
  const posts = [];
  const f = fixture(async (url, method, body, key) => {
    if (url.endsWith('/capabilities?include=unscored')) return v2History;
    if (method === 'POST') {
      posts.push({ url, body, key });
      if (posts.length === 1) throw new ApiError(502, 'unconfirmed', 'Lost response', true);
      return { saveKey: key, record: { ...version2Record, confirmedRepCount: 4 } };
    }
    return { items: [{ ...version2Record, confirmedRepCount: 4 }] };
  });
  const input = { ...version2, confirmedRepCount: 4 };
  await assert.rejects(f.store.saveMovementAssessment(input, 'recover'), { effectUnknown: true });
  const calls = f.calls.length;
  await assert.rejects(f.store.saveMovementAssessment({ ...input, confirmedRepCount: 5 }, 'recover'), { code: 'idempotency_conflict' });
  assert.equal(f.calls.length, calls);
  const [seen] = (await f.store.listMovementAssessments()).items;
  assert.deepEqual(await f.store.saveMovementAssessment(input, 'recover'), seen);
  assert.equal(posts.length, 2);
  assert.deepEqual(posts[0], posts[1]);
  assert.throws(() => decodeMovementAssessment({ ...version2Record, capability: saved().capability }), { code: 'invalid_response' });
  await assert.rejects(f.store.saveMovementAssessment({ ...input, overallScore: 75 }, 'unsupported-score'), { code: 'invalid_response' });
  assert.equal(posts.length, 2);
});

for (const reply of [{ record: version2Record }, { saveKey: 'older-save', record: version2Record }]) {
  test(`an unscored reply with ${reply.saveKey ? 'the wrong key' : 'no key'} leaves the original save pending`, async () => {
    const posts = [];
    const kept = { ...version2Record, id: 'new-check' };
    const f = fixture(async (url, method, body, key) => {
      if (url.endsWith('/capabilities?include=unscored')) return v2History;
      assert.equal(method, 'POST');
      posts.push({ url, body, key });
      return posts.length === 1 ? reply : { saveKey: key, record: kept };
    });
    await assert.rejects(f.store.saveMovementAssessment(version2, 'retry-me'), { code: 'invalid_response', effectUnknown: true });
    assert.equal(f.store.identities.snapshot().has(id), false);
    const receipt = await f.store.saveMovementAssessment(version2, 'retry-me');
    assert.deepEqual(receipt, kept);
    assert.equal(posts.length, 2);
    assert.deepEqual(posts[0], posts[1]);
    assert.equal(matchesAssessment(f.store.identities.snapshot(), receipt), true);
  });
}

test('an ID learned during save preflight still predates the first unscored POST', async () => {
  let passPreflight;
  const preflight = new Promise(resolve => { passPreflight = resolve; });
  let posts = 0;
  const f = fixture(async (url, method, _body, key) => {
    if (url.endsWith('/capabilities?include=unscored')) return preflight;
    if (method === 'POST') {
      if (++posts === 1) throw new ApiError(502, 'unconfirmed', 'Lost response', true);
      return { saveKey: key, record: version2Record };
    }
    assert.equal(method, 'GET');
    return { items: [version2Record] };
  });
  const saving = f.store.saveMovementAssessment(version2, 'new-review');
  const [prior] = (await f.store.listMovementAssessments()).items;
  assert.equal(posts, 0);
  passPreflight(v2History);
  await assert.rejects(saving, { effectUnknown: true });
  await assert.rejects(f.store.saveMovementAssessment(version2, 'new-review'), AssessmentConflict);
  await assert.rejects(f.store.deleteMovementAssessment(prior.id, 'wrong-delete', prior), AssessmentConflict);
  assert.equal(posts, 2);
  assert.ok(f.calls.every(([, method]) => method !== 'DELETE'));
});

test('concurrent saves with the same key share a single first POST and verified receipt', async () => {
  let passPreflight;
  const preflight = new Promise(resolve => { passPreflight = resolve; });
  const f = fixture(async (url, method, _body, key) => {
    if (url.endsWith('/capabilities?include=unscored')) return preflight;
    assert.equal(method, 'POST');
    return { saveKey: key, record: version2Record };
  });
  const first = f.store.saveMovementAssessment(version2, 'shared-save');
  const same = f.store.saveMovementAssessment(version2, 'shared-save');
  await assert.rejects(f.store.saveMovementAssessment({ ...version2, confirmedRepCount: 3 }, 'shared-save'), { code: 'idempotency_conflict' });
  passPreflight(v2History);
  const [receipt, joined] = await Promise.all([first, same]);
  assert.deepEqual(receipt, version2Record);
  assert.equal(receipt, joined);
  assert.deepEqual(f.calls.map(([, method]) => method), ['GET', 'POST']);
  assert.equal(matchesAssessment(f.store.identities.snapshot(), receipt), true);
});
