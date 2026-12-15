import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STATUS_CODEC_V1, STATUS_CODEC_LIMITS, StatusCodecError,
  parseStatusBindingV1, parseStatusEvidenceV1, parseStatusProjectionV1,
  serializeStatusBindingV1, serializeStatusEvidenceV1, serializeStatusProjectionV1,
  statusBindingIdV1, statusEvidenceIdV1, statusProjectionIdV1,
  compareStatusEvidenceV1, reduceStatusEvidenceV1,
  type StatusBindingV1, type StatusEvidenceV1, type StatusObservationV1, type StatusProjectionV1,
} from '../../src/purchases/status-codec.js';

// Synthetic normalized records exercise shape and order only, never Apple proof or caller authority.
const hex = (n: number): string => n.toString(16).padStart(64, '0');
const uuid = '11111111-1111-4111-8111-111111111111';
function binding(): StatusBindingV1 {
  return {
    version: STATUS_CODEC_V1.binding,
    owner: { accountId: uuid, appAccountToken: uuid, originalTransactionId: '10000', bundleId: 'com.form.test', environment: 'Sandbox' },
    authActorDigest: hex(1), epoch: 1, nativeStoreDigest: hex(2), generation: 'generation-1',
    schemaCohort: 'selected-subscription-status-27', schemaDigest: hex(3), authorityId: 'authority-1', authoritySchema: 'authority-v1',
    suppression: { sequence: 1, headDigest: hex(4) },
    continuity: { revision: 1, highWaterMs: 100, digest: hex(5), restoreBoundaryMs: 0 },
  };
}
function status(tx = 100, renewal = 100): StatusObservationV1 {
  return {
    version: STATUS_CODEC_V1.evidence, kind: 'status', bindingId: statusBindingIdV1(binding()),
    originalTransactionId: '10000', requestId: 'request-1', recordedAtMs: 150,
    status: 'active', subscriptionGroupIdentifier: 'group-1',
    transaction: { transactionId: '10001', productId: 'form.plus.month', purchaseDate: 10, signedDate: tx,
      expiresDate: 1000, revocationDate: null, isUpgraded: false },
    renewal: { productId: 'form.plus.month', autoRenewProductId: null, signedDate: renewal,
      autoRenewStatus: 1, isInBillingRetryPeriod: false, gracePeriodExpiresDate: null },
    transactionProofHash: hex(tx), renewalProofHash: hex(renewal), providerResponseDigest: hex(6),
    normalizedClaimDigest: hex(tx * 1000 + renewal),
  };
}
function records(): StatusEvidenceV1[] {
  const s = status();
  const base = { version: s.version, bindingId: s.bindingId, originalTransactionId: s.originalTransactionId,
    requestId: s.requestId, recordedAtMs: s.recordedAtMs };
  return [
    { ...base, kind: 'dispatch', requestKeyDigest: hex(7), capturedRevision: 0,
      issuedAtMs: 100, deadlineAtMs: 200, rateWindowStartMs: 0, rateOrdinal: 1 },
    s,
    { ...base, kind: 'history', page: { handle: 'history-1', pageIndex: 0, pageDigest: hex(8) },
      transactionProofHashes: [hex(100)], renewalProofHashes: [hex(100)], reason: 'ledger_changed' },
    { ...base, kind: 'notification', notificationId: uuid, payloadDigest: hex(9),
      transactionProofHashes: [hex(100)], renewalProofHashes: [], reason: 'notification_changed' },
    { ...base, kind: 'outcome', outcome: 'observed', reason: 'observed', producerSettlement: 'settled_success',
      observationIds: [statusEvidenceIdV1(s)], resultingRevision: 1 },
  ];
}
function projection(): StatusProjectionV1 {
  return { version: STATUS_CODEC_V1.projection, bindingId: statusBindingIdV1(binding()), originalTransactionId: '10000',
    revision: 1, observationId: statusEvidenceIdV1(status()), ledgerFingerprintDigest: hex(10), result: 'held',
    reason: 'held', validUntilMs: null, activeDispatchObservationId: null };
}
function reversed(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(reversed);
  if (value !== null && typeof value === 'object') return Object.fromEntries(Object.entries(value).reverse().map(([k, v]) => [k, reversed(v)]));
  return value;
}
const rejects = (effect: () => unknown) => assert.throws(effect, (e: unknown) => {
  assert.ok(e instanceof StatusCodecError);
  assert.equal(e.message, 'Invalid subscription status record');
  return true;
});

test('all seven record domains round trip canonically with deterministic key order and exact identity', () => {
  const triples = [
    [binding(), parseStatusBindingV1, serializeStatusBindingV1, statusBindingIdV1],
    ...records().map(v => [v, parseStatusEvidenceV1, serializeStatusEvidenceV1, statusEvidenceIdV1] as const),
    [projection(), parseStatusProjectionV1, serializeStatusProjectionV1, statusProjectionIdV1],
  ] as const;
  // Fixed vectors bind every documented domain, NUL separator and canonical UTF-8 encoding.
  const expected = [
    '2f298ff70faa9ca7b130ca482ea706fc476d1e6f064818c4fe2556c754863284',
    '4d4157c9fd73a469d524c45f73688c462ec91d9793766fe73a50fee4a2f70481',
    '39b642541a72a57c1f334419b6a7e9649325229dbd3a57a433abfa81c149eb49',
    '2f7093000ce30841f5675aceab6c649756d7bcf6aa432d0e488d33c1804d9655',
    '15815326d3fc3b8a59e8773c5a110ffe8d53ae266e3b96d4b206ea7fb2248bfa',
    'ed56385484c573519fd49d0bf357701aba55c76a271e311a13c1376fbe28108d',
    '517dc5a2c8ee03fc48363d3320b353d966441fed8d530064c71e4ab7a0e45b4c',
  ];
  const ids = new Set<string>();
  let vectorIndex = 0;
  for (const [value, parse, serialize, identity] of triples) {
    const canonical = serialize(value);
    assert.equal(serialize(parse(canonical)), canonical);
    assert.equal(serialize(reversed(value)), canonical);
    assert.equal(identity(reversed(value)), identity(value));
    assert.equal(serialize(' \n' + canonical + '\t'), canonical);
    assert.match(identity(value), /^[0-9a-f]{64}$/);
    assert.equal(identity(value), expected[vectorIndex++]);
    ids.add(identity(value));
  }
  assert.equal(ids.size, 7);
});

