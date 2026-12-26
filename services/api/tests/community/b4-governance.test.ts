import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import { DAY_MS, requiredYes, reserveCapacity } from '../../src/community/governance.js';
import { createCommunityExtension } from '../../src/community/extension-service.js';
import { createCommunityExtensionRoutes } from '../../src/community/extension-routes.js';
import { actor } from './fixture.js';
import { b4Fixture } from './b4-fixture.js';
test('deleting a matched sponsor does not cascade to other members’ votes', t => {
 const f = b4Fixture(); t.after(() => f.db.close());
 f.clock.value = '2026-10-10T12:00:00.000Z';
 const motion = f.extension.createMotion(f.a, f.group.id, { kind: 'growth', places: 1, expectedRevision: 1 }, 'motion');
 for (const voter of [f.a, f.c]) f.extension.setBallot(voter, f.group.id, motion.id, { choice: 'yes', expectedRevision: 0 }, randomUUID());
 f.db.transaction(() => {
  f.community.suppressAccountCommunity(f.a.accountId, 1);
  f.extension.suppressAccount(f.a.accountId, 1);
  f.extension.purgeAccount(f.a.accountId);
  f.community.purgeAccountCommunity(randomUUID(), f.a.accountId);
 }).immediate();
 const [surviving] = f.extension.listMotions(f.c, f.group.id);
 assert.equal(surviving?.state, 'cancelled');
 assert.equal(surviving?.ownBallot, 'yes');
 assert.deepEqual(f.db.prepare('SELECT account_id FROM community_ballots').all(), [{ account_id: f.c.accountId }]);
 assert.equal(f.db.prepare('SELECT sponsor_account_id FROM community_motions').pluck().get(), '');
});
test('fixed electorate, expiry-only finalization and minimum three yes', () => { const f = b4Fixture(); try {
 f.clock.value = '2026-10-10T12:00:00.000Z'; const motion = f.extension.createMotion(f.a, f.group.id, { kind: 'growth', places: 4, expectedRevision: 1 }, 'motion'); assert.equal(motion.electorateSize, 6); assert.equal(motion.requiredYes, 4);
 for (const person of f.people.slice(0, 4)) f.extension.setBallot(person, f.group.id, motion.id, { choice: 'yes', expectedRevision: 0 }, randomUUID());
 assert.throws(() => f.extension.finalizeMotion(f.a, f.group.id, motion.id)); f.clock.value = motion.expiresAt; assert.equal(f.extension.finalizeMotion(f.a, f.group.id, motion.id).state, 'passed'); assert.equal(f.extension.readPolicy(f.a, f.group.id).capacity, 16); assert.equal(f.extension.finalizeMotion(f.a, f.group.id, motion.id).state, 'passed');
 } finally { f.db.close(); } });
test('unanimous removal only requests independent moderation; subject is excluded', () => { const f = b4Fixture(); try { f.clock.value = '2026-10-10T12:00:00.000Z'; const subject = f.people[1]!, member = f.community.readGroup(subject, f.group.id).members.find(m => m.memberId === f.community.listGroups(subject)[0]!.memberId)!;
 const motion = f.extension.createMotion(f.a, f.group.id, { kind: 'removal', memberId: member.memberId, expectedRevision: 1 }, 'remove'); assert.equal(motion.electorateSize, 5);
 assert.throws(() => f.extension.setBallot(subject, f.group.id, motion.id, { choice: 'yes', expectedRevision: 0 }, 'subject'));
 for (const person of f.people.filter(p => p !== subject)) f.extension.setBallot(person, f.group.id, motion.id, { choice: 'yes', expectedRevision: 0 }, randomUUID()); f.clock.value = motion.expiresAt;
 assert.equal(f.extension.finalizeMotion(f.a, f.group.id, motion.id).state, 'review_pending'); assert.equal(f.community.listGroups(subject).length, 1);
 } finally { f.db.close(); } });
