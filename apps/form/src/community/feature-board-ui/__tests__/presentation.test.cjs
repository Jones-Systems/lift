const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), ts = require('typescript');
const root = path.resolve(__dirname, '../../..'), cache = new Map();
function load(relative) {
  const file = path.resolve(root, relative); assert.ok(file.startsWith(root + path.sep));
  if (cache.has(file)) return cache.get(file).exports;
  const module = { exports: {} }; cache.set(file, module);
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  new Function('require', 'module', 'exports', code)(name => {
    assert.ok(name.startsWith('.'));
    return load(path.relative(root, path.resolve(path.dirname(file), name + '.ts')));
  }, module, module.exports);
  return module.exports;
}
const { FeatureBoardController } = load('features/feature-board/controller.ts');
const { ApiError } = load('api/transport.ts');
const { createFeatureBoardPresentation } = load('community/feature-board-ui/presentation.ts');

const at = '2026-10-01T00:00:00.000Z';
const feature = (id = 'a', extra = {}) => ({ id, title: `Request ${id}`, description: 'A larger timer during workouts.',
  category: 'accessibility', status: 'planned', statusReason: null, revision: 3, createdAt: at, visibility: 'published',
  authorLabel: 'Form member', voteCount: 10, supported: false, ...extra });
const page = (features, extra = {}) => ({ features, page: 1, pageSize: 20, hasMore: false, ...extra });
const detailDto = (id = 'a', extra = {}) => ({ requestedId: id, canonicalId: id, combined: false, feature: feature(id), ...extra });
function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
const WRITES_AND_OTHER_READS = ['setVote', 'ownSubmissions', 'ownVotes', 'withdraw', 'capabilities', 'submit', 'report', 'correct'];
// Real controller over fake resources. Only browse and detail are meant to be reached; every other resource is trapped.
function fixture(t) {
  const calls = { browse: [], detail: [] }, other = [];
  const state = { generation: 'session-one', browse: () => page([feature('a')]), detail: id => detailDto(id) };
  const resources = {
    browse: async query => { calls.browse.push(query); return state.browse(query); },
    detail: async id => { calls.detail.push(id); return state.detail(id); },
  };
  for (const name of WRITES_AND_OTHER_READS) resources[name] = async (...args) => { other.push({ name, args }); throw new Error('unexpected resource call'); };
  const controller = new FeatureBoardController({ resources, sessionGeneration: 'session-one',
    isCurrentSession: () => state.generation === 'session-one', keyFactory: () => 'unused-key' });
  let closes = 0;
  const onClose = () => { closes++; };
  const contextFor = (sessionGeneration = 'session-one') => ({ controller, sessionGeneration,
    isCurrentSession: () => state.generation === sessionGeneration, onClose });
  const context = contextFor(), models = [];
  function model(ctx = context) { const value = createFeatureBoardPresentation(ctx); models.push(value); value.attach(); return value; }
  t.after(() => { for (const value of models) value.detach(); assert.deepEqual(other, [], 'the leaf must never reach a write or an own-list resource'); });
  return { calls, other, state, controller, context, contextFor, model, closes: () => closes };
}
const leaks = (value, ...needles) => { const text = JSON.stringify(value); return needles.filter(needle => text.includes(needle)); };

test('idle has no rows and no empty state; reads start only on explicit load with an empty first-page query', async t => {
  const f = fixture(t), m = f.model();
  let view = m.getSnapshot();
  assert.equal(view.screen, 'list'); assert.equal(view.list.status, 'idle'); assert.deepEqual(view.list.rows, []);
  assert.equal(view.list.canRead, true); assert.equal(view.list.canNext, false); assert.equal(view.list.canOpen, false);
  assert.match(view.list.notice.text, /Load feature requests/); assert.doesNotMatch(view.list.notice.text, /no feature requests/i);
  assert.equal(f.calls.browse.length, 0); assert.equal(f.calls.detail.length, 0);
  await m.load();
  assert.deepEqual(f.calls.browse, [{}]);
  view = m.getSnapshot(); assert.equal(view.list.status, 'ready'); assert.equal(view.list.rows.length, 1);
});