test('binding identities cover every owner, actor, schema, native, suppression and continuity field', () => {
  const b = binding();
  const changes: StatusBindingV1[] = [
    { ...b, owner: { ...b.owner, accountId: 'account-2' } },
    { ...b, owner: { ...b.owner, appAccountToken: '22222222-2222-4222-8222-222222222222' } },
    { ...b, owner: { ...b.owner, originalTransactionId: '20000' } },
    { ...b, owner: { ...b.owner, bundleId: 'com.form.other' } },
    { ...b, authActorDigest: hex(11) }, { ...b, epoch: 2 }, { ...b, nativeStoreDigest: hex(12) },
    { ...b, generation: 'generation-2' }, { ...b, schemaDigest: hex(13) }, { ...b, authorityId: 'authority-2' },
    { ...b, authoritySchema: 'authority-v2' }, { ...b, suppression: { ...b.suppression, sequence: 2 } },
    { ...b, suppression: { ...b.suppression, headDigest: hex(14) } },
    { ...b, continuity: { ...b.continuity, revision: 2 } }, { ...b, continuity: { ...b.continuity, highWaterMs: 101 } },
    { ...b, continuity: { ...b.continuity, digest: hex(15) } }, { ...b, continuity: { ...b.continuity, restoreBoundaryMs: 1 } },
  ];
  assert.equal(new Set([b, ...changes].map(statusBindingIdV1)).size, changes.length + 1);
  rejects(() => parseStatusBindingV1({ ...b, schemaCohort: 'selected-action-reauthentication-26' }));
});

test('evidence/projection hashes cover receipt, proofs, pointers, revision, decision and cutoff', () => {
  const s = status();
  const changes = [
    { ...s, bindingId: hex(90) }, { ...s, requestId: 'request-2' }, { ...s, originalTransactionId: '20000' },
    { ...s, recordedAtMs: 151 }, { ...s, transactionProofHash: hex(91) }, { ...s, renewalProofHash: hex(92) },
    { ...s, providerResponseDigest: hex(93) }, { ...s, normalizedClaimDigest: hex(94) },
    { ...s, transaction: { ...s.transaction, expiresDate: 1001 } },
  ];
  assert.equal(new Set([s, ...changes].map(statusEvidenceIdV1)).size, changes.length + 1);
  const p = projection();
  for (const changed of [{ ...p, revision: 2 }, { ...p, observationId: hex(16) }, { ...p, activeDispatchObservationId: hex(17) },
    { ...p, ledgerFingerprintDigest: hex(18) }, { ...p, result: 'inactive' }, { ...p, validUntilMs: 1000 }, { ...p, reason: 'stale' }]) {
    assert.notEqual(statusProjectionIdV1(changed), statusProjectionIdV1(p));
  }
});

test('parser copies and deeply freezes ordinary/null-prototype input without invoking hooks', () => {
  const raw = status();
  const copy = parseStatusEvidenceV1(raw);
  assert.notEqual(copy, raw);
  assert.equal(copy.kind, 'status');
  if (copy.kind !== 'status') throw new Error('fixture');
  assert.ok(Object.isFrozen(copy)); assert.ok(Object.isFrozen(copy.transaction));
  assert.equal(Object.getPrototypeOf(copy), null);
  assert.equal(serializeStatusEvidenceV1(Object.assign(Object.create(null), raw)), serializeStatusEvidenceV1(raw));
  assert.throws(() => { (copy.transaction as { signedDate: number }).signedDate = 900; }, TypeError);
  rejects(() => parseStatusEvidenceV1({ ...raw, toJSON() { throw new Error('must not run'); } }));
});

test('every record rejects missing/unknown keys, wrong version and discriminant', () => {
  for (const value of [binding(), ...records(), projection()]) {
    const parse = value.version === STATUS_CODEC_V1.binding ? parseStatusBindingV1
      : value.version === STATUS_CODEC_V1.projection ? parseStatusProjectionV1 : parseStatusEvidenceV1;
    for (const key of Object.keys(value)) {
      const changed: Record<string, unknown> = { ...value }; delete changed[key];
      rejects(() => parse(changed));
    }
    rejects(() => parse({ ...value, extra: true }));
    rejects(() => parse({ ...value, version: 'form.subscription-status.evidence/v2' }));
  }
  rejects(() => parseStatusEvidenceV1({ ...status(), kind: 'constructor' }));
  rejects(() => parseStatusEvidenceV1({ ...status(), transaction: { ...status().transaction, proof: 'raw' } }));
  rejects(() => parseStatusBindingV1({ ...binding(), owner: { ...binding().owner, verified: true } }));
  rejects(() => parseStatusProjectionV1({ ...projection(), verified: true }));
});

