import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import { createCommunityExtensionLifecycleAdapter } from '../../src/community/extension-lifecycle.js';
import { createCommunityExtensionRoutes } from '../../src/community/extension-routes.js';
import { allFalse, createCommunityRoutes, type AccountContext } from '../../src/community/index.js';
import { actor, service } from './fixture.js';
import { b4Fixture, syntheticPreferences, syntheticCandidates } from './b4-fixture.js';
import { sundayPolicy } from '../../src/community/matching.js';
test('independent per-group switches default off; age/client account fields are rejected', () => { const f = b4Fixture(); try { const profile = f.extension.readProfile(f.a, f.group.id); assert.equal(Object.values(profile.flags).some(Boolean), false);
 const input = { expectedRevision: 0, flags: { ...profile.flags, region: true }, sexDescription: null, region: 'US-NE', avatar: null, audiencePreviewAccepted: true };
 f.extension.updateProfile(f.a, f.group.id, input, 'profile'); assert.equal(f.extension.rosterProfiles(f.b, f.group.id).find(m => m.memberId === f.group.memberId)?.profile.region, 'US-NE');
 assert.throws(() => f.extension.updateProfile(f.a, f.group.id, { ...input, flags: { ...input.flags, age: true } }, 'age'));
 const other = f.community.createGroup(f.a, { name: 'Another synthetic family', alias: 'Owner', membershipDisclosureAccepted: true }, 'other'); assert.equal(f.extension.readProfile(f.a, other.id).flags.region, false);
 assert.deepEqual(f.extension.rankings(f.a, f.group.id, 'month_adherence'), { status: 'unavailable' });
 } finally { f.db.close(); } });
test('mutual block conceals profiles/posts and legacy guard denies direct policy bypass', () => { const f = b4Fixture(); try { const b = f.community.listGroups(f.b)[0]!.memberId; const post = f.extension.createPost(f.b, f.group.id, { kind: 'check_in', template: 'checking_in', policyVersion: 'community-v1', audiencePreviewAccepted: true }, 'post'); f.extension.reviewPost(post.id, 1, 'publish');
 f.extension.blockMember(f.a, f.group.id, b, {}, 'block'); assert.equal(f.extension.rosterProfiles(f.a, f.group.id).some(m => m.memberId === b), false); assert.equal(f.extension.rosterProfiles(f.b, f.group.id).some(m => m.memberId === f.group.memberId), false); assert.equal(f.extension.listPosts(f.a, f.group.id).length, 0);
 f.db.transaction(() => { assert.throws(() => f.extension.guardLegacy(f.a, f.group.id, 'remove', f.b.accountId)); assert.throws(() => f.extension.guardLegacy(f.a, f.group.id, 'issue_invitation')); assert.throws(() => f.extension.assertPairVisible(f.a, f.group.id, f.b.accountId)); }).immediate();
 const block = f.extension.listBlocks(f.a)[0]!; f.extension.unblock(f.a, block.id, { expectedRevision: block.revision }, 'unblock'); assert.equal(f.extension.listPosts(f.a, f.group.id).length, 0);
 assert.equal(f.extension.blockMember(f.a, f.group.id, b, {}, 'block').active, false);
 } finally { f.db.close(); } });
test('account-scoped safety reference reports after leave without reading old group', () => { const f = b4Fixture(); try { const reference = f.extension.safetyReference(f.b, f.group.id, 'member', f.group.memberId);
 const member = f.community.listGroups(f.b)[0]!; f.community.leave(f.b, f.group.id, {}, 'leave'); f.db.transaction(() => f.extension.afterMemberEnds(f.group.id, f.b.accountId)).immediate();
 const receipt = f.extension.report(f.b, { category: 'privacy', text: 'Synthetic report after leaving', safetyReference: reference.id }, 'report'); assert.equal(receipt.state, 'pending'); assert.equal(f.extension.listReports(f.b).length, 1); assert.throws(() => f.extension.rosterProfiles(f.b, member.id)); assert.equal(f.extension.listReports(f.a).length, 0);
 } finally { f.db.close(); } });