test('published rows project labels, clipped summary, support wording and timestamps; unpublished rows are redacted', async t => {
  const f = fixture(t), m = f.model(), long = 'W'.repeat(300);
  f.state.browse = () => page([
    feature('a', { description: long, voteCount: 1, supported: true, internalNote: 'Secret extra field' }),
    feature('b', { voteCount: 0, status: 'under_consideration', category: 'plans' }),
    feature('p', { visibility: 'pending', title: 'Secret pending title', description: 'Secret pending text' }),
    feature('h', { visibility: 'hidden', title: 'Secret hidden title', description: 'Secret hidden text' }),
    feature('w', { visibility: 'withdrawn', title: 'Secret withdrawn title', description: 'Secret withdrawn text' }),
  ]);
  await m.load();
  const { rows } = m.getSnapshot().list;
  assert.equal(rows[0].label, 'Request a'); assert.equal(rows[0].summary, `${'W'.repeat(140)}…`);
  assert.deepEqual(rows[0].meta, ['Planned', 'Accessibility', '1 person supports this', 'You support this']);
  assert.equal(rows[0].createdAt, at); assert.equal(rows[0].openable, true); assert.equal(rows[0].notice, null);
  assert.deepEqual(rows[1].meta, ['Under consideration', 'Plans', '0 people support this']);
  assert.deepEqual(rows.slice(2).map(row => row.label), ['Pending request', 'Hidden request', 'Withdrawn request']);
  for (const row of rows.slice(2)) {
    assert.equal(row.openable, false); assert.equal(row.summary, null); assert.equal(row.createdAt, null);
    assert.deepEqual(row.meta, []); assert.ok(row.notice);
  }
  assert.deepEqual(leaks(m.getSnapshot(), 'Secret'), []);
  await m.open('p'); await m.open('h'); await m.open('missing');
  assert.equal(f.calls.detail.length, 0); assert.equal(m.getSnapshot().screen, 'list');
});

test('empty is distinct from idle and reports filters or a further page without inventing rows', async t => {
  const f = fixture(t), m = f.model();
  f.state.browse = () => page([]); await m.load();
  let view = m.getSnapshot(); assert.equal(view.list.status, 'empty'); assert.deepEqual(view.list.rows, []);
  assert.equal(view.list.notice.text, 'There are no feature requests to show yet.'); assert.equal(view.list.canNext, false);
  await m.filter({ status: 'planned' }); view = m.getSnapshot();
  assert.equal(view.list.notice.text, 'No feature requests match the selected filters.');
  f.state.browse = () => page([], { page: 3, hasMore: true }); await m.load(); view = m.getSnapshot();
  assert.equal(view.list.status, 'empty'); assert.equal(view.list.canNext, true);
  assert.match(view.list.notice.text, /read the next page/);
  await m.next(); assert.deepEqual(f.calls.browse.at(-1), { status: 'planned', page: 4, pageSize: 20 });
});

test('next page forwards exactly the returned page and size, stops without more, and refresh returns to the first page', async t => {
  const f = fixture(t), m = f.model();
  f.state.browse = query => query.page === undefined ? page([feature('a')], { pageSize: 25, hasMore: true }) :
    query.page === 2 ? page([feature('b')], { page: 2, pageSize: 25, hasMore: true }) :
      page([feature('c')], { page: 3, pageSize: 25, hasMore: false });
  await m.load(); assert.equal(m.getSnapshot().list.canNext, true);
  await m.next(); assert.deepEqual(m.getSnapshot().list.rows.map(row => row.id), ['b']);
  await m.next(); assert.deepEqual(m.getSnapshot().list.rows.map(row => row.id), ['c']);
  assert.equal(m.getSnapshot().list.canNext, false); assert.equal(m.getSnapshot().list.page, 3);
  await m.next();
  assert.deepEqual(f.calls.browse, [{}, { page: 2, pageSize: 25 }, { page: 3, pageSize: 25 }]);
  await m.load(); assert.deepEqual(f.calls.browse[3], {}); assert.deepEqual(m.getSnapshot().list.rows.map(row => row.id), ['a']);
  f.state.browse = () => page([feature('z')], { page: 200, hasMore: true }); await m.load();
  assert.equal(m.getSnapshot().list.canNext, false); await m.next(); assert.equal(f.calls.browse.length, 5);
});