test('untrusted accessors, symbols, hidden keys, inherited fields, custom prototypes and proxies fail without executing hooks', () => {
  let touched = false;
  const getter = { ...status() };
  Object.defineProperty(getter, 'transaction', { enumerable: true, get() { touched = true; return {}; } });
  const hidden = { ...status() }; Object.defineProperty(hidden, 'secret', { value: 'never', enumerable: false });
  const symbolic = { ...status(), [Symbol('secret')]: true };
  const inherited = Object.create(status());
  const protoKey = Object.assign(Object.create(null), status(), { ['__proto__']: {} });
  const proxy = new Proxy(status(), { ownKeys() { touched = true; throw new Error('must not run'); } });
  for (const value of [getter, hidden, symbolic, inherited, protoKey, proxy, new Date(), new Map(), new Set()]) {
    rejects(() => parseStatusEvidenceV1(value));
  }
  assert.equal(touched, false);
  const cycle: Record<string, unknown> = { ...status() }; cycle.cycle = cycle;
  rejects(() => parseStatusEvidenceV1(cycle));
  for (const bad of [undefined, null, true, 1, () => status(), 1n, Symbol('record'), []]) rejects(() => parseStatusEvidenceV1(bad));
});

test('unsafe, nonfinite, negative and out-of-Date-range numbers and coercions are rejected', () => {
  for (const n of [NaN, Infinity, -Infinity, Number.MAX_SAFE_INTEGER + 1, -1, -0, 1.5, 8_640_000_000_000_001, '100', undefined, new Date(100)]) {
    rejects(() => parseStatusEvidenceV1({ ...status(), transaction: { ...status().transaction, signedDate: n } }));
  }
  for (const n of [0, 8_640_000_000_000_000]) {
    const result = parseStatusEvidenceV1({ ...status(), transaction: { ...status().transaction, signedDate: n } });
    assert.equal(result.kind, 'status');
  }
  rejects(() => parseStatusBindingV1({ ...binding(), epoch: -1 }));
  rejects(() => parseStatusEvidenceV1({ ...status(), renewal: { ...status().renewal, autoRenewStatus: true } }));
  rejects(() => parseStatusEvidenceV1({ ...status(), transaction: { ...status().transaction, isUpgraded: 1 } }));
});

test('IDs, digests, enums, secrets and malformed Unicode cannot escape the closed fields', () => {
  for (const id of ['', 'x'.repeat(129), 'contact@example.invalid', 'a b', '../escape', 'é', '\ud800']) {
    rejects(() => parseStatusEvidenceV1({ ...status(), requestId: id }));
  }
  for (const hash of ['a'.repeat(63), 'A'.repeat(64), 'g'.repeat(64), 'a.b.c', null]) {
    rejects(() => parseStatusEvidenceV1({ ...status(), transactionProofHash: hash }));
  }
  for (const key of ['rawJws', 'privateKey', 'certificate', 'providerToken', 'contact', 'sessionToken', 'actionGrant', 'error', 'verified']) {
    rejects(() => serializeStatusEvidenceV1({ ...status(), [key]: 'sensitive-value-must-not-appear' }));
  }
  rejects(() => parseStatusEvidenceV1({ ...status(), status: 'REFUND_REVERSED' }));
  rejects(() => parseStatusEvidenceV1({ ...records()[4], reason: 'sensitive-value-must-not-appear' }));
  rejects(() => parseStatusBindingV1({ ...binding(), owner: { ...binding().owner, appAccountToken: 'not-a-uuid' } }));
  rejects(() => parseStatusEvidenceV1({ ...status(), renewal: { ...status().renewal, productId: 'x'.repeat(257) } }));
});

test('JSON text rejects duplicates at every depth including escaped-equivalent keys, malformed tokens and trailing data', () => {
  const json = serializeStatusEvidenceV1(status());
  for (const bad of [
    json.replace('"kind":"status"', '"kind":"status","kind":"status"'),
    json.replace('"kind":"status"', '"kind":"status","k\\u0069nd":"status"'),
    json.replace('"signedDate":100', '"signedDate":100,"signedDate":100'),
    json.replace('"signedDate":100', '"signedDate":-0'),
    json.replace('"signedDate":100', '"signedDate":1e999'),
    json.replace('"signedDate":100', '"signedDate":01'),
    json.replace('"signedDate":100', '"signedDate":1e-999'),
    json.replace('"signedDate":100', '"signedDate":1.00000000000000000001'),
    json.replace('"signedDate":100', '"signedDate":1e0'),
    json + '{}', json.slice(0, -1), json.replace('"kind":"status"', '"kind":undefined'),
    '{"__proto__":{}}', '{"prototype":{}}', '{"constructor":{}}', '[1,]', '{"a":1,}', 'NaN', '\ufeff' + json,
    json.replace('"request-1"', '"bad\\ud800"'),
  ]) rejects(() => parseStatusEvidenceV1(bad));
  assert.equal(serializeStatusEvidenceV1(json.replace('"kind":"status"', '"k\\u0069nd":"status"')), json);
});

