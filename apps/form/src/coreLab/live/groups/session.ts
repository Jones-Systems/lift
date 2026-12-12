import { createContext, useContext } from 'react';
import type {
  CommunityGroup, CommunityGroupDetail, CommunityIssuedInvitation, CommunityMember, CommunitySafetyReference,
} from '../../../api/community';
import { ApiError } from '../../../api/transport';
import { createMatchingController } from '../../../community/matching';
import { createSharingConsumer } from '../../../community/sharing';
import type { CommunityRuntimeContext } from '../../../FormRuntime';
import type { Direction } from '../../contract';

export type MemberKey = Pick<CommunityGroup, 'id' | 'memberId'>;
export type Room = CommunityGroupDetail & { me: CommunityMember };
export type GroupPage = 'activity' | 'together' | 'members' | 'manage' | 'sharing' | 'profile' | 'compose' | 'invitations' | 'votes';
export type GroupRoute = { page: GroupPage; group: MemberKey; cursor?: string; issued?: CommunityIssuedInvitation };
export type Route = { page: 'home' | 'join' | 'create' | 'matching' | 'safety' } | GroupRoute |
  { page: 'report'; group: MemberKey; reference: CommunitySafetyReference };
export const home = { page: 'home' } as const;
export const room = ({ id, memberId }: MemberKey, page: GroupPage = 'activity') => ({ page, group: { id, memberId } });
export type Result = { route: Route; notice?: string };
export type Change<T> = {
  label: string;
  send(key: string): Promise<T>;
  finish(value: T): Result;
  retry?(key: string): Promise<unknown>;
};

export function bind(ctx: CommunityRuntimeContext) {
  const api = ctx.community;
  const groups = api.createGroupController();
  const matching = createMatchingController(api);
  const sharing = createSharingConsumer(api);
  let join = api.createInvitationJoinController();
  let active = true;
  return {
    api, groups, matching, sharing,
    get join() { return join; },
    clearInvitation() {
      join.dispose();
      join = api.createInvitationJoinController();
    },
    current: () => active && ctx.isCurrentSession() && !groups.getSnapshot().disposed,
    dispose() {
      active = false;
      groups.dispose();
      matching.dispose();
      sharing.dispose();
      join.dispose();
    },
  };
}

export type Session = ReturnType<typeof bind>;
export type Controls = {
  design: Direction;
  session: Session;
  go(route: Route): void;
  lostAccess(error: unknown): boolean;
  change<T>(input: Change<T>): void;
};
export const CommunityContext = createContext<Controls | null>(null);
export function useCommunity() {
  const ctx = useContext(CommunityContext);
  if (!ctx) throw new Error('A mounted Community session is required.');
  return { ...ctx, ...ctx.session, theme: ctx.design.theme };
}

export function failure(error: unknown, fallback: string) {
  if (!(error instanceof ApiError)) return fallback;
  switch (error.code) {
    case 'community_adult_eligibility_unavailable': return 'Groups are for adults 18 and over. Form couldn’t confirm eligibility from your profile.';
    case 'community_invitation_unavailable': return 'This invitation is unavailable. Ask for a new code.';
    case 'community_text_rejected': return 'Please rephrase your text and try again.';
    case 'community_invalid_input': return 'Check your entries. Leave out links, line breaks and angle brackets.';
    case 'community_posting_unavailable': return 'Posting is unavailable right now.';
    case 'community_matching_cooldown': return 'There’s a waiting period before you can match again.';
    case 'community_already_matched': return 'You already belong to a matched group.';
    case 'community_governed_action_required': return 'This group requires a vote first.';
    case 'community_motion_tenure_required': return 'Your account and membership must both be at least a week old to propose a vote.';
    case 'community_electorate_unavailable': return 'There aren’t enough eligible voters yet.';
    case 'community_membership_changed':
    case 'stale_revision': return 'Things have changed. Review the latest details before trying again.';
    case 'community_intent_capacity': return 'Close and reopen Community before making more changes.';
    case 'session_changed': return 'This session has ended. Return to your account.';
  }
  if (error.status === 429) return 'You’ve reached a limit. Try again later.';
  if (error.status === 403 || error.status === 404) return 'This is unavailable to your account right now.';
  return fallback;
}

export async function loadRoom(session: Session, key: MemberKey): Promise<Room> {
  await session.groups.loadDetail(key.id);
  const detail = session.groups.getSnapshot().detail.data;
  const me = detail?.members.find(person => person.memberId === key.memberId);
  if (!detail || detail.id !== key.id || detail.memberId !== key.memberId || !me || me.role !== detail.role) {
    throw new ApiError(403, 'community_membership_changed', 'Membership changed.');
  }
  return { ...detail, me };
}

export function assertMembership(group: Room, session: Session) {
  const current = session.sharing.getSnapshot().groups[group.id]?.membership.data;
  if (!session.current() || !current || current.memberId !== group.memberId ||
    current.role !== group.role || current.memberRevision !== group.me.revision) {
    throw new ApiError(403, 'community_membership_changed', 'Membership changed.');
  }
}
