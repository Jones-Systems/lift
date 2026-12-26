import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import { createCommunityExtension } from '../../src/community/extension-service.js';
import { createCommunityExtensionRoutes } from '../../src/community/extension-routes.js';
import { b4Fixture } from './b4-fixture.js';
const win = { kind: 'win', text: 'Synthetic progress at my pace', policyVersion: 'community-v1', audiencePreviewAccepted: true };
test('pending is author-only; qualified review and current ACL govern publication', () => { const f = b4Fixture(); try {
 const post = f.extension.createPost(f.a, f.group.id, win, 'post'); assert.equal(post.state, 'pending'); assert.equal(f.extension.listPosts(f.b, f.group.id).length, 0); assert.equal(f.extension.listPosts(f.a, f.group.id)[0]?.text, win.text);
 f.extension.reviewPost(post.id, post.revision, 'publish'); assert.equal(f.extension.listPosts(f.b, f.group.id).length, 1);
 assert.equal(f.extension.setReaction(f.b, f.group.id, post.id, { active: true, reaction: 'cheer', expectedRevision: 0 }, 'cheer').active, true);
 f.extension.hidePost(f.a, f.group.id, post.id, { expectedRevision: 2 }, 'hide'); assert.equal(f.extension.listPosts(f.b, f.group.id).length, 0);
 assert.throws(() => f.extension.setReaction(f.b, f.group.id, post.id, { active: true, reaction: 'cheer', expectedRevision: 1 }, 'cheer2'));
 } finally { f.db.close(); } });
test('a member who becomes an admin, or stops being one, keeps their posts and reactions', t => {
 const f = b4Fixture(); t.after(() => f.db.close());
 f.db.prepare('DELETE FROM community_group_policy WHERE group_id=?').run(f.group.id);
 const post = f.extension.createPost(f.b, f.group.id, win, 'post'); f.extension.reviewPost(post.id, 1, 'publish');
 const owners = f.extension.createPost(f.a, f.group.id, win, 'owner-post'); f.extension.reviewPost(owners.id, 1, 'publish');
 assert.deepEqual(f.extension.setReaction(f.b, f.group.id, owners.id, { active: true, reaction: 'cheer', expectedRevision: 0 }, 'cheer'), { active: true, revision: 1 });
 const memberId = f.community.listGroups(f.b)[0]!.memberId;
 for (const role of ['admin', 'member'] as const) {
  const { revision } = f.community.readGroup(f.a, f.group.id).members.find(m => m.memberId === memberId)!;
  f.community.updateRole(f.a, f.group.id, memberId, { role, expectedRevision: revision }, role);
  for (const person of [f.a, f.b, f.c]) assert.ok(f.extension.listPosts(person, f.group.id).some(p => p.id === post.id), role);
 }
 assert.deepEqual(f.extension.setReaction(f.b, f.group.id, owners.id, { active: false, reaction: 'cheer', expectedRevision: 1 }, 'withdraw'), { active: false, revision: 2 });
 assert.equal(f.extension.hidePost(f.b, f.group.id, post.id, { expectedRevision: 2 }, 'hide').state, 'hidden');
 // Posts from before someone left stay hidden, also when they come back.
 const again = f.extension.createPost(f.b, f.group.id, win, 'again'); f.extension.reviewPost(again.id, 1, 'publish');
 f.community.leave(f.b, f.group.id, {}, 'leave'); f.join(f.b);
 assert.deepEqual(f.extension.listPosts(f.a, f.group.id).map(p => p.id), [owners.id]);
});
test('missing real moderation/support/retention never publishes fixtures by default', () => { const f = b4Fixture(); try { const { support: _support, textModeration: _text, moderation: _moderation, ...deps } = f.dependencies; const service = createCommunityExtension(deps); assert.equal(service.capabilities().posting, false); assert.throws(() => service.createPost(f.a, f.group.id, win, randomUUID())); } finally { f.db.close(); } });
test('same key changed intent conflicts and receipts contain no UGC text', () => { const f = b4Fixture(); try { f.extension.createPost(f.a, f.group.id, win, 'post'); assert.throws(() => f.extension.createPost(f.a, f.group.id, { ...win, text: 'Different intent' }, 'post')); const row = f.db.prepare("SELECT * FROM community_extension_receipts WHERE operation='post'").get(); assert.equal(JSON.stringify(row).includes(win.text), false); } finally { f.db.close(); } });
test('expiry is enforced synchronously before any janitor', () => { const f = b4Fixture(); try { const post = f.extension.createPost(f.a, f.group.id, win, 'post'); f.clock.value = post.expiresAt; assert.deepEqual(f.extension.listPosts(f.a, f.group.id), []); } finally { f.db.close(); } });
test('strict post shape rejects account IDs, HTML, links, text over limit and unsupported media', () => { const f = b4Fixture(); try { for (const input of [{ ...win, accountId: f.b.accountId }, { ...win, text: '<b>unsafe</b>' }, { ...win, text: 'https://example.invalid' }, { ...win, text: 'x'.repeat(501) }, { ...win, media: 'private-photo' }]) assert.throws(() => f.extension.createPost(f.a, f.group.id, input, randomUUID())); } finally { f.db.close(); } });
test('streamed body over8KiB is rejected before parse; errors retain no-store', async () => { const f = b4Fixture(); try { const routes = createCommunityExtensionRoutes({ context: () => f.a, serviceFor: () => f.extension });
 const stream = new ReadableStream<Uint8Array>({ start(controller) { controller.enqueue(new TextEncoder().encode(' '.repeat(8193))); controller.close(); } });
 const response = await routes.request(new Request('http://synthetic.invalid/me/matching/enroll', { method: 'POST', headers: { 'content-type': 'application/json', 'idempotency-key': 'stream' }, body: stream, duplex: 'half' } as RequestInit)); assert.equal(response.status, 413); assert.equal(response.headers.get('cache-control'), 'no-store');
 assert.equal((f.db.prepare('SELECT count(*) n FROM community_match_enrollments').get() as { n: number }).n, 0);
 } finally { f.db.close(); } });
test('opaque cursor is actor/group/generation-bound and revalidates current visibility', () => { const f = b4Fixture(); try { const at = f.clock.value;
 for (let i = 0; i < 21; i++) f.db.prepare("INSERT INTO community_posts VALUES(?,?,1,?,1,1,'check_in','checking_in',NULL,'published','community-v1',?,?)").run(randomUUID(), f.group.id, f.a.accountId, at, '2026-10-20T12:00:00.000Z');
 const first = f.extension.readPostsPage(f.b, f.group.id); assert.equal(first.posts.length, 20); assert.ok(first.nextCursor);
 assert.throws(() => f.extension.readPostsPage(f.c, f.group.id, first.nextCursor!));
 const second = f.extension.readPostsPage(f.b, f.group.id, first.nextCursor!); assert.equal(second.posts.length, 1); assert.equal(second.nextCursor, null);
 f.db.prepare('UPDATE community_members SET generation=generation+1 WHERE group_id=? AND account_id=?').run(f.group.id, f.b.accountId); assert.throws(() => f.extension.readPostsPage(f.b, f.group.id, first.nextCursor!));
 } finally { f.db.close(); } });