test('byte, string, depth, node, key and container bounds reject before schema processing', () => {
  rejects(() => parseStatusEvidenceV1(' '.repeat(STATUS_CODEC_LIMITS.bytes + 1)));
  rejects(() => parseStatusEvidenceV1({ ...status(), requestId: 'x'.repeat(60_001) }));
  rejects(() => parseStatusEvidenceV1({ ...status(), requestId: '😀'.repeat(15_001) }));
  rejects(() => parseStatusEvidenceV1({ oversized: Array.from({ length: 18 }, () => 'x'.repeat(60_000)) }));
  let nested: unknown = 0;
  for (let i = 0; i < 13; i++) nested = { nested };
  rejects(() => parseStatusEvidenceV1(nested));
  rejects(() => parseStatusEvidenceV1(Array.from({ length: 100 }, () => Array(100).fill(0))));
  rejects(() => parseStatusEvidenceV1(Object.fromEntries(Array.from({ length: 33 }, (_, n) => ['key' + n, 0]))));
  const outcome = records()[4]!;
  rejects(() => parseStatusEvidenceV1({ ...outcome, observationIds: Array.from({ length: 101 }, (_, n) => hex(n)) }));
  rejects(() => parseStatusEvidenceV1({ ...outcome, observationIds: [hex(1), hex(1)] }));
  const sparse = new Array(1);
  const accessor = [hex(1)]; Object.defineProperty(accessor, '0', { get() { throw new Error('must not run'); } });
  const extra = [hex(1)]; Object.defineProperty(extra, 'extra', { value: 1 });
  for (const observationIds of [sparse, accessor, extra]) rejects(() => parseStatusEvidenceV1({ ...outcome, observationIds }));
  const largest = { ...outcome, observationIds: Array.from({ length: 100 }, (_, n) => hex(n)) };
  assert.equal(parseStatusEvidenceV1(largest).kind, 'outcome');
});

test('parse/serialization never assert correlation, provenance, currentness or access', () => {
  const inconsistent = { ...status(), renewal: { ...status().renewal, productId: 'other.product' } };
  assert.equal(parseStatusEvidenceV1(inconsistent).kind, 'status');
  const inactive = { ...projection(), result: 'active', observationId: null, validUntilMs: null };
  assert.equal(parseStatusProjectionV1(inactive).result, 'active');
  // These assertions document the caller's mandatory correlation/guard boundary; parsed facts are data.
  assert.equal(Object.hasOwn(parseStatusEvidenceV1(status()), 'verified'), false);
});

test('different heads use purchase chronology even when transaction IDs suggest the reverse', () => {
  const a = status();
  const successor = { ...status(90, 90), transaction: { ...status(90, 90).transaction, transactionId: '1', purchaseDate: 20, expiresDate: 21 } };
  assert.equal(compareStatusEvidenceV1(a, successor).relation, 'newer');
  assert.equal(compareStatusEvidenceV1(successor, a).relation, 'older');
  const equalDate = { ...successor, transaction: { ...successor.transaction, purchaseDate: 10 } };
  assert.equal(compareStatusEvidenceV1(a, equalDate).relation, 'ambiguous');
  assert.equal(reduceStatusEvidenceV1([a, equalDate]).state, 'ambiguous');
  const reduction = reduceStatusEvidenceV1([a, successor]);
  assert.equal(reduction.head?.transaction.transactionId, '1');
  assert.equal(reduction.head?.transaction.expiresDate, 21);
});

test('same-head signed pairs form a partial order; request/time cannot break an incomparable pair', () => {
  const a = status();
  for (const [tx, renewal] of [[110, 100], [100, 110], [110, 110]]) {
    const b = status(tx, renewal);
    assert.equal(compareStatusEvidenceV1(a, b).relation, 'newer');
    assert.equal(compareStatusEvidenceV1(b, a).relation, 'older');
  }
  const mixed = { ...status(90, 110), recordedAtMs: 9000, requestId: 'request-later' };
  assert.equal(compareStatusEvidenceV1(a, mixed).relation, 'held');
  assert.equal(compareStatusEvidenceV1(mixed, a).relation, 'held');
  assert.equal(reduceStatusEvidenceV1([a, mixed, status(120, 120)]).state, 'held');
});

test('exact semantic/proof replay retains the first fact and original receipt', () => {
  const a = status();
  const replay = { ...a, requestId: 'request-2', recordedAtMs: 9000 };
  assert.equal(compareStatusEvidenceV1(a, replay).relation, 'replay');
  assert.notEqual(statusEvidenceIdV1(a), statusEvidenceIdV1(replay));
  const reduced = reduceStatusEvidenceV1([a, replay]);
  assert.equal(reduced.state, 'selected');
  assert.equal(reduced.head?.recordedAtMs, 150);
  assert.equal(reduced.head?.requestId, 'request-1');
});

test('equal signed versions with changed claims/status/proofs/response are retained conflicts', () => {
  const a = status();
  for (const b of [
    { ...a, status: 'expired' }, { ...a, transactionProofHash: hex(90) }, { ...a, renewalProofHash: hex(91) },
    { ...a, normalizedClaimDigest: hex(92) }, { ...a, providerResponseDigest: hex(93) },
    { ...a, transaction: { ...a.transaction, expiresDate: 1100 } },
    { ...a, renewal: { ...a.renewal, autoRenewStatus: 0 } },
  ]) {
    assert.equal(compareStatusEvidenceV1(a, b).relation, 'conflict');
    assert.equal(reduceStatusEvidenceV1([a, b, status(120, 120)]).state, 'conflict');
  }
  const changedTxAtSameVersion = { ...status(100, 110), transaction: { ...a.transaction, expiresDate: 1100 } };
  assert.equal(compareStatusEvidenceV1(a, changedTxAtSameVersion).relation, 'conflict');
});

test('immutable head mutations and cross-lineage/binding comparisons never choose a winner', () => {
  const a = status();
  for (const transaction of [{ ...a.transaction, purchaseDate: 20 }, { ...a.transaction, productId: 'other.product' }]) {
    assert.equal(compareStatusEvidenceV1(a, { ...a, transaction }).relation, 'conflict');
  }
  assert.equal(compareStatusEvidenceV1(a, { ...a, subscriptionGroupIdentifier: 'group-2' }).relation, 'conflict');
  for (const other of [{ ...a, originalTransactionId: '20000' }, { ...a, bindingId: hex(90) }]) {
    assert.equal(compareStatusEvidenceV1(a, other).relation, 'held');
    assert.equal(reduceStatusEvidenceV1([a, other]).state, 'held');
  }
  rejects(() => compareStatusEvidenceV1(a, records()[0]));
});

