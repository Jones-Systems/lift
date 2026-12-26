const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), ts = require('typescript');
const { transpileCached } = require('../../integration/tests/fixtures/transpile-cache.cjs');
const filename = path.join(__dirname, '../replyFields.ts'), module_ = { exports: {} };
new Function('require', 'module', 'exports', transpileCached(ts, filename, fs.readFileSync(filename, 'utf8'), {
  module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
}))(name => { throw Error('Unexpected runtime dependency: ' + name); }, module_, module_.exports);
const { replyFields, replyItems, newerThanApp } = module_.exports;

test('a reply needs every field, and a new object holds only the fields that are read', () => {
  const reply = { status: 'saved', count: 2, addedLater: { a: 1 }, regionId: 'eu', assetId: 'x', note: null };
  const read = replyFields(reply, ['status', 'count'], { optional: ['note', 'absent'] });
  assert.deepEqual(read, { status: 'saved', count: 2, note: null }); assert.notEqual(read, reply);
  assert.equal(replyFields({ status: 'saved' }, ['status', 'count']), null);
});

test('a field of another variant refuses the reply', () => {
  const others = ['status', 'code', 'receiptNumber'];
  assert.deepEqual(replyFields({ status: 'refused', code: 'late' }, ['status', 'code'], { others }), { status: 'refused', code: 'late' });
  assert.equal(replyFields({ status: 'refused', code: 'late', receiptNumber: 1 }, ['status', 'code'], { others }), null);
});

test('a name that identifies something must be what was asked for', () => {
  const asked = { accountId: 'mine', productId: 'plus' };
  assert.deepEqual(replyFields({ status: 'saved', accountId: 'mine' }, ['status'], { asked }), { status: 'saved' });
  assert.equal(replyFields({ status: 'saved', accountId: 'other' }, ['status'], { asked }), null);
  // The same for a field the reply always has, and for a name that nothing was asked about.
  assert.equal(replyFields({ status: 'saved', productId: 'other' }, ['status', 'productId'], { asked }), null);
  for (const name of ['id', 'key', 'accountId', 'ownerAccountId', 'userId', 'transactionId', 'originalTransactionId', 'productId', 'planId',
    'workoutSessionId', 'sessionId', 'setId', 'occurrenceId', 'measurementId', 'assessmentId', 'bodyScanId', 'decisionId', 'commandId', 'idempotencyKey'])
    assert.equal(replyFields({ status: 'saved', [name]: 'x' }, ['status']), null, name);
});

test('only plain data is read, and no getter runs', () => {
  let ran = 0;
  const getter = Object.defineProperty({ status: 'saved' }, 'addedLater', { enumerable: true, get() { ran++; return 1; } });
  for (const reply of [null, undefined, 'saved', [], ['status'], getter, { status: 'saved', [Symbol('hidden')]: 1 },
    Object.assign(Object.create({ status: 'saved' }), { other: 1 }), Object.defineProperty({ status: 'saved' }, 'hidden', { value: 1 })])
    assert.equal(replyFields(reply, ['status']), null);
  assert.equal(ran, 0);
});

test('one item newer than the app is left out and logged, and the rest of the list is read', t => {
  const warn = t.mock.method(console, 'warn', () => {});
  const read = item => {
    if (item.kind === 'later') throw newerThanApp(Error('newer'));
    if (item.kind !== 'known') throw Error('broken');
    return item.id;
  };
  const known = { id: 'a', kind: 'known' }, later = { id: 'b', kind: 'later', accountId: 'mine', deleted: false }, asked = { accountId: 'mine', deleted: false };
  assert.deepEqual(replyItems('plan', [known, later, { ...known, id: 'c' }], read, { asked, needed: ['accountId'], keep: ['kind'] }), { items: ['a', 'c'], newer: [{ kind: 'later', id: 'b' }] });
  assert.deepEqual(warn.mock.calls.map(call => call.arguments), [['Left out one item newer than this app: plan b']]);
  // A broken item is a fault of the server, which no update of the app would fix.
  assert.throws(() => replyItems('plan', [known, { id: 'b', kind: 2 }], read), /broken/);
  // A newer item that has no ID, or is about something else, refuses the list like any other.
  for (const change of [{ id: undefined }, { id: 7 }, { id: 'two words' }, { accountId: 'other' }, { accountId: undefined }, { ownerAccountId: 'other' },
    { userId: 'other' }, { deleted: true }])
    assert.throws(() => replyItems('plan', [known, { ...later, ...change }], read, { asked, needed: ['accountId'] }), /newer/, JSON.stringify(change));
  assert.throws(() => replyItems('plan', [later], read), /newer/); // Names an account nobody asked about.
  assert.equal(warn.mock.callCount(), 1);
});