test('departing electors do not shrink required yes or restore old ballots', () => { const f = b4Fixture(); try { f.clock.value = '2026-10-10T12:00:00.000Z'; const motion = f.extension.createMotion(f.a, f.group.id, { kind: 'growth', places: 1, expectedRevision: 1 }, 'motion');
 for (const person of f.people.slice(0, 4)) f.extension.setBallot(person, f.group.id, motion.id, { choice: 'yes', expectedRevision: 0 }, randomUUID());
 const leaver = f.people[3]!; f.db.transaction(() => { f.db.prepare("UPDATE community_members SET state='left',alias='',ended_at=? WHERE group_id=? AND account_id=?").run(f.clock.value, f.group.id, leaver.accountId); f.extension.afterMemberEnds(f.group.id, leaver.accountId); }).immediate();
 f.clock.value = motion.expiresAt; const result = f.extension.finalizeMotion(f.a, f.group.id, motion.id); assert.equal(result.requiredYes, 4); assert.equal(result.state, 'expired');
 } finally { f.db.close(); } });
test('friend sponsor is excluded; one expiring reservation cannot overfill cap20', () => { const f = b4Fixture(); try { f.clock.value = '2026-10-10T12:00:00.000Z'; const motion = f.extension.createMotion(f.a, f.group.id, { kind: 'friend', expectedRevision: 1 }, 'friend'); assert.equal(motion.electorateSize, 5); assert.throws(() => f.extension.setBallot(f.a, f.group.id, motion.id, { choice: 'yes', expectedRevision: 0 }, 'sponsor'));
 for (const person of f.people.slice(1, 5)) f.extension.setBallot(person, f.group.id, motion.id, { choice: 'yes', expectedRevision: 0 }, randomUUID()); f.clock.value = motion.expiresAt; f.extension.finalizeMotion(f.a, f.group.id, motion.id);
 const row = f.db.prepare('SELECT seats,expires_at FROM community_seat_reservations WHERE motion_id=?').get(motion.id) as { seats: number; expires_at: string }; assert.equal(row.seats, 1); assert.equal(Date.parse(row.expires_at) - Date.parse(f.clock.value), DAY_MS); assert.throws(() => reserveCapacity(20, 19, 1, 1)); assert.equal(requiredYes(3), 3);
 } finally { f.db.close(); } });


function removalLinkFixture() {
 const f = b4Fixture(); f.clock.value = '2026-10-10T12:00:00.000Z';
 const subject = f.people[1]!, memberId = f.community.listGroups(subject)[0]!.memberId;
 const input = { kind: 'removal', memberId, expectedRevision: 1 };
 const motion = f.extension.createMotion(f.a, f.group.id, input, 'remove-link');
 return { ...f, subject, memberId, input, motion };
}

test('removal motion links the current visible group member consistently across create list ballot and replay', t => {
 const f = removalLinkFixture(); t.after(() => f.db.close());
 assert.equal(f.motion.subjectMemberId, f.memberId);
 assert.equal(f.extension.listMotions(f.c, f.group.id)[0]!.subjectMemberId, f.memberId);
 const ballot = f.extension.setBallot(f.a, f.group.id, f.motion.id, { choice: 'yes', expectedRevision: 0 }, 'vote');
 assert.equal(ballot.subjectMemberId, f.memberId); assert.equal(ballot.ownBallot, 'yes');
 assert.equal(f.extension.createMotion(f.a, f.group.id, f.input, 'remove-link').subjectMemberId, f.memberId);
 assert.deepEqual(Object.keys(ballot).sort(), ['id', 'kind', 'places', 'subjectMemberId', 'revision', 'state', 'expiresAt', 'electorateSize', 'requiredYes', 'ownBallot', 'ballotRevision'].sort());
 assert.equal(JSON.stringify(ballot).includes(f.subject.accountId), false);
 assert.equal(JSON.stringify(ballot).includes('Synthetic member'), false);
});

test('removal linkage rejects stale group or membership generations promotion and cross-group subjects', t => {
 for (const change of ['group', 'member', 'promotion', 'other-group']) {
  const f = removalLinkFixture(); t.after(() => f.db.close());
  if (change === 'group') f.db.prepare('UPDATE community_groups SET generation=generation+1 WHERE id=?').run(f.group.id);
  else if (change === 'member') f.db.prepare('UPDATE community_members SET generation=generation+1 WHERE group_id=? AND account_id=?').run(f.group.id, f.subject.accountId);
  else if (change === 'promotion') f.db.prepare("UPDATE community_members SET role='admin' WHERE group_id=? AND account_id=?").run(f.group.id, f.subject.accountId);
  else {
   const person = actor(f.db), other = f.community.createGroup(f.a, { name: 'Other group', alias: 'Other owner', membershipDisclosureAccepted: true }, 'other');
   const invite = f.community.issueInvitation(f.a, other.id, {}, 'other-invite'); assert.ok(invite.tokenAvailable);
   f.community.joinInvitation(person, { token: invite.token, alias: 'Other target', membershipDisclosureAccepted: true }, 'other-join');
   f.db.prepare('UPDATE community_motions SET subject_account_id=? WHERE id=?').run(person.accountId, f.motion.id);
  }
  const value = f.extension.listMotions(f.a, f.group.id)[0]!;
  assert.equal(value.subjectMemberId, null); assert.equal(value.state, 'open'); assert.equal(value.id, f.motion.id);
 }
});