test('revocation and upgrade stay sticky for the same transaction, without a permanent lineage ban', () => {
  const a = status();
  for (const denial of [{ ...a, transaction: { ...a.transaction, revocationDate: 50 } },
    { ...a, transaction: { ...a.transaction, isUpgraded: true } }]) {
    assert.equal(compareStatusEvidenceV1(denial, status(110, 110)).relation, 'conflict');
    assert.equal(compareStatusEvidenceV1(status(110, 110), denial).relation, 'conflict');
    const reduced = reduceStatusEvidenceV1([denial, status(110, 110)]);
    assert.equal(reduced.head, null);
    assert.ok(reduced.stickyRevoked || reduced.stickyUpgraded);
    const successor = { ...status(110, 110), transaction: { ...status(110, 110).transaction, transactionId: '2', purchaseDate: 20 } };
    assert.equal(compareStatusEvidenceV1(denial, successor).relation, 'newer');
    const next = reduceStatusEvidenceV1([denial, successor]);
    assert.equal(next.head?.transaction.transactionId, '2');
    assert.equal(next.stickyRevoked, false); assert.equal(next.stickyUpgraded, false);
  }
});

test('bounded reduction is order-independent for signed successors and keeps no head on conflicts', () => {
  const a = status(), b = status(110, 110), c = status(120, 120);
  for (const values of [[a, b, c], [c, a, b], [b, c, a]]) {
    assert.equal(reduceStatusEvidenceV1(values).head?.transaction.signedDate, 120);
  }
  assert.equal(reduceStatusEvidenceV1([]).state, 'empty');
  rejects(() => reduceStatusEvidenceV1(Array(101).fill(a)));
  const otherOldHead = { ...a, transaction: { ...a.transaction, transactionId: 'old-ambiguous' } };
  const newHead = { ...c, transaction: { ...c.transaction, transactionId: 'new-head', purchaseDate: 20 } };
  assert.equal(reduceStatusEvidenceV1([a, otherOldHead, newHead]).head?.transaction.transactionId, 'new-head');
});

// Seeded property checks. Each case derives from PROPERTY_SEED + its index, so a failure message replays exactly.
const PROPERTY_SEED = 0x5eed2026;
const PROPERTY_CASES = 300;
type Random = ReturnType<typeof seeded>;
function seeded(seed: number) {
  let state = seed >>> 0;
  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (min: number, max: number): number => min + Math.floor(next() * (max - min + 1));
  const pick = <T>(values: readonly T[]): T => values[int(0, values.length - 1)]!;
  const shuffle = <T>(values: readonly T[]): T[] => {
    const copy = [...values];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = int(0, i);
      [copy[i], copy[j]] = [copy[j]!, copy[i]!];
    }
    return copy;
  };
  return { int, pick, shuffle, chance: (p: number): boolean => next() < p };
}
function forCases(name: string, check: (r: Random, index: number) => void): void {
  for (let index = 0; index < PROPERTY_CASES; index++) {
    try { check(seeded(PROPERTY_SEED + index), index); } catch (error) {
      throw new Error(`${name}: seed ${PROPERTY_SEED} case ${index}: ${(error as Error).message}`, { cause: error });
    }
  }
}
// A small lineage universe: facts are a function of their signed version, so equal versions usually agree and
// replays are common. Rare perturbations plant contradictions, lineage mismatches and immutable-head changes.
function lineage(r: Random) {
  const purchase: Readonly<Record<string, number>> = { '10001': r.pick([10, 20]), '10002': r.pick([10, 20, 30]) };
  // Usually monotone from a threshold; sometimes an arbitrary version subset, so a later version can "undo" a denial.
  const denied = (threshold: number) => r.chance(0.3) ? new Set([100, 110, 120].filter(() => r.chance(0.5)))
    : new Set([100, 110, 120].filter(version => version >= threshold));
  const revoked = denied(r.pick([110, 120, Infinity])), upgraded = denied(r.pick([120, Infinity]));
  return (): StatusObservationV1 => {
    const base = status();
    const transactionId = r.pick(['10001', '10002']);
    const txSigned = r.pick([100, 110, 120]);
    const renewalSigned = r.pick([100, 110, 120]);
    const owner = transactionId === '10001' ? 0 : 1000;
    const value: StatusObservationV1 = {
      ...base, requestId: `request-${r.int(1, 9)}`, recordedAtMs: r.int(0, 10_000),
      transaction: { transactionId, productId: 'form.plus.month', purchaseDate: purchase[transactionId]!, signedDate: txSigned,
        expiresDate: 1000 + txSigned, revocationDate: revoked.has(txSigned) ? 50 : null, isUpgraded: upgraded.has(txSigned) },
      renewal: { ...base.renewal, signedDate: renewalSigned, autoRenewStatus: renewalSigned >= 120 ? 0 : 1 },
      transactionProofHash: hex(owner + txSigned), renewalProofHash: hex(5000 + owner + renewalSigned),
      normalizedClaimDigest: hex(owner * 7 + txSigned * 1000 + renewalSigned),
    };
    if (!r.chance(0.08)) return value;
    switch (r.int(0, 10)) {
      case 0: return { ...value, status: 'expired' };
      case 1: return { ...value, transactionProofHash: hex(9000 + r.int(0, 3)) };
      case 2: return { ...value, renewalProofHash: hex(9100 + r.int(0, 3)) };
      case 3: return { ...value, transaction: { ...value.transaction, expiresDate: 5000 } };
      case 4: return { ...value, transaction: { ...value.transaction, purchaseDate: 40 } };
      case 5: return { ...value, transaction: { ...value.transaction, productId: 'form.plus.year' } };
      case 6: return { ...value, subscriptionGroupIdentifier: 'group-2' };
      case 7: return { ...value, bindingId: hex(90) };
      case 8: return { ...value, transaction: { ...value.transaction, revocationDate: value.transaction.revocationDate === null ? 50 : null } };
      case 9: return { ...value, transaction: { ...value.transaction, isUpgraded: !value.transaction.isUpgraded } };
      default: return { ...value, originalTransactionId: '20000' };
    }
  };
}
const INVERSE: Readonly<Record<string, string>> = { replay: 'replay', newer: 'older', older: 'newer', ambiguous: 'ambiguous',
  conflict: 'conflict', held: 'held' };
