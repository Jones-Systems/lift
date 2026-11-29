import type { CommunityPost, CommunityPostsPage } from '../../src/api/community';

export const G = '11111111-1111-4111-8111-111111111111', P = '22222222-2222-4222-8222-222222222222';
export const C = '33333333-3333-4333-8333-333333333333', D = '44444444-4444-4444-8444-444444444444';
export const at = '2026-10-09T12:00:00.000Z';
export const post = (extra: Partial<CommunityPost> = {}): CommunityPost => ({ id: P, revision: 1, kind: 'check_in', state: 'published',
  createdAt: at, expiresAt: at, ...extra });
export const currentPage: CommunityPostsPage = {
  posts: [post({ text: 'Current page content', alias: 'Leaf', template: 'checking_in' })],
  nextCursor: C,
};

export const moderationPage: CommunityPostsPage = {
  posts: (['pending', 'hidden', 'rejected'] as const).map((state, i) =>
    post({ id: [P, C, D][i]!, state, alias: `Private ${state}`, text: `Secret ${state}`, template: 'at_my_pace' })),
  nextCursor: null,
};

export const longContentPage: CommunityPostsPage = {
  posts: [post(), post({ id: C, kind: 'win', text: 'W'.repeat(500), alias: 'A'.repeat(60) })],
  nextCursor: null,
};

export function paginatedPage(cursor: string | null, first = currentPage): CommunityPostsPage {
  if (cursor === C) return { posts: [], nextCursor: D };
  if (cursor === D) return { posts: [post({ id: D, text: 'Later page' })], nextCursor: null };
  return first;
}