test('removal linkage does not follow a subject through leave and rejoin or disclose a closed group', t => {
 const f = removalLinkFixture(); t.after(() => f.db.close());
 f.community.leave(f.subject, f.group.id, {}, 'leave');
 assert.equal(f.extension.listMotions(f.a, f.group.id)[0]!.subjectMemberId, null);
 const newMember = randomUUID();
 f.db.prepare("UPDATE community_members SET state='active',alias='New membership',member_id=?,generation=generation+1,ended_at=NULL WHERE group_id=? AND account_id=?")
  .run(newMember, f.group.id, f.subject.accountId);
 assert.equal(f.extension.listMotions(f.a, f.group.id)[0]!.subjectMemberId, null);
 f.db.prepare("UPDATE community_groups SET state='closed',closed_at=? WHERE id=?").run(f.clock.value, f.group.id);
 assert.throws(() => f.extension.listMotions(f.a, f.group.id), { code: 'community_not_found' });
});

test('blocking preserves open motions, frozen electors and ballots and allows a protected vote through review', t => {
 const f = removalLinkFixture(); t.after(() => f.db.close());
 const { extension, group, motion } = f;
 const growth = extension.createMotion(f.b, group.id, { kind: 'growth', places: 2, expectedRevision: 1 }, 'growth');
 const vote = (person: typeof f.a, choice = 'yes', expectedRevision = 0) =>
  extension.setBallot(person, group.id, motion.id, { choice, expectedRevision }, randomUUID());
 vote(f.a); vote(f.c, 'no');
 const snapshot = () => ['community_motions', 'community_motion_electorate', 'community_ballots'].map(table =>
  f.db.prepare(`SELECT * FROM ${table} ORDER BY rowid`).all());
 const before = snapshot();
 extension.blockMember(f.c, group.id, f.memberId, {}, 'block');
 extension.blockMember(f.b, group.id, group.memberId, {}, 'block-sponsor');
 assert.deepEqual(snapshot(), before);
 const visible = extension.listMotions(f.c, group.id);
 assert.equal(visible.find(value => value.id === growth.id)?.places, 2);
 assert.equal(visible.find(value => value.id === motion.id)?.ownBallot, 'no');
 assert.equal(extension.listMotions(f.a, group.id).find(value => value.id === motion.id)?.ownBallot, 'yes');
 assert.equal(extension.listMotions(f.outsider, group.id).find(value => value.id === motion.id)?.subjectMemberId, f.memberId);
 assert.equal(motion.electorateSize, 5); assert.equal(motion.requiredYes, 4);
 assert.equal(Date.parse(motion.expiresAt) - Date.parse(f.clock.value), 3 * DAY_MS);
 assert.throws(() => vote(f.b), { code: 'community_not_found' });
 assert.equal(vote(f.c, 'yes', 1).ownBallot, 'yes'); vote(f.outsider); vote(f.people[4]!);
 assert.throws(() => extension.finalizeMotion(f.c, group.id, motion.id), { code: 'community_motion_not_due' });
 f.clock.value = motion.expiresAt;
 assert.throws(() => vote(f.c, 'no', 2), { code: 'community_motion_expired' });
 const value = extension.finalizeMotionCommand(f.c, group.id, motion.id, {}, 'finalize');
 assert.equal(value.state, 'review_pending'); assert.equal(value.subjectMemberId, null);
 assert.deepEqual(extension.finalizeMotionCommand(f.c, group.id, motion.id, {}, 'finalize'), value);
 assert.equal(f.community.listGroups(f.b).length, 1);
 extension.reviewRemoval(motion.id, value.revision, { rule: 'Synthetic rule', reason: 'Private review detail',
  restrictionExpiresAt: '2026-10-14T12:00:00.000Z', reviewBinding: 'review' });
 assert.equal(f.community.listGroups(f.b).length, 0);
 const reviewed = extension.listMotions(f.c, group.id).find(row => row.id === motion.id)!;
 assert.equal(reviewed.state, 'passed'); assert.equal(reviewed.subjectAlias, undefined);
 assert.ok(!JSON.stringify(reviewed).includes('Private review detail'));
 f.community.leave(f.c, group.id, {}, 'leave');
 assert.throws(() => extension.listMotions(f.c, group.id), { code: 'community_not_found' });
});