const sameFact = (a: StatusObservationV1, b: StatusObservationV1): boolean => compareStatusEvidenceV1(a, b).relation === 'replay';
// Guards against a vacuous generator: every named outcome must actually occur at least `minimum` times.
function assertCoverage(seen: ReadonlyMap<string, number>, expected: readonly string[], minimum: number): void {
  for (const name of expected) assert.ok((seen.get(name) ?? 0) >= minimum, `generator covered ${name} ${seen.get(name) ?? 0} times`);
}
const tally = (seen: Map<string, number>, name: string) => seen.set(name, (seen.get(name) ?? 0) + 1);

test('property: comparison is total, antisymmetric and independent of receipt fields and representation', () => {
  const seen = new Map<string, number>();
  forCases('compare', r => {
    const next = lineage(r);
    const a = next(), b = next();
    const forward = compareStatusEvidenceV1(a, b), backward = compareStatusEvidenceV1(b, a);
    tally(seen, forward.relation);
    assert.equal(backward.relation, INVERSE[forward.relation], `${forward.relation} reversed to ${backward.relation}`);
    assert.equal(backward.reason, forward.reason);
    assert.deepEqual(compareStatusEvidenceV1(a, a), { relation: 'replay', reason: 'same_fact' });
    assert.deepEqual(compareStatusEvidenceV1({ ...a, requestId: 'request-other', recordedAtMs: r.int(0, 10_000) }, b), forward);
    assert.deepEqual(compareStatusEvidenceV1(serializeStatusEvidenceV1(a), reversed(b)), forward);
  });
  assertCoverage(seen, Object.keys(INVERSE), 5);
});

test('property: reduction is invariant to evidence order, duplicate delivery and JSON text input', () => {
  forCases('reduce-order', r => {
    const next = lineage(r);
    const values = Array.from({ length: r.int(0, 7) }, next);
    const expected = reduceStatusEvidenceV1(values);
    const variants = [r.shuffle(values), r.shuffle(values), values.map(v => serializeStatusEvidenceV1(v)),
      values.length ? r.shuffle([...values, r.pick(values)]) : []];
    for (const variant of variants) {
      const actual = reduceStatusEvidenceV1(variant);
      assert.equal(actual.state, expected.state);
      assert.equal(actual.stickyRevoked, expected.stickyRevoked);
      assert.equal(actual.stickyUpgraded, expected.stickyUpgraded);
      assert.equal(actual.head === null, expected.head === null);
      if (actual.head && expected.head) assert.ok(sameFact(actual.head, expected.head), 'order changed the selected fact');
    }
  });
});

test('property: a selected head is the newest same-lineage fact and every other state withholds a head', () => {
  const seen = new Map<string, number>();
  forCases('reduce-head', r => {
    const next = lineage(r);
    const values = Array.from({ length: r.int(0, 7) }, next);
    const reduction = reduceStatusEvidenceV1(values);
    tally(seen, reduction.state);
    if (reduction.stickyRevoked) tally(seen, 'stickyRevoked');
    if (reduction.stickyUpgraded) tally(seen, 'stickyUpgraded');
    assert.equal(reduction.state === 'empty', values.length === 0);
    assert.equal(reduction.head !== null, reduction.state === 'selected');
    const lineages = new Set(values.map(v => v.bindingId + '/' + v.originalTransactionId));
    if (lineages.size > 1) assert.equal(reduction.state, 'held');
    if (reduction.state !== 'selected') return;
    const head = reduction.head!;
    assert.ok(values.some(v => statusEvidenceIdV1(v) === statusEvidenceIdV1(head)), 'head must be one of the inputs');
    const latest = values.filter(v => v.transaction.purchaseDate === head.transaction.purchaseDate);
    assert.ok(values.every(v => v.transaction.purchaseDate <= head.transaction.purchaseDate));
    for (const value of latest) {
      assert.ok(['replay', 'older'].includes(compareStatusEvidenceV1(head, value).relation), 'a later or contradicting fact was ignored');
    }
    assert.equal(reduction.stickyRevoked, latest.some(v => v.transaction.revocationDate !== null));
    assert.equal(reduction.stickyUpgraded, latest.some(v => v.transaction.isUpgraded));
    // Sticky denial: a selected head never drops a revocation or upgrade observed for the same transaction.
    for (const value of latest) {
      if (value.transaction.revocationDate !== null) assert.equal(head.transaction.revocationDate, value.transaction.revocationDate);
      if (value.transaction.isUpgraded) assert.equal(head.transaction.isUpgraded, true);
    }
  });
  assertCoverage(seen, ['empty', 'selected', 'ambiguous', 'conflict', 'held', 'stickyRevoked', 'stickyUpgraded'], 5);
});

