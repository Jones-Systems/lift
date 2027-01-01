import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import test, { type TestContext } from 'node:test';
import { fileURLToPath } from 'node:url';
import { Hono } from 'hono';
import { Domain } from '../src/domain.js';
import { DomainError, errorBody } from '../src/errors.js';
import { createCanonicalAccountWriter } from '../src/integration/account-modules/canonical-writer.js';
import type { Preferences } from '../src/schemas.js';
import { openStorage } from '../src/storage.js';
import {
  contrast, contrastFailures, contrastPairs, createUiCustomizationService, defaultUiCustomizationConfig,
  mountUiCustomizationRoutes, projectUiCustomizationDocument, projectUiCustomizationReceipt, resolveUiTheme, suggestReadableColor,
  themePresets, UI_CUSTOMIZATION_DOCUMENT_KIND as kind, UI_CUSTOMIZATION_RECEIPT_FIELDS,
  v2Config, v2MaxBytes, upgrade, projectV2ToV1, type UiConfigV2, uiConfigMaxBytes, uiCustomizationConfig, type UiCustomizationConfig,
} from '../src/ui-customization/index.js';
import { fixture } from './integration/account-modules/fixture.js';

const basic = () => defaultUiCustomizationConfig('basic');
const instant = '2027-01-01T12:00:00.000Z';
function setup(t: TestContext) {
  const f = fixture();
  t.after(f.close);
  const domain = new Domain(f.db), writer = createCanonicalAccountWriter(f.db);
  const clock = () => Date.parse(instant);
  const service = createUiCustomizationService(domain, writer, clock);
  return { ...f, domain, writer, clock, service };
}

test('revision zero follows app mode without writing a document or history', t => {
  const { db, domain, service, one, two } = setup(t);
  domain.patchDocument<Preferences>(two.accountId, 'preferences', { expectedRevision: 0, appMode: 'advanced' });
  for (const [actor, mode] of [[one, 'basic'], [two, 'advanced']] as const) {
    const view = service.get(actor.accountId);
    assert.deepEqual(view, { revision: 0, derived: true, updatedAt: null, config: defaultUiCustomizationConfig(mode) });
    assert.equal(view.config.home.blocks.find(b => b.type === 'report')?.hidden, mode === 'basic');
    assert.deepEqual(uiCustomizationConfig.parse(view.config), view.config);
  }
  for (const table of ['documents', 'document_revisions'])
    assert.equal(db.prepare('SELECT 1 FROM ' + table + ' WHERE kind=?').get(kind), undefined);
});

test('PUT, whole-section PATCH, reset and replay preserve history and isolate accounts', t => {
  const { db, service, domain, one, two } = setup(t);
  const id = one.accountId, config = basic();
  config.home.blocks.reverse();
  config.theme.preset = 'berry';
  const input = { expectedRevision: 0, config };
  const first = service.put(id, one, 'save', input);
  assert.deepEqual(first, { revision: 1, derived: false, updatedAt: instant, config });
  assert.deepEqual(service.get(id), first);
  const patch = { expectedRevision: 1, coach: { ...config.coach, inputDefault: 'voice' } };
  const second = service.patch(id, one, 'edit', patch);
  assert.deepEqual(second, { ...first, revision: 2, config: { ...config, coach: patch.coach } });
  assert.deepEqual(service.put(id, one, 'save', input), first);
  assert.throws(() => service.put(id, one, 'save', { ...input, config: basic() }), { status: 409, code: 'idempotency_mismatch' });
  assert.throws(() => service.reset(id, one, 'reset', { expectedRevision: 1 }), { status: 409, code: 'stale_revision' });
  assert.deepEqual(service.get(id), second);
  domain.patchDocument<Preferences>(id, 'preferences', { expectedRevision: 0, appMode: 'advanced' });
  const third = service.reset(id, one, 'reset', { expectedRevision: 2 });
  assert.deepEqual(third, { ...first, revision: 3, config: defaultUiCustomizationConfig('advanced') });
  assert.deepEqual(service.patch(id, one, 'edit', patch), second);
  assert.deepEqual(service.get(id), third);
  assert.deepEqual(db.prepare('SELECT revision,data FROM document_revisions WHERE account_id=? AND kind=? ORDER BY revision')
    .all(id, kind), [first, second, third].map(v => ({ revision: v.revision, data: JSON.stringify(v.config) })));
  assert.equal(service.get(two.accountId).revision, 0);
  assert.throws(() => service.put(id, two, 'save', input), { status: 403 });
  assert.equal(service.put(two.accountId, two, 'save', { ...input, config: basic() }).revision, 1);
  assert.deepEqual(service.get(id), third);
});