test('own export does not contain another member alias, ballot or frozen preferences', () => { const f = b4Fixture(); try { const people = syntheticCandidates(f.db, f.extension, 4), policy = sundayPolicy('2026-10-11'); f.clock.value = policy.cutoffAt; f.extension.freezeBatch(policy, 'accountability', 'en', randomUUID()); const exported: unknown[] = [];
 f.db.transaction(() => f.extension.exportAccount(people[0]!, (category, value) => { assert.equal(category, 'community'); exported.push(value); })).immediate();
 const encoded = JSON.stringify(exported); assert.equal(encoded.includes(people[1]!.accountId), false); assert.equal(encoded.includes('Owner'), false);
 } finally { f.db.close(); } });
test('canonical suppression, readback and restore keep UGC/profile/ballots/assignments private', () => { const f = b4Fixture(); try { f.extension.createPost(f.a, f.group.id, { kind: 'check_in', template: 'at_my_pace', policyVersion: 'community-v1', audiencePreviewAccepted: true }, 'post'); const adapter = createCommunityExtensionLifecycleAdapter(f.extension);
 f.db.transaction(() => { f.db.prepare("UPDATE synthetic_accounts SET state='suppressed',epoch=1 WHERE id=?").run(f.a.accountId); assert.equal(adapter.suppress(f.a.accountId, 1).status, 'complete'); assert.equal(adapter.verifySuppressed(f.a.accountId, 1).status, 'complete'); assert.equal(adapter.purge(randomUUID(), f.a.accountId).status, 'pending'); f.extension.restoreBarrier({ ready: true, suppressed: [{ accountId: f.a.accountId, epoch: 1 }] }); }).immediate();
 assert.throws(() => f.extension.readMatching(f.a)); assert.equal((f.db.prepare("SELECT count(*) n FROM community_posts WHERE state='published'").get() as { n: number }).n, 0);
 } finally { f.db.close(); } });

test('safety reference HTTP requires strict keyed input and returns only actor-owned opaque metadata', async t => {
 const f = b4Fixture(); t.after(() => f.db.close()); let currentActor = f.b, contextCalls = 0;
 const routes = createCommunityExtensionRoutes({ context: () => { contextCalls++; return currentActor; }, serviceFor: () => f.extension });
 const path = `/groups/${f.group.id}/safety-references`, input = { kind: 'member', resourceId: f.group.memberId };
 const send = (value: unknown = input, key: string | null = 'reference', endpoint = path) => routes.request(endpoint, {
  method: 'POST', headers: { 'content-type': 'application/json', ...(key === null ? {} : { 'idempotency-key': key }) }, body: JSON.stringify(value),
 });
 for (const value of [null, [], {}, { ...input, accountId: f.a.accountId }, { ...input, expiresAt: f.clock.value },
  { ...input, kind: 'group' }, { ...input, resourceId: 'invalid' }]) assert.equal((await send(value)).status, 422);
 assert.equal((await send(input, null)).status, 400); assert.equal((await send(input, 'bad key')).status, 422);
 assert.equal((await send({ ...input, padding: 'x'.repeat(8192) })).status, 413);
 assert.equal((await routes.request(path, { method: 'POST', headers: { 'content-type': 'text/plain', 'idempotency-key': 'reference' }, body: JSON.stringify(input) })).status, 415);
 assert.equal((await send(input, 'reference', '/groups/invalid/safety-references')).status, 422);
 assert.equal((await send(input, 'reference', `/groups/${randomUUID()}/safety-references`)).status, 404);
 assert.equal((await routes.request(path)).status, 404);
 assert.equal((f.db.prepare('SELECT count(*) n FROM community_safety_references').get() as { n: number }).n, 0);
 const before = contextCalls, response = await send(); assert.equal(contextCalls, before + 1);
 assert.equal(response.status, 201); assert.equal(response.headers.get('cache-control'), 'no-store');
 const reference = await response.json() as { id: string; expiresAt: string };
 assert.deepEqual(Object.keys(reference).sort(), ['expiresAt', 'id']); assert.deepEqual(await (await send()).json(), reference);
 assert.equal((f.db.prepare('SELECT count(*) n FROM community_safety_references').get() as { n: number }).n, 1);
 const receipt = f.db.prepare("SELECT created_at,expires_at FROM community_extension_receipts WHERE operation='safety_reference'").get() as { created_at: string; expires_at: string };
 assert.equal(Date.parse(reference.expiresAt) - Date.parse(receipt.created_at), 180 * 86400000);
 assert.equal(Date.parse(receipt.expires_at) - Date.parse(receipt.created_at), 30 * 86400000);
 assert.throws(() => f.extension.report(f.a, { category: 'privacy', text: 'Synthetic report', safetyReference: reference.id }, 'other-report'), { code: 'community_not_found' });
 currentActor = f.c; const other = await (await send()).json() as { id: string }; assert.notEqual(other.id, reference.id);
 currentActor = f.b; assert.equal((await send({ kind: 'member', resourceId: f.community.listGroups(f.c)[0]!.memberId })).status, 409);
 const otherGroup = f.community.createGroup(f.b, { name: 'Another group', alias: 'Owner', membershipDisclosureAccepted: true }, 'other-group');
 assert.equal((await send({ kind: 'member', resourceId: otherGroup.memberId }, 'reference', `/groups/${otherGroup.id}/safety-references`)).status, 409);
});