test('property: pairwise comparison and two-record reduction agree on every relation', () => {
  const expectedState: Readonly<Record<string, string>> = { newer: 'selected', older: 'selected', replay: 'selected',
    ambiguous: 'ambiguous', conflict: 'conflict', held: 'held' };
  forCases('compare-reduce', r => {
    const next = lineage(r);
    const a = next(), b = next();
    const relation = compareStatusEvidenceV1(a, b).relation;
    const reduction = reduceStatusEvidenceV1([a, b]);
    assert.equal(reduction.state, expectedState[relation], `${relation} reduced to ${reduction.state}`);
    if (relation === 'newer') assert.equal(statusEvidenceIdV1(reduction.head!), statusEvidenceIdV1(b));
    if (relation === 'older' || relation === 'replay') assert.equal(statusEvidenceIdV1(reduction.head!), statusEvidenceIdV1(a));
  });
});

const ID_TAIL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789._:-';
const PRODUCT_TAIL = ID_TAIL.replace(':', '');
const arbitraryText = (r: Random, tail: string, max: number): string =>
  r.pick([...'ABCxyz0129']) + Array.from({ length: r.int(0, max - 1) }, () => r.pick([...tail])).join('');
const arbitraryDigest = (r: Random): string => Array.from({ length: 64 }, () => r.pick([...'0123456789abcdef'])).join('');
const arbitraryUuid = (r: Random): string => [8, 4, 4, 4, 12]
  .map(n => Array.from({ length: n }, () => r.pick([...'0123456789abcdefABCDEF'])).join('')).join('-');
const arbitraryInteger = (r: Random): number => r.pick([0, 1, r.int(0, 1_000_000), Number.MAX_SAFE_INTEGER]);
const arbitraryDate = (r: Random): number => r.pick([0, r.int(0, 2_000_000_000_000), 8_640_000_000_000_000]);
const arbitraryDigests = (r: Random): string[] => Array.from({ length: r.int(0, 4) }, () => arbitraryDigest(r));
const nullableOf = <T>(r: Random, value: () => T): T | null => r.chance(0.3) ? null : value();
type ArbitraryRecord = Readonly<{ value: Record<string, unknown>; parse: (input: unknown) => unknown;
  serialize: (input: unknown) => string; identity: (input: unknown) => string }>;
function arbitraryRecord(r: Random): ArbitraryRecord {
  const id = () => arbitraryText(r, ID_TAIL, 128), product = () => arbitraryText(r, PRODUCT_TAIL, 256);
  const evidence = { version: STATUS_CODEC_V1.evidence, bindingId: arbitraryDigest(r), originalTransactionId: id(),
    requestId: id(), recordedAtMs: arbitraryDate(r) };
  const parsers = { parse: parseStatusEvidenceV1, serialize: serializeStatusEvidenceV1, identity: statusEvidenceIdV1 };
  const reason = () => r.pick(['head_changed', 'signed_pair_changed', 'ledger_changed', 'history_changed', 'notification_changed',
    'revoked', 'upgraded', 'refund_reversed'] as const);
  switch (r.int(0, 6)) {
    case 0: return { parse: parseStatusBindingV1, serialize: serializeStatusBindingV1, identity: statusBindingIdV1, value: {
      version: STATUS_CODEC_V1.binding, owner: { accountId: id(), appAccountToken: arbitraryUuid(r), originalTransactionId: id(),
        bundleId: product(), environment: 'Sandbox' },
      authActorDigest: arbitraryDigest(r), epoch: arbitraryInteger(r), nativeStoreDigest: arbitraryDigest(r), generation: id(),
      schemaCohort: 'selected-subscription-status-27', schemaDigest: arbitraryDigest(r), authorityId: id(), authoritySchema: id(),
      suppression: { sequence: arbitraryInteger(r), headDigest: arbitraryDigest(r) },
      continuity: { revision: arbitraryInteger(r), highWaterMs: arbitraryDate(r), digest: arbitraryDigest(r), restoreBoundaryMs: arbitraryDate(r) } } };
    case 1: return { ...parsers, value: { ...evidence, kind: 'dispatch', requestKeyDigest: arbitraryDigest(r), capturedRevision: arbitraryInteger(r),
      issuedAtMs: arbitraryDate(r), deadlineAtMs: arbitraryDate(r), rateWindowStartMs: arbitraryDate(r), rateOrdinal: arbitraryInteger(r) } };
    case 2: return { ...parsers, value: { ...evidence, kind: 'status',
      status: r.pick(['active', 'expired', 'billing_retry', 'billing_grace_period', 'revoked']), subscriptionGroupIdentifier: id(),
      transaction: { transactionId: id(), productId: product(), purchaseDate: arbitraryDate(r), signedDate: arbitraryDate(r),
        expiresDate: arbitraryDate(r), revocationDate: nullableOf(r, () => arbitraryDate(r)), isUpgraded: r.chance(0.5) },
      renewal: { productId: product(), autoRenewProductId: nullableOf(r, product), signedDate: arbitraryDate(r),
        autoRenewStatus: r.pick([0, 1]), isInBillingRetryPeriod: nullableOf(r, () => r.chance(0.5)),
        gracePeriodExpiresDate: nullableOf(r, () => arbitraryDate(r)) },
      transactionProofHash: arbitraryDigest(r), renewalProofHash: arbitraryDigest(r),
      providerResponseDigest: arbitraryDigest(r), normalizedClaimDigest: arbitraryDigest(r) } };
    case 3: return { ...parsers, value: { ...evidence, kind: 'history',
      page: { handle: id(), pageIndex: arbitraryInteger(r), pageDigest: arbitraryDigest(r) },
      transactionProofHashes: arbitraryDigests(r), renewalProofHashes: arbitraryDigests(r), reason: reason() } };
    case 4: return { ...parsers, value: { ...evidence, kind: 'notification', notificationId: arbitraryUuid(r), payloadDigest: arbitraryDigest(r),
      transactionProofHashes: arbitraryDigests(r), renewalProofHashes: arbitraryDigests(r), reason: reason() } };
    case 5: return { ...parsers, value: { ...evidence, kind: 'outcome', outcome: r.pick(['observed', 'rejected', 'unavailable', 'unknown']),
      reason: r.pick(['observed', 'empty', 'conflict', 'stale', 'capacity', 'currentness_changed', reason()]),
      producerSettlement: r.pick(['settled_success', 'settled_rejection', 'settled_cancelled', 'unproven']),
      observationIds: [...new Set(arbitraryDigests(r))], resultingRevision: arbitraryInteger(r) } };
    default: return { parse: parseStatusProjectionV1, serialize: serializeStatusProjectionV1, identity: statusProjectionIdV1, value: {
      version: STATUS_CODEC_V1.projection, bindingId: arbitraryDigest(r), originalTransactionId: id(), revision: arbitraryInteger(r),
      observationId: nullableOf(r, () => arbitraryDigest(r)), ledgerFingerprintDigest: arbitraryDigest(r),
      result: r.pick(['held', 'inactive', 'active', 'billing_grace_period']), reason: r.pick(['held', 'stale', 'observed', 'unknown']),
      validUntilMs: nullableOf(r, () => arbitraryDate(r)), activeDispatchObservationId: nullableOf(r, () => arbitraryDigest(r)) } };
  }
}
function shuffledKeys(r: Random, value: unknown): unknown {
  if (Array.isArray(value)) return value.map(item => shuffledKeys(r, item));
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(r.shuffle(Object.entries(value)).map(([key, item]) => [key, shuffledKeys(r, item)]));
  }
  return value;
}