test('a fresh blocked sponsor selects a removal target and proposes a vote using only their own responses', async t => {
 const f = b4Fixture(); t.after(() => f.db.close());
 f.community.updateAlias(f.b, f.group.id, { alias: 'Group alias', expectedRevision: 1 }, 'rename');
 f.extension.blockMember(f.b, f.group.id, f.group.memberId, {}, 'block');
 const sponsor = { ...f.a, sessionId: randomUUID() };
 f.db.prepare('UPDATE synthetic_sessions SET id=? WHERE id=?').run(sponsor.sessionId, f.a.sessionId);
 const routes = createCommunityExtensionRoutes({ context: () => sponsor, serviceFor: () => createCommunityExtension(f.dependencies) });
 const group = f.community.listGroups(sponsor)[0]!, path = `/groups/${group.id}`;
 const targets = () => routes.request(path + '/removal-targets');
 const early = await targets();
 f.clock.value = '2026-10-10T12:00:00.000Z';
 const response = await targets();
 assert.equal(response.status, 200);
 assert.equal(early.status, 403, 'the sponsor must meet the same tenure as for a motion');
 assert.equal(response.headers.get('cache-control'), 'no-store');
 const rows = await response.json() as { memberId: string; alias: string }[];
 const target = rows.find(row => row.alias === 'Group alias');
 assert.ok(target);
 assert.deepEqual(target, { memberId: target.memberId, alias: 'Group alias', sharingLabel: 'Nothing shared with you' });
 assert.equal(rows.some(row => row.memberId === group.memberId), false);
 assert.equal(f.community.readGroup(sponsor, group.id).members.some(m => m.memberId === target.memberId), false);
 assert.equal(f.extension.rosterProfiles(sponsor, group.id).some(m => m.memberId === target.memberId), false);
 assert.throws(() => f.community.removeMember(sponsor, group.id, target.memberId, { expectedRevision: 2 }, 'direct'),
  { code: 'community_governed_action_required' });
 const policy = await (await routes.request(path + '/policy')).json() as { revision: number };
 const proposed = await routes.request(path + '/motions?presentation=1', { method: 'POST',
  headers: { 'content-type': 'application/json', 'idempotency-key': 'propose' },
  body: JSON.stringify({ kind: 'removal', memberId: target.memberId, expectedRevision: policy.revision }) });
 assert.equal(proposed.status, 201);
 const motion = await proposed.json() as { state: string; subjectAlias: string; subjectMemberId: string | null };
 assert.equal(motion.state, 'open'); assert.equal(motion.subjectAlias, target.alias); assert.equal(motion.subjectMemberId, null);
 f.db.prepare('UPDATE synthetic_accounts SET age=17 WHERE id=?').run(f.b.accountId);
 assert.equal((await (await targets()).json() as typeof rows).some(row => row.memberId === target.memberId), false);
});