test('all mounted writes require keys and invalid patches leave revision and key available', async t => {
  const { domain, writer, clock, one } = setup(t);
  const app = new Hono();
  app.onError((e, c) => {
    if (e instanceof DomainError) return c.json(errorBody(e), e.status);
    throw e;
  });
  mountUiCustomizationRoutes(app, { domain, writer, clock, context: () => one });
  const path = '/v1/me/ui-customization';
  const send = (method: string, body: unknown, key?: string) => app.request(path + (method === 'POST' ? '/reset' : ''), {
    method, headers: { 'content-type': 'application/json', ...(key ? { 'idempotency-key': key } : {}) }, body: JSON.stringify(body),
  });
  const put = { expectedRevision: 0, config: basic() };
  const patch = { expectedRevision: 1, theme: basic().theme };
  const reset = { expectedRevision: 2 };
  for (const [method, body] of [['PUT', put], ['PATCH', patch], ['POST', reset]] as const)
    assert.equal((await send(method, body)).status, 400);
  assert.equal((await send('PUT', put, 'put')).status, 200);
  for (const changes of [{}, { theme: { preset: 'coral' } }, { plans: { blocks: [] } }, { extra: true }])
    assert.equal((await send('PATCH', { expectedRevision: 1, ...changes }, 'patch')).status, 422);
  patch.theme.colors.paper = '#000000';
  const invalid = await send('PATCH', patch, 'patch');
  assert.equal(invalid.status, 422);
  assert.match(await invalid.text(), /"path":\["theme","colors","paper"\],"message":"contrast:ink-paper"/);
  patch.theme.colors.paper = null;
  assert.equal((await send('PATCH', patch, 'patch')).status, 200);
  assert.equal((await send('POST', reset, 'reset')).status, 200);
  assert.deepEqual(await (await app.request(path)).json(), { revision: 3, derived: false, updatedAt: instant, config: basic() });
});

test('malformed stored config fails closed', t => {
  const { service, one, db } = setup(t);
  service.reset(one.accountId, one, 'first', { expectedRevision: 0 });
  db.prepare("UPDATE documents SET data='{}' WHERE account_id=? AND kind=?").run(one.accountId, kind);
  assert.throws(() => service.get(one.accountId), { status: 503, code: 'stored_ui_config_invalid' });
});

test('eight preset palettes meet text, selected, pressed and graphic contrast floors', () => {
  assert.equal(Object.keys(themePresets).length, 8);
  for (const preset of Object.keys(themePresets) as (keyof typeof themePresets)[]) {
    const theme = { ...basic().theme, preset };
    const c = resolveUiTheme(theme);
    assert.deepEqual(contrastFailures(theme), [], preset);
    assert.ok(contrast(c.onAction, c.action) >= 4.5 && contrast(c.onAction, c.actionPressed) >= 4.5);
    for (const bg of [c.surface, c.paper, c.selection]) assert.ok(contrast(c.actionText, bg) >= 4.5);
    for (const ink of [c.controlBorder, c.chart, c.chartSecond]) assert.ok(contrast(ink, c.surface) >= 3);
    assert.ok(contrastPairs(theme).every(p => Number.isFinite(p.ratio)));
  }
  const config = basic();
  config.theme.colors.primary = '#e0607a';
  assert.match(uiCustomizationConfig.safeParse(config).error!.message, /contrast:on-action/);
  config.theme.colors.primary = suggestReadableColor(config.theme, 'primary');
  assert.ok(config.theme.colors.primary);
  assert.ok(uiCustomizationConfig.safeParse(config).success);
});

function invalid(edit: (config: UiCustomizationConfig) => void, message?: string) {
  const config = basic();
  edit(config);
  const result = uiCustomizationConfig.safeParse(config);
  assert.equal(result.success, false);
  if (message) assert.ok(result.error.issues.some(i => i.message === message), result.error.message);
}

test('navigation validates destinations, screen count, resolved labels, graphemes and icons', () => {
  const config = basic(), items = config.navigation.items;
  items.push({ destination: 'calendar', icon: 'sun', label: '💪'.repeat(10) });
  assert.ok(uiCustomizationConfig.safeParse(config).success);
  invalid(c => c.navigation.items.push(...items.slice(5), { destination: 'profile', label: null, icon: null }));
  config.navigation.items = [items[0]!, items[2]!];
  assert.ok(uiCustomizationConfig.safeParse(config).success);
  invalid(c => { c.navigation.items.length = 1; });
  invalid(c => { c.navigation.items.length = 2; }, 'two_screens_required');
  invalid(c => c.navigation.items.shift(), 'home_required');
  invalid(c => c.navigation.items.push(items[0]!), 'duplicate_destination');
  invalid(c => { c.navigation.items[1]!.label = 'tODay'; }, 'duplicate_label');
  for (const label of ['💪'.repeat(11), 'a\nb', ' a', 'a\u0000b'])
    invalid(c => { c.navigation.items[0]!.label = label; }, 'label_format');
  invalid(c => Object.assign(c.navigation.items[0]!, { icon: 'unknown' }));
});