test('property: canonical text is a fixed point independent of key order, whitespace and input form', () => {
  forCases('canonical', r => {
    const record = arbitraryRecord(r);
    const text = record.serialize(record.value);
    assert.equal(record.serialize(text), text);
    assert.equal(record.serialize(record.parse(text)), text);
    const shuffled = shuffledKeys(r, record.value);
    assert.equal(record.serialize(shuffled), text);
    assert.equal(record.serialize(JSON.stringify(shuffled, null, r.pick([0, 1, 2, '\t', ' \n']))), text);
    assert.equal(record.identity(shuffled), record.identity(record.value));
    assert.equal(record.identity(text), record.identity(record.value));
  });
});

// No schema field accepts any of these, so substituting one anywhere must fail closed.
const ALWAYS_INVALID: readonly unknown[] = [-1, -0, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1, '', {}, undefined, 'é', 1n];
type Path = readonly (string | number)[];
function paths(value: unknown, prefix: Path = []): Path[] {
  if (value === null || typeof value !== 'object') return [prefix];
  const entries = Array.isArray(value) ? value.map((item, index) => [index, item] as const) : Object.entries(value);
  return [prefix, ...entries.flatMap(([key, item]) => paths(item, [...prefix, key]))];
}
function edit(value: unknown, path: Path, change: (parent: Record<string | number, unknown>, key: string | number) => void): unknown {
  const copy = structuredClone(value) as Record<string | number, unknown>;
  let parent = copy;
  for (const key of path.slice(0, -1)) parent = parent[key] as Record<string | number, unknown>;
  change(parent, path.at(-1)!);
  return copy;
}
const rejectsAll = (record: ArbitraryRecord, input: unknown) => {
  rejects(() => record.parse(input));
  rejects(() => record.identity(input));
};

test('property: corrupted records always fail with the codec error and never a host exception', () => {
  const seen = new Map<string, number>();
  forCases('corruption', r => {
    const record = arbitraryRecord(r);
    const text = record.serialize(record.value);
    const nested = paths(record.value).filter(path => path.length > 0);
    const objectKeys = nested.filter(path => typeof path.at(-1) === 'string');
    const objects = paths(record.value).filter(path => {
      const node = path.reduce<unknown>((at, key) => (at as Record<string | number, unknown>)[key], record.value);
      return node !== null && typeof node === 'object' && !Array.isArray(node);
    });
    rejectsAll(record, edit(record.value, r.pick(objectKeys), (parent, key) => { delete parent[key]; }));
    rejectsAll(record, edit(record.value, r.pick(nested), (parent, key) => { parent[key] = r.pick(ALWAYS_INVALID); }));
    const unknown = `unexpected${r.int(0, 99)}`;
    const target = r.pick(objects);
    rejectsAll(record, target.length === 0 ? { ...record.value, [unknown]: r.pick([0, 'value', null]) }
      : edit(record.value, target, (parent, key) => { parent[key] = { ...(parent[key] as object), [unknown]: 0 }; }));
    rejectsAll(record, text.slice(0, r.int(0, text.length - 1)));
    const [firstKey] = r.shuffle(Object.keys(record.value));
    rejectsAll(record, text.slice(0, -1) + `,${JSON.stringify(firstKey)}:${JSON.stringify(record.value[firstKey!])}}`);
    // A random character substitution may still be valid JSON for the schema; it must then be canonical-stable.
    const position = r.int(0, text.length - 1);
    const mutated = text.slice(0, position) + r.pick([...'{}[]",:0129aZ- \\\u0000']) + text.slice(position + 1);
    try {
      const canonical = record.serialize(mutated);
      assert.equal(record.serialize(canonical), canonical);
      tally(seen, 'substitution accepted');
    } catch (error) {
      assert.ok(error instanceof StatusCodecError, `host exception ${String(error)} for ${JSON.stringify(mutated)}`);
      tally(seen, 'substitution rejected');
    }
  });
  assertCoverage(seen, ['substitution accepted', 'substitution rejected'], 5);
});
