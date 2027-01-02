import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { allFalse } from '../../src/community/index.js';
import type { CommunitySummary } from '../../src/community/types.js';
import type { DisableRecord } from '../../src/lifecycle/types.js';
import { JsonFile } from '../../src/runtime-modules/files.js';
import { localDate } from '../../src/activity/index.js';
import { request, start, type User } from './fixture.js';
import { seededRuntimeDeployment } from './seeded-template.js';

const zone = 'America/New_York';
async function sharingGroup(t: TestContext) {
  const { d, seededUsers: [a, b] } = await seededRuntimeDeployment(t);
  const { server, owner } = await start(d, { textSynthetic: true });
  const send = async (user: User, method: string, path: string, body: unknown) => {
    const response = await request(server, path, user, method, body, randomUUID());
    assert.ok(response.status < 300, `${path} ${response.status} ${await response.clone().text()}`);
    return await response.json() as { id: string; token: string; revision: number };
  };
  const group = await send(a, 'POST', '/v1/community/groups', { name: 'Everyone', alias: 'First', membershipDisclosureAccepted: true });
  const { token } = await send(a, 'POST', `/v1/community/groups/${group.id}/invitations`, {});
  await send(b, 'POST', '/v1/community/invitations/join', { token, alias: 'Second', membershipDisclosureAccepted: true });
  const share = async (user: User, workout: boolean) => {
    const path = `/v1/community/groups/${group.id}/me/sharing`, now = await (await request(server, path, user)).json() as { revision: number };
    await send(user, 'PATCH', path, { expectedRevision: now.revision, flags: { ...allFalse(), workout } });
  };
  for (const user of [a, b]) { await send(user, 'POST', '/v1/activity/calendar', { timeZone: zone, confirmed: true }); await share(user, true); }
  const today = localDate(new Date().toISOString(), zone);
  const summary = async () => {
    const response = await request(server, `/v1/community/groups/${group.id}/summary?from=${today}&to=${today}`, a);
    return { status: response.status, text: await response.text() };
  };
  const aliases = (answer: { text: string }) => { const value = JSON.parse(answer.text) as CommunitySummary;
    assert.equal(value.summaryStatus, 'available', answer.text); return value.members.map(member => member.alias).sort(); };
  const close = () => owner.ledger.recordDisable({ accountId: b.actor.accountId, authUserId: b.actor.authUserId, epoch: 1, requestId: randomUUID(), disabledAtMs: Date.now() });
  return { owner, b, share, summary, aliases, close };
}

test('a closed account is never in a group summary, even when only the record of closed accounts knows', async t => {
  const { summary, aliases, close } = await sharingGroup(t);
  assert.deepEqual(aliases(await summary()), ['First', 'Second']);
  close(); // As after a crash that came before the database was told.
  const answer = await summary();
  assert.deepEqual(aliases(answer), ['First']);
  assert.doesNotMatch(answer.text, /Second/);
});

test('a member whose account closes while the summary is being worked out is not in the answer', async t => {
  const { owner, b, summary, aliases, close } = await sharingGroup(t);
  const real = owner.ledger.lookup.bind(owner.ledger); let looked = 0, closeAt = Infinity;
  const lookup = (accountId: string): DisableRecord | null => {
    if (accountId === b.actor.accountId && ++looked === closeAt) close();
    return real(accountId);
  };
  Object.defineProperty(owner.ledger, 'lookup', { value: lookup });
  assert.deepEqual(aliases(await summary()), ['First', 'Second']);
  // The last look at this member, when everything about them has been read.
  closeAt = looked * 2;
  const during = await summary();
  assert.equal(looked, closeAt, 'the account closed at the last look');
  assert.doesNotMatch(during.text, /Second/, during.text);
  assert.deepEqual(aliases(await summary()), ['First']);
});

test('the files behind the record of closed accounts are checked as often for one sharing member as for two', async t => {
  const { b, share, summary, aliases } = await sharingGroup(t);
  const checks = t.mock.method(JsonFile.prototype, 'readWithinVerifiedDirectory').mock;
  assert.deepEqual(aliases(await summary()), ['First', 'Second']);
  const both = checks.callCount();
  await share(b, false); checks.resetCalls();
  assert.deepEqual(aliases(await summary()), ['First', 'Second']);
  assert.ok(both > 0); assert.equal(checks.callCount(), both);
});