test('safety reference command preserves visible post lineage and never reports automatically', t => {
 const f = b4Fixture(); t.after(() => f.db.close());
 const post = f.extension.createPost(f.c, f.group.id, { kind: 'check_in', template: 'checking_in', policyVersion: 'community-v1', audiencePreviewAccepted: true }, 'post');
 assert.throws(() => f.extension.createSafetyReference(f.b, f.group.id, { kind: 'post', resourceId: post.id }, 'reference'), { code: 'community_not_found' });
 f.extension.reviewPost(post.id, 1, 'publish');
 const input = { kind: 'post', resourceId: post.id }, reference = f.extension.createSafetyReference(f.b, f.group.id, input, 'reference');
 assert.deepEqual(f.extension.createSafetyReference(f.b, f.group.id, input, 'reference'), reference);
 assert.equal(f.extension.listReports(f.b).length, 0);
 const report = f.extension.report(f.b, { category: 'privacy', text: 'Synthetic quoted report', safetyReference: reference.id }, 'report');
 assert.equal(report.state, 'pending');
 f.extension.hidePost(f.c, f.group.id, post.id, { expectedRevision: 2 }, 'hide');
 assert.throws(() => f.extension.createSafetyReference(f.b, f.group.id, input, 'reference'), { code: 'community_not_found' });
 assert.equal((f.db.prepare('SELECT count(*) n FROM community_safety_references').get() as { n: number }).n, 1);
});

test('a repeat report adds its text to the open case, says when the case is full, and never touches a closed one', t => {
 const f = b4Fixture(); t.after(() => f.db.close());
 const safetyReference = f.extension.createSafetyReference(f.b, f.group.id, { kind: 'member', resourceId: f.group.memberId }, 'reference').id;
 const send = (text: string, key: string) => f.extension.report(f.b, { category: 'harassment', text, safetyReference }, key);
 const stored = (id: string) => f.db.prepare('SELECT text,revision,state,created_at FROM community_reports WHERE id=?').get(id) as { text: string; revision: number; state: string; created_at: string };
 const first = send('First message', 'one'), started = f.clock.value;
 f.clock.value = new Date(Date.parse(started) + 3600000).toISOString();
 const second = send('It happened again', 'two'), again = `First message\n[${f.clock.value}] It happened again`;
 assert.deepEqual([second.id, second.revision, second.state], [first.id, 2, 'pending']);
 assert.deepEqual(stored(first.id), { text: again, revision: 2, state: 'pending', created_at: started });
 // Neither a retry of the same command nor the same words sent again adds a second copy.
 for (const [text, key] of [['It happened again', 'two'], ['It happened again', 'three'], ['First message', 'four']] as const) assert.equal(send(text, key).id, first.id);
 assert.equal(stored(first.id).text, again);
 send('x'.repeat(1000), 'five'); const full = stored(first.id);
 assert.throws(() => send('y'.repeat(1000), 'six'), { status: 409, code: 'community_report_full' });
 assert.deepEqual(stored(first.id), full); assert.ok(full.text.startsWith(again));
 f.db.prepare("UPDATE community_reports SET state='closed',revision=revision+1 WHERE id=?").run(first.id);
 const later = send('y'.repeat(1000), 'six');
 assert.notEqual(later.id, first.id); assert.equal(stored(later.id).text, 'y'.repeat(1000)); assert.equal(stored(first.id).text, full.text);
});