test('a blocked sponsor can propose removal, with only an alias and fixed reason for the subject', async t => {
 const f = b4Fixture(); t.after(() => f.db.close());
 const memberId = f.community.listGroups(f.b)[0]!.memberId;
 f.extension.blockMember(f.b, f.group.id, f.group.memberId, {}, 'block');
 f.clock.value = '2026-10-10T12:00:00.000Z';
 const input = { kind: 'removal', memberId, expectedRevision: 1 };
 assert.throws(() => f.extension.createMotion(f.a, f.group.id, { ...input, reason: 'Unscreened text' }, 'invalid'), { code: 'community_invalid_input' });
 assert.throws(() => f.community.removeMember(f.a, f.group.id, memberId, { expectedRevision: 1 }, 'direct'), { code: 'community_governed_action_required' });
 const motion = f.extension.createMotion(f.a, f.group.id, input, 'propose');
 assert.deepEqual(motion, { id: motion.id, kind: 'removal', places: null, subjectMemberId: null,
  subjectAlias: 'Synthetic member', removalReason: 'Group membership review', state: 'open', revision: 1,
  expiresAt: '2026-10-13T12:00:00.000Z', electorateSize: 5, requiredYes: 4, ownBallot: null, ballotRevision: 0 });
 assert.deepEqual(f.extension.createMotion(f.a, f.group.id, input, 'propose'), motion);
 assert.deepEqual(f.extension.listMotions(f.a, f.group.id), [motion]);
 assert.deepEqual(f.extension.setBallot(f.a, f.group.id, motion.id, { choice: 'yes', expectedRevision: 0 }, 'vote'),
  { ...motion, ownBallot: 'yes', ballotRevision: 1 });
 assert.equal(f.community.readGroup(f.a, f.group.id).members.some(m => m.memberId === memberId), false);
 assert.equal(f.extension.rosterProfiles(f.a, f.group.id).some(m => m.memberId === memberId), false);
 const routes = createCommunityExtensionRoutes({ context: () => f.a, serviceFor: () => f.extension });
 const path = `/groups/${f.group.id}/motions`;
 const legacy = await (await routes.request(path)).json() as Record<string, unknown>[];
 assert.deepEqual(Object.keys(legacy[0]!).sort(), ['id', 'kind', 'places', 'subjectMemberId', 'revision', 'state', 'expiresAt', 'electorateSize', 'requiredYes', 'ownBallot', 'ballotRevision'].sort());
 assert.equal(legacy[0]!.subjectMemberId, null);
 assert.deepEqual(await (await routes.request(path + '?presentation=1')).json(), f.extension.listMotions(f.a, f.group.id));
 f.db.prepare('UPDATE community_motion_electorate SET active=0 WHERE account_id=?').run(f.a.accountId);
 assert.deepEqual(f.extension.listMotions(f.a, f.group.id), []);
 assert.throws(() => f.extension.setBallot(f.a, f.group.id, motion.id, { choice: 'yes', expectedRevision: 0 }, 'vote'), { code: 'community_not_found' });
 assert.throws(() => f.extension.finalizeMotion(f.a, f.group.id, motion.id), { code: 'community_not_found' });
});

test('removal linkage rechecks eligibility and generations on replay without changing stored motion history', t => {
 const f = removalLinkFixture(); t.after(() => f.db.close());
 f.extension.setBallot(f.a, f.group.id, f.motion.id, { choice: 'yes', expectedRevision: 0 }, 'vote');
 f.db.prepare('UPDATE synthetic_accounts SET age=NULL WHERE id=?').run(f.subject.accountId);
 const replay = f.extension.setBallot(f.a, f.group.id, f.motion.id, { choice: 'yes', expectedRevision: 0 }, 'vote');
 assert.equal(replay.subjectMemberId, null); assert.equal(replay.ownBallot, 'yes');
 f.db.prepare('UPDATE synthetic_accounts SET age=17 WHERE id=?').run(f.subject.accountId);
 assert.equal(f.extension.listMotions(f.a, f.group.id)[0]!.subjectMemberId, null);
 f.db.prepare('UPDATE synthetic_accounts SET age=40 WHERE id=?').run(f.subject.accountId);
 f.db.prepare('UPDATE community_members SET generation=generation+1 WHERE group_id=? AND account_id=?').run(f.group.id, f.subject.accountId);
 assert.equal(f.extension.createMotion(f.a, f.group.id, f.input, 'remove-link').subjectMemberId, null);
 assert.deepEqual(f.db.prepare('SELECT subject_generation,state FROM community_motions WHERE id=?').get(f.motion.id), { subject_generation: 1, state: 'open' });
});

test('passed ordinary removal returns unavailable current linkage without restoring removed identity on finalization replay', t => {
 const f = removalLinkFixture(); t.after(() => f.db.close());
 const { moderation: _moderation, ...dependencies } = f.dependencies; const extension = createCommunityExtension(dependencies);
 for (const person of f.people.filter(person => person !== f.subject))
  extension.setBallot(person, f.group.id, f.motion.id, { choice: 'yes', expectedRevision: 0 }, randomUUID());
 f.clock.value = f.motion.expiresAt;
 const value = extension.finalizeMotionCommand(f.a, f.group.id, f.motion.id, {}, 'finalize');
 assert.equal(value.state, 'passed'); assert.equal(value.subjectMemberId, null);
 assert.equal(extension.listMotions(f.a, f.group.id)[0]!.subjectMemberId, null);
 assert.equal(extension.finalizeMotionCommand(f.a, f.group.id, f.motion.id, {}, 'finalize').subjectMemberId, null);
 assert.equal(f.db.prepare('SELECT 1 FROM community_safety_notices').get(), undefined);
});