test('a filter change resets paging, carries both filters, never sends mine, and ignores unknown or unchanged values', async t => {
  const f = fixture(t), m = f.model();
  f.state.browse = () => page([feature('a')], { hasMore: true });
  await m.filter({ status: 'planned' });
  assert.equal(f.calls.browse.length, 0); assert.deepEqual(m.getSnapshot().list.filters, { status: 'planned', category: null });
  await m.load(); await m.next();
  await m.filter({ category: 'plans' });
  await m.filter({ status: null });
  assert.deepEqual(f.calls.browse, [{ status: 'planned' }, { status: 'planned', page: 2, pageSize: 20 },
    { status: 'planned', category: 'plans' }, { category: 'plans' }]);
  const count = f.calls.browse.length;
  for (const change of [{ status: 'launched' }, { category: 'misc' }, { mine: 'votes' }, { category: undefined }, { status: 7 }, null, 'planned', {}])
    await m.filter(change);
  await m.filter({ category: 'plans' });
  assert.equal(f.calls.browse.length, count); assert.deepEqual(m.getSnapshot().list.filters, { status: null, category: 'plans' });
  assert.ok(f.calls.browse.every(query => !('mine' in query)));
});

test('unknown or invalid DTOs fail closed to an error without partial rows', async t => {
  const f = fixture(t), m = f.model();
  const good = () => feature('a', { title: 'Secret title' });
  const field = (name, value) => () => page([feature('a', { title: 'Secret title', [name]: value })]);
  const missing = name => () => { const row = good(); delete row[name]; return page([row]); };
  const cases = {
    'null body': () => null, 'array body': () => [], 'features not an array': () => ({ ...page([good()]), features: {} }),
    'page zero': () => page([good()], { page: 0 }), 'page past the cap': () => page([good()], { page: 201 }),
    'fractional page': () => page([good()], { page: 1.5 }), 'oversized pageSize': () => page([good()], { pageSize: 51 }),
    'zero pageSize': () => page([good()], { pageSize: 0 }), 'hasMore not boolean': () => page([good()], { hasMore: 'yes' }),
    'more rows than pageSize': () => page([good(), feature('b')], { pageSize: 1 }),
    'duplicate ids': () => page([good(), feature('a')]), 'null feature': () => page([good(), null]),
    'sparse features': () => ({ ...page([]), features: [good(), , feature('b')] }),
    'unknown status': field('status', 'launched'), 'unknown category': field('category', 'misc'),
    'unknown visibility': field('visibility', 'draft'), 'bad timestamp': field('createdAt', 'yesterday'),
    'non-member author': field('authorLabel', 'Someone Real'), 'negative support': field('voteCount', -1),
    'fractional support': field('voteCount', 1.5), 'non-boolean supported': field('supported', 'no'),
    'empty title': field('title', ''), 'non-string description': field('description', 12), 'empty status reason': field('statusReason', ''),
    'zero revision': field('revision', 0), 'unsafe id': field('id', 'a b'), 'missing description': missing('description'),
    'missing supported': missing('supported'),
  };
  for (const [name, body] of Object.entries(cases)) {
    f.state.browse = body; await m.load();
    const view = m.getSnapshot();
    assert.equal(view.list.status, 'error', name); assert.deepEqual(view.list.rows, [], name);
    assert.equal(view.list.canRead, true, name); assert.equal(view.list.canNext, false, name);
    assert.deepEqual(leaks(view, 'Secret'), [], name);
  }
});

