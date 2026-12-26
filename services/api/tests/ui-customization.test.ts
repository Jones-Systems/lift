import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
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
  uiConfigMaxBytes, uiCustomizationConfig, type UiCustomizationConfig,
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