test('screen constraints enforce visible and locked blocks, per-type limits and report settings', () => {
  invalid(c => c.home.blocks.forEach(b => { b.hidden = true; }), 'visible_block_required');
  invalid(c => c.home.blocks.push(c.home.blocks[1]!), 'duplicate_block_id');
  invalid(c => c.home.blocks.push(c.plans.blocks[0]!), 'block_not_allowed');
  invalid(c => c.home.blocks.push({ ...c.home.blocks[0]!, id: 'another' }), 'too_many_of_block');
  invalid(c => { c.workouts.blocks[0]!.hidden = true; }, 'locked_block_hidden');
  invalid(c => { c.plans.blocks = [c.home.blocks[1]!]; }, 'locked_block_missing');
  invalid(c => Object.assign(c.home.blocks[1]!.settings, { listDays: 8 }));
  invalid(c => Object.assign(c.home.blocks[0]!, { x: 1 }));
  invalid(c => Object.assign(c.reports.blocks[1]!.settings, { maxReports: 2 }), 'more_than_selected');
  invalid(c => Object.assign(c.reports.blocks[1]!.settings, { range: 'monthly', reportTypes: ['movement_balance'] }),
    'movement_balance_weekly_only');
  invalid(c => c.coach.quickChips.push('log_help', 'log_help'));
});

test('serialized cap measures UTF-8 bytes, including combining marks within a single grapheme', () => {
  invalid(c => { c.navigation.items[0]!.label = 'a' + '\u0301'.repeat(uiConfigMaxBytes / 2); }, 'config_too_large');
});

test('export projection strictly parses documents and the receipt allowlist covers nested keys', () => {
  const forbidden = /password|credential|secret|hash|jws|oauth|otp|hmac|bearer|cookie|token|binding|private.?log|internal|raw.?body|raw.?coach|derived.?plan/i;
  const config = basic();
  config.home.blocks.push({ id: 'summary', type: 'plan_summary', settings: { showMovements: true }, hidden: false },
    { id: 'prompt', type: 'coach_prompt', settings: { style: 'banner' }, hidden: false });
  const projected = projectUiCustomizationDocument(config);
  assert.deepEqual(projected, config);
  assert.notEqual(projected, config);
  assert.throws(() => projectUiCustomizationDocument({ ...config, extra: true }), { code: 'account_export_invalid_data' });
  const allowed = new Set<string>(UI_CUSTOMIZATION_RECEIPT_FIELDS);
  for (const key of allowed) assert.doesNotMatch(key, forbidden);
  function visit(value: unknown): void {
    if (Array.isArray(value)) return value.forEach(visit);
    if (value && typeof value === 'object') for (const [key, child] of Object.entries(value)) {
      assert.ok(allowed.has(key), key);
      visit(child);
    }
  }
  const receipt = { revision: 1, derived: false, updatedAt: instant, config: projected };
  assert.deepEqual(projectUiCustomizationReceipt(receipt), receipt);
  assert.throws(() => projectUiCustomizationReceipt({ ...receipt, extra: true }), { code: 'account_export_invalid_data' });
  visit(receipt);
});

test('storage-cli verifies a stock database after writing a customization', async t => {
  mkdirSync('.scratch', { recursive: true });
  const folder = mkdtempSync(resolve('.scratch/ui-config-'));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  const path = join(folder, 'synthetic.sqlite');
  const { db } = await openStorage(path);
  try {
    const domain = new Domain(db);
    const now = Date.now();
    db.prepare('INSERT INTO "user"(id,name,email,emailVerified,createdAt,updatedAt) VALUES(?,?,?,1,?,?)')
      .run('one', 'one', 'one@synthetic.invalid', now, now);
    const accountId = domain.account('one', 'one');
    db.prepare('INSERT INTO session(id,userId,token,expiresAt,createdAt,updatedAt) VALUES(?,?,?,?,?,?)')
      .run('one', 'one', 'synthetic', now + 600000, now, now);
    createUiCustomizationService(domain, createCanonicalAccountWriter(db)).reset(accountId,
      { accountId, authUserId: 'one', sessionId: 'one', epoch: 0 }, 'create', { expectedRevision: 0 });
  } finally { db.close(); }
  const cli = fileURLToPath(new URL('../src/storage-cli.js', import.meta.url));
  const output = execFileSync(process.execPath, [cli, 'check', path], { encoding: 'utf8' });
  assert.deepEqual(JSON.parse(output), { action: 'check', verified: true });
});