test('safety reference replay rechecks block leave missing expired and actor group or target generation changes', t => {
 for (const change of ['block', 'leave', 'close', 'target-left', 'missing', 'expired', 'actor-generation', 'group-generation', 'target-generation']) {
  const f = b4Fixture(); t.after(() => f.db.close());
  const input = { kind: 'member', resourceId: change === 'target-left' ? f.community.listGroups(f.c)[0]!.memberId : f.group.memberId };
  const reference = f.extension.createSafetyReference(f.b, f.group.id, input, 'reference');
  if (change === 'block') f.extension.blockMember(f.b, f.group.id, f.group.memberId, {}, 'block');
  if (change === 'leave') f.community.leave(f.b, f.group.id, {}, 'leave');
  if (change === 'target-left') f.community.leave(f.c, f.group.id, {}, 'leave');
  if (change === 'close') f.community.closeGroup(f.a, f.group.id, { expectedRevision: 1 }, 'close');
  if (change === 'missing') f.db.prepare('DELETE FROM community_safety_references WHERE id=?').run(reference.id);
  if (change === 'expired') f.db.prepare('UPDATE community_safety_references SET expires_at=? WHERE id=?').run(f.clock.value, reference.id);
  if (change === 'actor-generation') f.db.prepare('UPDATE community_members SET generation=generation+1 WHERE group_id=? AND account_id=?').run(f.group.id, f.b.accountId);
  if (change === 'target-generation') f.db.prepare('UPDATE community_members SET generation=generation+1 WHERE group_id=? AND account_id=?').run(f.group.id, f.a.accountId);
  if (change === 'group-generation') f.db.prepare('UPDATE community_groups SET generation=generation+1 WHERE id=?').run(f.group.id);
  assert.throws(() => f.extension.createSafetyReference(f.b, f.group.id, input, 'reference'), { code: ['block', 'leave', 'close', 'target-left', 'missing', 'expired'].includes(change) ? 'community_not_found' : 'idempotency_conflict' }, change);
  assert.equal((f.db.prepare('SELECT count(*) n FROM community_safety_references').get() as { n: number }).n, change === 'missing' ? 0 : 1, change);
 }
});

test('safety reference quota permits existing replay and receipt capacity failure rolls back creation', t => {
 const f = b4Fixture(); t.after(() => f.db.close()); const input = { kind: 'member', resourceId: f.group.memberId };
 const first = f.extension.createSafetyReference(f.b, f.group.id, input, 'first');
 f.db.transaction(() => {
  const insert = f.db.prepare('INSERT INTO community_safety_references VALUES(?,?,?,?,?,?,?)');
  for (let i = 1; i < 200; i++) insert.run(randomUUID(), f.b.accountId, f.group.id, 'member', f.group.memberId, f.clock.value, first.expiresAt);
 }).immediate();
 assert.deepEqual(f.extension.createSafetyReference(f.b, f.group.id, input, 'first'), first);
 assert.throws(() => f.extension.createSafetyReference(f.b, f.group.id, input, 'new'), { code: 'community_reference_capacity' });
 f.db.transaction(() => {
  const insert = f.db.prepare('INSERT INTO community_extension_receipts VALUES(?,?,?,?,?,?,?)');
  for (let i = 0; i < 2000; i++) insert.run(f.c.accountId, 'synthetic', `cap-${i}`, '0'.repeat(64), randomUUID(), f.clock.value, first.expiresAt);
 }).immediate();
 assert.throws(() => f.extension.createSafetyReference(f.c, f.group.id, input, 'full'), { code: 'community_receipt_capacity' });
 assert.equal((f.db.prepare('SELECT count(*) n FROM community_safety_references WHERE account_id=?').get(f.c.accountId) as { n: number }).n, 0);
 f.db.exec("CREATE TRIGGER synthetic_reference_failure BEFORE INSERT ON community_extension_receipts WHEN NEW.operation='safety_reference' BEGIN SELECT RAISE(ABORT, 'synthetic reference receipt failure'); END");
 assert.throws(() => f.extension.createSafetyReference(f.a, f.group.id, input, 'broken'), /synthetic reference receipt failure/);
 assert.equal((f.db.prepare('SELECT count(*) n FROM community_safety_references WHERE account_id=?').get(f.a.accountId) as { n: number }).n, 0);
});