test('unavailable and failed reads clear rows, hide raw messages, and retry only the read; duplicate reads are blocked while busy', async t => {
  const f = fixture(t), m = f.model(); await m.load();
  f.state.browse = () => { throw new ApiError(503, 'board_unavailable', 'RAW private failure'); };
  await m.load(); let view = m.getSnapshot();
  assert.equal(view.list.status, 'unavailable'); assert.deepEqual(view.list.rows, []); assert.equal(view.list.notice.kind, 'error');
  assert.deepEqual(leaks(view, 'RAW'), []); assert.equal(view.list.canRead, true);
  f.state.browse = () => { throw new ApiError(500, 'internal_error', 'RAW private failure'); };
  await m.load(); assert.equal(m.getSnapshot().list.status, 'error'); assert.deepEqual(leaks(m.getSnapshot(), 'RAW'), []);
  f.state.browse = () => { throw new Error('RAW network'); };
  await m.load(); assert.equal(m.getSnapshot().list.status, 'unavailable'); assert.equal(f.calls.browse.length, 4);
  const waiting = deferred(); f.state.browse = () => waiting.promise;
  const reads = [m.load(), m.load(), m.next(), m.filter({ status: 'planned' })];
  assert.equal(f.calls.browse.length, 5); view = m.getSnapshot();
  assert.equal(view.list.status, 'loading'); assert.equal(view.list.busy, true); assert.equal(view.list.canRead, false);
  assert.deepEqual(view.list.filters, { status: null, category: null });
  waiting.resolve(page([feature('a')])); await Promise.all(reads);
  assert.equal(f.calls.browse.length, 5); assert.equal(m.getSnapshot().list.status, 'ready'); assert.equal(m.getSnapshot().list.busy, false);
});

test('a stale controller list shows a warning with no rows and waits for an explicit read', async t => {
  const f = fixture(t); await f.controller.browse();
  const stale = { ...f.controller, getSnapshot: () => ({ ...f.controller.getSnapshot(), browse: { status: 'stale', value: null } }) };
  const m = f.model({ ...f.context, controller: stale });
  const view = m.getSnapshot();
  assert.equal(view.list.status, 'stale'); assert.equal(view.list.notice.kind, 'warning'); assert.deepEqual(view.list.rows, []);
  assert.equal(view.list.canRead, true); assert.equal(view.list.canNext, false); assert.equal(view.list.canOpen, false);
  assert.equal(f.calls.browse.length, 1);
  await m.load(); assert.equal(f.calls.browse.length, 2);
});

test('detail reads the exact row id, projects the read DTO, returns without a read and reopens with a fresh read', async t => {
  const f = fixture(t), m = f.model(); await m.load();
  f.state.detail = id => ({ ...detailDto(id), feature: feature(id, { statusReason: 'Planned for a later release.', supported: true, voteCount: 2 }) });
  await m.open('a');
  assert.deepEqual(f.calls.detail, ['a']);
  let view = m.getSnapshot(); assert.equal(view.screen, 'detail'); assert.equal(view.detail.status, 'ready');
  assert.deepEqual(view.detail.detail, { title: 'Request a', description: 'A larger timer during workouts.',
    meta: ['Planned', 'Accessibility', '2 people support this', 'You support this'], statusReason: 'Planned for a later release.',
    createdAt: at, authorLabel: 'Form member', combined: false, original: null });
  m.back(); view = m.getSnapshot();
  assert.equal(view.screen, 'list'); assert.equal(view.list.rows.length, 1); assert.equal(f.calls.browse.length, 1); assert.equal(f.calls.detail.length, 1);
  await m.open('a'); assert.deepEqual(f.calls.detail, ['a', 'a']);
});