function golden(): { v1: UiCustomizationConfig; v2: UiConfigV2 } {
  return JSON.parse(readFileSync('tests/fixtures/ui-customization-v2.json', 'utf8'));
}

test('v2 negotiation is explicit, read-only, and shares the v1 revision while keeping receipts distinct', async t => {
  const { domain, writer, clock, one, db } = setup(t);
  const app = new Hono();
  app.onError((e, c) => {
    if (e instanceof DomainError) return c.json(errorBody(e), e.status);
    throw e;
  });
  mountUiCustomizationRoutes(app, { domain, writer, clock, context: () => one });
  const path = '/v1/me/ui-customization';
  const send = (version: string, method = 'GET', body?: unknown) =>
    app.request(path + (method === 'POST' ? '/reset' : '') + version, { method,
      headers: { 'content-type': 'application/json', 'idempotency-key': 'shared' },
      ...(method !== 'GET' ? { body: JSON.stringify(body) } : {}) });
  const query = '?version=2', input = { expectedRevision: 0, config: basic() };
  for (const version of ['?version=', '?version=3', '?version=02', '?version=1&version=2']) {
    for (const method of ['GET', 'PUT', 'PATCH', 'POST']) {
      const result = await send(version, method, input);
      assert.equal(result.status, 422);
      assert.deepEqual((await result.json() as { error: { code: string } }).error.code, 'unsupported_version');
    }
  }
  assert.equal(await (await send('')).text(), await (await send('?version=1')).text());
  assert.deepEqual(await (await send(query)).json(), { revision: 0, derived: true, updatedAt: null, config: upgrade(basic()) });
  const legacy = await (await send('', 'PUT', input)).text();
  const read = await send(query);
  assert.deepEqual(await read.json(), { revision: 1, derived: false, updatedAt: instant, config: upgrade(basic()) });
  assert.equal(db.prepare('SELECT data FROM documents WHERE kind=?').pluck().get(kind), JSON.stringify(uiCustomizationConfig.parse(input.config)));
  const { v2, v1 } = golden();
  const save = { expectedRevision: 1, config: v2 };
  const response = await send(query, 'PUT', save);
  assert.equal(response.status, 200);
  const saved = await response.text();
  assert.deepEqual(JSON.parse(saved).config, v2);
  assert.equal(await (await send('?version=1', 'PUT', input)).text(), legacy);
  assert.deepEqual(await (await send('')).json(), { revision: 2, derived: false, updatedAt: instant, config: v1 });
  const stale = await send(query, 'PATCH', { expectedRevision: 1, screens: [] });
  assert.equal(stale.status, 409);
  assert.match(await stale.text(), /stale_revision/);
  const mismatch = await send(query, 'PUT', { ...save, config: upgrade(basic()) });
  assert.equal(mismatch.status, 409);
  assert.match(await mismatch.text(), /idempotency_mismatch/);
  assert.equal((await send(query, 'PATCH', { expectedRevision: 2, screens: [] })).status, 422);
  assert.equal((await send(query, 'PATCH', { expectedRevision: 2, appearance: { ...v2.appearance, figure: 'illustrated' } })).status, 200);
  assert.deepEqual(await (await send(query, 'POST', { expectedRevision: 3 })).json(),
    { revision: 4, derived: false, updatedAt: instant, config: upgrade(basic()) });
  assert.equal(await (await send(query, 'PUT', save)).text(), saved);
});

test('v1 edits retain unprojected tabs, report pieces, grouped limits and screens or fail atomically', t => {
  const { service, one } = setup(t), id = one.accountId;
  const { v1, v2 } = golden();
  service.v2.put(id, one, 'init', { expectedRevision: 0, config: v2 });
  const edit = structuredClone(v1);
  edit.home.blocks.reverse();
  edit.navigation.items[0]!.label = 'Now';
  edit.reports.blocks[0]!.hidden = true;
  service.put(id, one, 'edit', { expectedRevision: 1, config: edit });
  const after = service.v2.get(id).config;
  assert.deepEqual(after.navigation.items.slice(1), v2.navigation.items.slice(1));
  assert.deepEqual(after.home.blocks.slice(edit.home.blocks.length), v2.home.blocks.slice(edit.home.blocks.length));
  assert.deepEqual(after.reports.blocks.slice(1), v2.reports.blocks.slice(1));
  assert.deepEqual(after.appearance, v2.appearance);
  assert.deepEqual(after.screens, v2.screens);
  const theme = basic().theme;
  service.patch(id, one, 'theme', { expectedRevision: 2, theme });
  assert.deepEqual(service.v2.get(id).config, { ...after, theme });
  const conflict = structuredClone(edit.navigation);
  conflict.items[0]!.label = 'History';
  assert.throws(() => service.patch(id, one, 'nav', { expectedRevision: 3, navigation: conflict }), { status: 422 });
  assert.equal(service.v2.get(id).revision, 3);
  service.reset(id, one, 'default', { expectedRevision: 3 });
  assert.deepEqual(service.v2.get(id).config, { ...upgrade(basic()), appearance: v2.appearance, screens: v2.screens });
});