function sharingGroup() {
 const f = b4Fixture();
 const { db, extension, group } = f;
 db.prepare('DELETE FROM community_group_policy WHERE group_id=?').run(group.id);
 const community = service(db, f.now, { extension, activity: {
  readDays: ({ from, to }) => ({ status: 'available', days: [2, 3, 4, 5, 6].map(day => ({
   localDate: '2026-10-0' + day, timeZone: 'UTC', revision: 1, workout: 'recorded' as const,
   dayStartAt: '2026-10-0' + day + 'T00:00:00.000Z', dayEndAt: '2026-10-0' + (day + 1) + 'T00:00:00.000Z',
  })).filter(day => day.localDate >= from && day.localDate <= to) }),
 } });
 const ids = new Map(f.people.map(person => [person.accountId, community.listGroups(person)[0]!.memberId]));
 const member = (person: AccountContext) => ids.get(person.accountId)!;
 const share = (person: AccountContext) => {
  community.updateSharing(person, group.id, { expectedRevision: community.readSharing(person, group.id).revision,
   flags: { ...allFalse(), workout: true } }, 'share');
  extension.updateProfile(person, group.id, { expectedRevision: 0,
   flags: { ...extension.readProfile(person, group.id).flags, region: true }, region: 'US-NE',
   sexDescription: null, avatar: null, audiencePreviewAccepted: true }, 'profile');
 };
 const post = (person: AccountContext, text: string) => {
  const row = extension.createPost(person, group.id, { kind: 'win', text, policyVersion: 'community-v1', audiencePreviewAccepted: true }, randomUUID());
  extension.reviewPost(row.id, 1, 'publish'); return row.id;
 };
 const react = (person: AccountContext, postId: string) =>
  extension.setReaction(person, group.id, postId, { active: true, reaction: 'cheer', expectedRevision: 0 }, randomUUID());
 const days = (viewer: AccountContext, subject: AccountContext) => {
  const summary = community.readSummary(viewer, group.id, { from: '2026-10-02', to: f.clock.value.slice(0, 10) });
  assert.equal(summary.summaryStatus, 'available');
  return summary.members.find(row => row.memberId === member(subject))?.days.map(day => day.localDate);
 };
 return { ...f, community, member, share, post, react, days };
}

test('owner and admin see the same neutral row for no sharing, a block or invalid age and keep only their removal powers', async t => {
 const f = sharingGroup(); t.after(() => f.db.close());
 const { a, b, c, outsider, community, extension, group, member } = f;
 const admin = member(b), otherAdmin = member(f.people[4]!);
 for (const id of [admin, otherAdmin]) community.updateRole(a, group.id, id, { role: 'admin', expectedRevision: 1 }, randomUUID());
 const nobody = member(f.people[5]!), blocked = member(c), young = member(outsider);
 f.share(c); f.share(outsider);
 const p = f.post(c, 'Private win'), q = f.post(outsider, 'Another win');
 f.clock.value = '2026-10-02T12:00:00.000Z';
 assert.deepEqual(f.days(a, c), ['2026-10-02']);
 for (const viewer of [a, b]) extension.blockMember(c, group.id, member(viewer), {}, randomUUID());
 for (const age of [null, 17, 121]) {
  f.db.prepare('UPDATE synthetic_accounts SET age=? WHERE id=?').run(age, outsider.accountId);
  for (const viewer of [a, b]) {
   const roster = community.readGroup(viewer, group.id).members;
   assert.equal(roster.length, f.people.length);
   for (const memberId of [blocked, young, nobody]) assert.deepEqual(roster.find(row => row.memberId === memberId),
    { memberId, alias: 'Synthetic member', role: 'member', revision: 1, sharingLabel: 'Nothing shared with you' });
   assert.deepEqual(extension.listPosts(viewer, group.id), []);
   assert.equal(extension.rosterProfiles(viewer, group.id).some(row => [blocked, young].includes(row.memberId)), false);
   for (const postId of [p, q]) assert.throws(() => f.react(viewer, postId), { code: 'community_not_found' });
   for (const person of [c, outsider]) assert.equal(f.days(viewer, person), undefined);
  }
 }
 const routes = createCommunityRoutes({ context: () => a, service: community });
 const path = `/groups/${group.id}`;
 const legacy = await (await routes.request(path)).json() as { members: Record<string, unknown>[] };
 assert.deepEqual(legacy.members.find(row => row.memberId === blocked), { memberId: blocked, alias: 'Synthetic member', role: 'member', revision: 1 });
 assert.deepEqual(await (await routes.request(path + '?presentation=1')).json(), community.readGroup(a, group.id));
 const remove = (viewer: AccountContext, id: string) => {
  const row = community.readGroup(viewer, group.id).members.find(m => m.memberId === id)!;
  return community.removeMember(viewer, group.id, id, { expectedRevision: row.revision }, randomUUID());
 };
 assert.throws(() => remove(b, otherAdmin), { code: 'community_not_found' });
 assert.deepEqual(remove(b, blocked), { removed: true }); assert.deepEqual(remove(a, young), { removed: true });
 extension.blockMember(b, group.id, group.memberId, {}, 'block-owner');
 assert.deepEqual(remove(a, admin), { removed: true });
});