test('combined detail shows the original wording; contradictory, malformed or unpublished details fail closed', async t => {
  const f = fixture(t), m = f.model(); await m.load();
  f.state.detail = id => ({ requestedId: id, canonicalId: 'canon', combined: true, feature: feature('canon', { title: 'Canonical title' }),
    original: { title: 'Original title', description: 'Original wording.' } });
  await m.open('a'); let view = m.getSnapshot();
  assert.equal(view.detail.status, 'ready'); assert.equal(view.detail.detail.title, 'Canonical title');
  assert.equal(view.detail.detail.combined, true); assert.deepEqual(view.detail.detail.original, { title: 'Original title', description: 'Original wording.' });
  const secret = feature('a', { title: 'Secret title' });
  const cases = {
    'other request answered': () => ({ ...detailDto('a'), requestedId: 'other' }),
    'canonical differs from feature': () => ({ ...detailDto('a'), canonicalId: 'z' }),
    'ids differ but not combined': () => ({ requestedId: 'a', canonicalId: 'z', combined: false, feature: feature('z', { title: 'Secret title' }) }),
    'combined with same ids': () => ({ ...detailDto('a'), combined: true }),
    'original without combined': () => ({ ...detailDto('a'), original: { title: 'Secret original', description: 'Secret original' } }),
    'original missing description': () => ({ requestedId: 'a', canonicalId: 'z', combined: true, feature: feature('z', { title: 'Secret title' }), original: { title: 'Secret original' } }),
    'null original': () => ({ ...detailDto('a'), original: null }),
    'invalid feature': () => ({ ...detailDto('a'), feature: { ...secret, status: 'launched' } }),
    'null body': () => null,
  };
  for (const [name, body] of Object.entries(cases)) {
    m.back(); f.state.detail = body; await m.open('a'); view = m.getSnapshot();
    assert.equal(view.detail.status, 'error', name); assert.equal(view.detail.detail, null, name); assert.deepEqual(leaks(view, 'Secret'), [], name);
  }
  m.back(); f.state.detail = id => ({ ...detailDto(id), feature: feature(id, { visibility: 'hidden', title: 'Secret hidden title' }) });
  await m.open('a'); view = m.getSnapshot();
  assert.equal(view.detail.status, 'restricted'); assert.equal(view.detail.detail, null); assert.equal(view.detail.canRetry, false);
  assert.deepEqual(leaks(view, 'Secret'), []);
});

test('detail failures retry only the detail read, and a host selection change cannot be shown as this request', async t => {
  const f = fixture(t), m = f.model(); await m.load();
  f.state.detail = () => { throw new ApiError(503, 'board_unavailable', 'RAW private failure'); };
  await m.open('a'); let view = m.getSnapshot();
  assert.equal(view.detail.status, 'unavailable'); assert.equal(view.detail.canRetry, true); assert.deepEqual(leaks(view, 'RAW'), []);
  f.state.detail = id => detailDto(id); await m.retryDetail();
  assert.deepEqual(f.calls.detail, ['a', 'a']); assert.equal(m.getSnapshot().detail.status, 'ready');
  await m.retryDetail(); assert.equal(f.calls.detail.length, 2);
  await f.controller.openDetail('b'); view = m.getSnapshot();
  assert.equal(view.detail.id, 'a'); assert.equal(view.detail.status, 'stale'); assert.equal(view.detail.detail, null);
  assert.deepEqual(leaks(view, 'Request b'), []); assert.equal(view.detail.canRetry, true);
  await m.retryDetail(); assert.deepEqual(f.calls.detail.slice(-2), ['b', 'a']); assert.equal(m.getSnapshot().detail.status, 'ready');
  assert.equal(m.getSnapshot().detail.detail.title, 'Request a');
  assert.equal(f.calls.browse.length, 1);
});