test('v2 validates screen identity, labels, visibility, limits and locked blocks', () => {
  const { v2 } = golden();
  assert.deepEqual(v2Config.parse(v2), v2);
  for (const edit of [
    (c: UiConfigV2) => { c.screens[0]!.id = 's_Upper'; },
    c => c.screens.push(c.screens[0]!),
    c => { c.screens[0]!.title = 'history'; },
    c => { c.screens[0]!.title = 'x'.repeat(21); },
    c => { c.screens[0]!.title = ' x'; },
    c => { c.screens[0]!.blocks = []; },
    c => { c.screens[0]!.blocks.forEach(b => { b.hidden = true; }); },
    c => { c.screens[0]!.blocks[1]!.id = c.screens[0]!.blocks[0]!.id; },
    c => { c.screens[0]!.blocks[0] = c.home.blocks[0]!; },
    c => { c.screens[0]!.blocks.push({ ...c.home.blocks[1]!, id: 'extra' }); },
    c => { c.screens[0]!.blocks[8] = { ...c.screens[0]!.blocks[0]!, id: 'extra' }; },
    c => c.home.blocks.push({ ...c.home.blocks[2]!, id: 'extra' }),
    c => { c.workouts.blocks[0]!.hidden = true; },
    c => { c.plans.blocks.shift(); },
    c => { c.navigation.items[1]!.destination = 'screen:s_missing'; },
    c => Object.assign(c.appearance, { appMode: 'basic' }),
    c => Object.assign(c.screens[0]!.blocks[6]!.settings, { range: 'monthly' }),
  ] satisfies Array<(c: UiConfigV2) => unknown>) {
    const config = structuredClone(v2);
    edit(config);
    assert.equal(v2Config.safeParse(config).success, false, String(edit));
  }
});

test('projection pads destinations without label collisions and retains a visible block past the legacy limit', () => {
  const { v2 } = golden();
  v2.navigation.items = v2.navigation.items.slice(0, 2);
  v2.navigation.items[0]!.label = 'Workout';
  v2.home.blocks.forEach(b => { b.hidden = true; });
  v2.home.blocks.at(-1)!.hidden = false;
  const expected = projectV2ToV1(v2Config.parse(v2));
  assert.deepEqual(expected.navigation.items.map(i => i.destination), ['home', 'workouts']);
  assert.ok(expected.home.blocks.some(b => !b.hidden));
  assert.deepEqual(uiCustomizationConfig.parse(expected), expected);
  v2.navigation.items[1]!.destination = 'screen:s_stats';
  assert.deepEqual(projectV2ToV1(v2Config.parse(v2)), expected);
});

test('v2 checks submitted and merged UTF-8 bytes and bounds the legacy view', t => {
  const { service, one } = setup(t), id = one.accountId;
  const config = upgrade(basic());
  const size = () => Buffer.byteLength(JSON.stringify(config));
  const item = config.navigation.items[0]!;
  item.label = 'x';
  item.label += '\u0301'.repeat(Math.floor((v2MaxBytes - size()) / 2));
  if (size() < v2MaxBytes) item.label += 'x';
  assert.equal(size(), v2MaxBytes);
  service.v2.put(id, one, 'big', { expectedRevision: 0, config });
  assert.ok(Buffer.byteLength(JSON.stringify(service.get(id).config)) <= uiConfigMaxBytes);
  const patch = { expectedRevision: 1, screens: golden().v2.screens };
  assert.throws(() => service.v2.patch(id, one, 'patch', patch), { status: 422 });
  item.label += 'y';
  assert.throws(() => service.v2.put(id, one, 'large', { expectedRevision: 1, config }), { status: 422 });
  assert.throws(() => service.v2.patch(id, one, 'patch', { ...patch, navigation: config.navigation }), { status: 422 });
  assert.equal(service.v2.get(id).revision, 1);
});