test('manager roster requires an active account even behind a block or an unknown age', t => {
 const f = sharingGroup(); t.after(() => f.db.close());
 const { a, b, c, group, community, extension, member, db } = f;
 community.updateRole(a, group.id, member(b), { role: 'admin', expectedRevision: 1 }, 'promote');
 extension.blockMember(c, group.id, member(a), {}, 'block');
 db.prepare('UPDATE synthetic_accounts SET age=NULL WHERE id=?').run(c.accountId);
 for (const state of ['active', 'disabled', 'suppressed', 'missing']) {
  if (state === 'missing') db.prepare('DELETE FROM synthetic_accounts WHERE id=?').run(c.accountId);
  else db.prepare('UPDATE synthetic_accounts SET state=? WHERE id=?').run(state, c.accountId);
  for (const viewer of [a, b]) {
   const row = community.readGroup(viewer, group.id).members.find(m => m.memberId === member(c));
   assert.equal(!!row, state === 'active', state);
   if (row) assert.equal(row.sharingLabel, 'Nothing shared with you');
  }
 }
});

test('hidden member commands conceal role and reinvitation decisions before revisions, state or replay', t => {
 const f = sharingGroup(); t.after(() => f.db.close());
 const { a, b, c, group, community, extension, member, db } = f;
 extension.blockMember(b, group.id, group.memberId, {}, 'block');
 db.prepare('UPDATE synthetic_accounts SET age=17 WHERE id=?').run(c.accountId);
 const hidden = { status: 404, code: 'community_not_found' };
 for (const id of [member(b), member(c)]) {
  const invite = (expectedRevision: number) => community.allowReinvite(a, group.id, id, { expectedRevision }, randomUUID());
  for (const expectedRevision of [1, 99]) {
   assert.throws(() => community.updateRole(a, group.id, id, { role: 'admin', expectedRevision }, randomUUID()), hidden);
   assert.throws(() => invite(expectedRevision), hidden);
  }
  assert.deepEqual(community.removeMember(a, group.id, id, { expectedRevision: 1 }, randomUUID()), { removed: true });
  assert.throws(() => invite(2), hidden);
 }
});

test('hidden issuers have identical preview, join and cached promotion errors', t => {
 for (const cause of ['block', 'age']) {
  const f = sharingGroup(); t.after(() => f.db.close());
  const { a, b, community, group } = f;
  const promote = () => community.updateRole(a, group.id, f.member(b), { role: 'admin', expectedRevision: 1 }, 'promote');
  promote();
  const invite = community.issueInvitation(b, group.id, {}, 'invite'); assert.ok(invite.tokenAvailable);
  if (cause === 'block') f.extension.blockMember(b, group.id, group.memberId, {}, 'block');
  else f.db.prepare('UPDATE synthetic_accounts SET age=17 WHERE id=?').run(b.accountId);
  const hidden = { status: 404, code: 'community_not_found' };
  assert.throws(promote, hidden);
  assert.throws(() => community.previewInvitation(a, { token: invite.token }), hidden);
  assert.throws(() => community.joinInvitation(a, { token: invite.token, alias: 'Member', membershipDisclosureAccepted: true }, 'join'), hidden);
 }
});