test('session end, controller disposal and a late response redact everything and expire retained methods', async t => {
  for (const ending of ['generation', 'disposed']) {
    const f = fixture(t), m = f.model(); await m.load(); await m.open('a'); m.back();
    const retained = [() => m.load(), () => m.next(), () => m.filter({ status: 'planned' }), () => m.open('a'), () => m.retryDetail(),
      () => m.back(), () => m.close()];
    const waiting = deferred(); f.state.browse = () => waiting.promise;
    const reading = m.load();
    if (ending === 'generation') f.state.generation = 'session-two'; else f.controller.dispose();
    waiting.resolve(page([feature('late', { title: 'Late private content' })])); await reading;
    const view = m.getSnapshot();
    assert.equal(view.screen, 'ended'); assert.deepEqual(view.list.rows, []); assert.equal(view.detail, null); assert.equal(view.canClose, false);
    assert.deepEqual(leaks(view, 'Late private content', 'Request a'), []);
    const reads = [f.calls.browse.length, f.calls.detail.length];
    for (const call of retained) await call();
    assert.deepEqual([f.calls.browse.length, f.calls.detail.length], reads); assert.equal(f.closes(), 0);
  }
});

test('a new auth generation cannot adopt reused controller state even if the old guard later returns true', async t => {
  const f = fixture(t), old = f.model(); await old.load(); old.detach();
  f.state.generation = 'session-two';
  const replacement = f.model(f.contextFor('session-two'));
  assert.equal(replacement.getSnapshot().screen, 'ended'); assert.deepEqual(replacement.getSnapshot().list.rows, []);
  f.state.generation = 'session-one';
  const returned = f.model(); await returned.load(); returned.close();
  assert.equal(returned.getSnapshot().screen, 'ended'); assert.equal(f.calls.browse.length, 1); assert.equal(f.closes(), 0);
});

test('detach expires old methods and a remount keeps the host page and filters without another read; a synchronous detach fences dispatch', async t => {
  const f = fixture(t), first = f.model();
  f.state.browse = () => page([feature('a')], { hasMore: true });
  await first.filter({ status: 'planned' }); await first.load(); first.detach();
  assert.equal(first.getSnapshot().screen, 'ended');
  const second = f.model(), view = second.getSnapshot();
  assert.equal(view.list.status, 'ready'); assert.equal(view.list.rows.length, 1); assert.deepEqual(view.list.filters, { status: 'planned', category: null });
  await first.load(); await first.next(); await first.filter({ category: 'plans' }); await first.open('a'); first.close();
  assert.equal(f.calls.browse.length, 1); assert.equal(f.closes(), 0);
  await second.next(); assert.deepEqual(f.calls.browse.at(-1), { status: 'planned', page: 2, pageSize: 20 });
  const racing = f.model(f.contextFor()); racing.subscribe(() => racing.detach());
  const before = f.calls.browse.length; await racing.load();
  assert.equal(f.calls.browse.length, before); assert.equal(racing.getSnapshot().screen, 'ended');
});

test('close leaves the board only from the list, once, and a retained list handler cannot leave from detail', async t => {
  const f = fixture(t), m = f.model(); await m.load();
  const closeFromList = () => m.close();
  await m.open('a'); closeFromList(); assert.equal(f.closes(), 0); assert.equal(m.getSnapshot().screen, 'detail');
  m.back(); assert.equal(m.getSnapshot().screen, 'list'); closeFromList();
  assert.equal(f.closes(), 1); assert.equal(m.getSnapshot().screen, 'ended');
  closeFromList(); m.close(); assert.equal(f.closes(), 1);
});

test('the leaf reaches only the controller read surface through a full journey and never issues a write', async t => {
  const f = fixture(t), seen = new Set();
  const spy = new Proxy(f.controller, { get(target, name) { seen.add(String(name)); return target[name]; } });
  const m = f.model({ ...f.context, controller: spy });
  f.state.browse = () => page([feature('a')], { hasMore: true });
  await m.filter({ status: 'planned' }); await m.load(); await m.next(); await m.open('a'); await m.retryDetail();
  m.back(); await m.filter({ category: 'plans' }); m.close();
  assert.deepEqual([...seen].sort(), ['browse', 'getSnapshot', 'openDetail', 'subscribe']);
  assert.deepEqual(f.other, []); assert.ok(f.calls.browse.length >= 3); assert.ok(f.calls.browse.every(query => !('mine' in query)));
  assert.equal(f.closes(), 1);
});