test('growth places survive ordinary sponsor create reload ballot finalization and receipt replay without exposing identities', t => {
 const f = b4Fixture(); t.after(() => f.db.close()); f.clock.value = '2026-10-10T12:00:00.000Z';
 const input = { kind: 'growth', places: 3, expectedRevision: 1 }, sponsor = f.b;
 const created = f.extension.createMotion(sponsor, f.group.id, input, 'growth');
 assert.equal(created.places, 3); assert.equal(created.subjectMemberId, null);
 assert.equal(f.extension.listMotions(f.c, f.group.id)[0]!.places, 3);
 for (const person of f.people.slice(0, 4)) assert.equal(f.extension.setBallot(person, f.group.id, created.id, { choice: 'yes', expectedRevision: 0 }, randomUUID()).places, 3);
 f.clock.value = created.expiresAt;
 const result = f.extension.finalizeMotionCommand(f.c, f.group.id, created.id, {}, 'finish');
 assert.equal(result.state, 'passed'); assert.equal(result.places, 3); assert.equal(f.extension.readPolicy(f.a, f.group.id).capacity, 15);
 assert.equal(f.extension.createMotion(sponsor, f.group.id, input, 'growth').places, 3);
 assert.deepEqual(f.extension.finalizeMotionCommand(f.c, f.group.id, created.id, {}, 'finish'), result);
 assert.equal(f.community.readGroup(f.a, f.group.id).members.length, 6);
 assert.deepEqual(Object.keys(result).sort(), ['id', 'kind', 'places', 'subjectMemberId', 'revision', 'state', 'expiresAt', 'electorateSize', 'requiredYes', 'ownBallot', 'ballotRevision'].sort());
 assert.equal(JSON.stringify(result).includes(sponsor.accountId), false);
 assert.equal((f.db.prepare('SELECT seats FROM community_seat_reservations WHERE motion_id=?').get(created.id) as { seats: number }).seats, 3);
});

test('growth requested places remain visible after expiry while non-removal motions project null subject and non-growth null places', t => {
 const f = b4Fixture(); t.after(() => f.db.close()); f.clock.value = '2026-10-10T12:00:00.000Z';
 const growth = f.extension.createMotion(f.a, f.group.id, { kind: 'growth', places: 4, expectedRevision: 1 }, 'growth');
 const friend = f.extension.createMotion(f.b, f.group.id, { kind: 'friend', expectedRevision: 1 }, 'friend');
 assert.equal(growth.subjectMemberId, null); assert.equal(friend.subjectMemberId, null);
 assert.equal(friend.places, null);
 const listed = f.extension.listMotions(f.a, f.group.id);
 assert.equal(listed.find(value => value.id === growth.id)!.subjectMemberId, null);
 assert.equal(listed.find(value => value.id === friend.id)!.subjectMemberId, null);
 f.clock.value = growth.expiresAt;
 assert.equal(f.extension.listMotions(f.c, f.group.id).find(value => value.id === growth.id)!.state, 'awaiting_finalization');
 const expired = f.extension.finalizeMotion(f.a, f.group.id, growth.id);
 assert.equal(expired.state, 'expired'); assert.equal(expired.places, 4); assert.equal(f.extension.readPolicy(f.a, f.group.id).capacity, 12);
 const removal = removalLinkFixture(); t.after(() => removal.db.close()); assert.equal(removal.motion.places, null);
});

test('growth projection rejects corrupt stored fractional places instead of rounding or guessing', t => {
 const f = b4Fixture(); t.after(() => f.db.close()); f.clock.value = '2026-10-10T12:00:00.000Z';
 const input = { kind: 'growth', places: 1, expectedRevision: 1 }, motion = f.extension.createMotion(f.a, f.group.id, input, 'growth');
 f.db.prepare('UPDATE community_motions SET places=1.5 WHERE id=?').run(motion.id);
 assert.throws(() => f.extension.listMotions(f.c, f.group.id), { code: 'community_integrity_unavailable' });
 assert.throws(() => f.extension.createMotion(f.a, f.group.id, input, 'growth'), { code: 'community_integrity_unavailable' });
 assert.equal((f.db.prepare('SELECT places FROM community_motions WHERE id=?').get(motion.id) as { places: number }).places, 1.5);
});