test('blocking clears only pair reactions and keeps pending invitations while preventing joins and matching', t => {
 const f = sharingGroup(); t.after(() => f.db.close());
 const { a, b, c, extension, group } = f;
 const mine = f.post(a, 'One'), theirs = f.post(b, 'Two');
 f.react(a, theirs); f.react(b, mine); f.react(c, mine);
 const invitation = f.invite();
 const other = f.community.createGroup(c, { name: 'Another group', alias: 'Third', membershipDisclosureAccepted: true }, 'other');
 const invite = () => {
  const value = f.community.issueInvitation(c, other.id, {}, randomUUID()); assert.ok(value.tokenAvailable);
  return { token: value.token, alias: 'Member', membershipDisclosureAccepted: true };
 };
 f.community.joinInvitation(a, invite(), 'a-joins');
 const thirdParty = invite();
 const pending = () => f.db.prepare("SELECT * FROM community_invitations WHERE state='pending' ORDER BY id").all();
 const before = pending();
 extension.blockMember(b, group.id, group.memberId, {}, 'block');
 assert.deepEqual(pending(), before);
 assert.deepEqual(f.db.prepare('SELECT account_id FROM community_reactions WHERE active=1').all(), [{ account_id: c.accountId }]);
 assert.throws(() => f.community.joinInvitation(b, thirdParty, 'denied'), { status: 404 });
 assert.equal(f.community.joinInvitation(actor(f.db), { ...thirdParty, token: invitation.token }, 'allowed').groupId, group.id);
 for (const person of [a, b, c, f.outsider]) extension.enroll(person, { expectedRevision: 0, preferences: syntheticPreferences() }, randomUUID());
 const policy = sundayPolicy('2026-10-11'); f.clock.value = policy.cutoffAt;
 const run = extension.freezeBatch(policy, 'accountability', 'en', randomUUID()); f.clock.value = policy.runAt;
 assert.equal(extension.applyBatch(run.id).groupsCreated, 0);
});

test('unblocking preserves every post, sharing switch and profile and hides old content only between this pair', t => {
 const f = sharingGroup(); t.after(() => f.db.close());
 const { a, b, c, extension, group } = f;
 f.share(a); f.share(b);
 const mine = f.post(a, 'A win'), theirs = f.post(b, 'B win');
 const rows = () => ['community_posts', 'community_share_settings', 'community_profile_shares'].map(table =>
  f.db.prepare(`SELECT * FROM ${table} ORDER BY rowid`).all());
 const before = rows();
 const blocked = extension.blockMember(b, group.id, group.memberId, {}, 'block');
 f.clock.value = '2026-10-03T12:00:00.000Z';
 assert.deepEqual(extension.listPosts(a, group.id).map(p => p.id), [mine]);
 assert.deepEqual(extension.listPosts(b, group.id).map(p => p.id), [theirs]);
 assert.equal(f.days(a, b), undefined); assert.equal(f.days(b, a), undefined);
 extension.unblock(b, blocked.id, { expectedRevision: blocked.revision }, 'unblock');
 assert.deepEqual(rows(), before);
 assert.deepEqual(extension.listPosts(a, group.id).map(p => p.id), [mine]);
 assert.deepEqual(extension.listPosts(b, group.id).map(p => p.id), [theirs]);
 assert.deepEqual(extension.listPosts(c, group.id).map(p => p.id).sort(), [mine, theirs].sort());
 assert.equal(extension.rosterProfiles(a, group.id).find(row => row.memberId === f.member(b))?.profile.region, 'US-NE');
 assert.throws(() => f.react(a, theirs), { code: 'community_not_found' });
 assert.throws(() => extension.createSafetyReference(a, group.id, { kind: 'post', resourceId: theirs }, 'hidden'), { code: 'community_not_found' });
 assert.deepEqual(f.days(a, b), []); assert.deepEqual(f.days(b, a), []);
 assert.deepEqual(f.days(c, b), ['2026-10-02', '2026-10-03']);
});

test('latest unblock in either direction governs posts and complete local days across cycles and receipt replays', t => {
 const f = sharingGroup(); t.after(() => f.db.close());
 const { a, b, c, group, extension } = f;
 f.share(a); f.share(b);
 const cycle = (owner: AccountContext, subject: AccountContext, day: number) => {
  const row = extension.blockMember(owner, group.id, f.member(subject), {}, randomUUID());
  f.clock.value = `2026-10-0${day}T12:00:00.000Z`;
  const key = randomUUID(), input = { expectedRevision: row.revision };
  const result = extension.unblock(owner, row.id, input, key);
  assert.equal(result.active, false);
  assert.equal(f.db.prepare('SELECT unblocked_at FROM community_blocks WHERE id=?').pluck().get(row.id), f.clock.value);
  return () => extension.unblock(owner, row.id, input, key);
 };
 f.post(b, 'Before'); const replay = cycle(a, b, 2);
 const visible = () => extension.listPosts(a, group.id).map(p => p.text);
 f.clock.value = '2026-10-03T11:00:00.000Z'; f.post(b, 'Between');
 assert.deepEqual(visible(), ['Between']); assert.deepEqual(f.days(b, a), ['2026-10-03']);
 cycle(a, b, 3); assert.deepEqual(visible(), []);
 f.clock.value = '2026-10-04T11:00:00.000Z'; f.post(b, 'Between again');
 assert.deepEqual(visible(), ['Between again']); assert.deepEqual(f.days(a, b), ['2026-10-04']);
 cycle(b, a, 4);
 f.clock.value = '2026-10-06T12:00:00.000Z'; f.post(b, 'After'); replay();
 assert.deepEqual(visible(), ['After']); assert.deepEqual(f.days(a, b), ['2026-10-05', '2026-10-06']);
 assert.deepEqual(f.days(b, a), ['2026-10-05', '2026-10-06']);
 assert.equal(extension.listPosts(c, group.id).length, 4);
 f.community.withdraw(b, group.id, {}, 'withdraw');
 assert.deepEqual(f.days(a, b), []);
});

test('overlapping blocks apply across groups until both end and never reveal posts written during the block', t => {
 const f = sharingGroup(); t.after(() => f.db.close());
 const { a, b, group, community, extension } = f;
 const other = community.createGroup(b, { name: 'Elsewhere', alias: 'Another alias', membershipDisclosureAccepted: true }, 'new-group');
 const invitation = community.issueInvitation(b, other.id, {}, 'invite'); assert.ok(invitation.tokenAvailable);
 const join = community.joinInvitation(a, { token: invitation.token, alias: 'Guest', membershipDisclosureAccepted: true }, 'join');
 const left = extension.blockMember(a, group.id, f.member(b), {}, 'left');
 const right = extension.blockMember(b, other.id, join.memberId, {}, 'right');
 const post = (text: string) => {
  const row = extension.createPost(b, other.id, { kind: 'win', text, policyVersion: 'community-v1', audiencePreviewAccepted: true }, randomUUID());
  extension.reviewPost(row.id, 1, 'publish');
 };
 const visible = () => extension.listPosts(a, other.id).map(p => p.text);
 extension.unblock(a, left.id, { expectedRevision: left.revision }, 'first');
 f.clock.value = '2026-10-02T08:00:00.000Z'; post('During'); assert.deepEqual(visible(), []);
 f.clock.value = '2026-10-02T09:00:00.000Z';
 extension.unblock(b, right.id, { expectedRevision: right.revision }, 'last');
 post('At cutoff'); assert.deepEqual(visible(), []);
 f.clock.value = '2026-10-02T09:00:00.001Z'; post('After'); assert.deepEqual(visible(), ['After']);
 const noChange = extension.unblock(b, right.id, { expectedRevision: right.revision + 1 }, 'already-inactive');
 assert.equal(noChange.revision, right.revision + 1); assert.deepEqual(visible(), ['After']);
 assert.throws(() => extension.unblock(b, right.id, { expectedRevision: right.revision }, 'already-inactive'), { code: 'idempotency_conflict' });
 assert.equal(extension.listPosts(b, other.id).length, 3);
 f.db.prepare("UPDATE community_blocks SET unblocked_at='invalid' WHERE id=?").run(right.id);
 assert.throws(visible, { code: 'community_integrity_unavailable' });
});
