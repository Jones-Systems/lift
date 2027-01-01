// Presentation model for family invitations. Pure: roles, seats, invitation rows and action availability come
// from the consumer's published snapshot. Seat counts are display only; the server owns capacity and access.
import type { FamilyConsumerState } from './familyConsumer';
import type { FamilyCommand } from './family.types';
import type { ActionView, MembershipTone } from './presentation';

export type FamilyRole = 'none' | 'owner' | 'member';
export type FamilyNotice = {
  tone: MembershipTone;
  title: string;
  detail: string;
  reference: string | null;
  /** The original command is retained; Check again reads its receipt and never sends it twice. */
  recovery: boolean;
};

export type FamilyMemberRow = { accountId: string; label: string; detail: string; you: boolean; remove: ActionView };
export type FamilyInviteRow = { invitationId: string; label: string; revoke: ActionView };
export type FamilyInboundRow = { invitationId: string; label: string; accept: ActionView };

export type FamilyView = {
  /** Hidden when the root supplies no family ports or the session closed; membership explains the latter. */
  visible: boolean;
  role: FamilyRole | null;
  notice: FamilyNotice | null;
  seats: { used: number; total: number; pending: number } | null;
  access: { label: string; tone: MembershipTone } | null;
  members: FamilyMemberRow[];
  pending: FamilyInviteRow[];
  inbound: FamilyInboundRow[];
  inboundNotice: string | null;
  invite: ActionView;
  create: ActionView;
  leave: ActionView;
  checkAgain: ActionView;
  retry: ActionView;
};

export type FamilyCommandKind = FamilyCommand['type'];

/** Short, non-identifying label for an opaque account ID; never shows the whole identifier. */
export function accountLabel(accountId: string): string {
  const tail = accountId.replace(/[^a-zA-Z0-9]/g, '').slice(-4);
  return tail ? `Account ···${tail}` : 'Account';
}

export const FAMILY_RECEIPTS: Readonly<Record<FamilyCommandKind, string>> = {
  create: 'Family created. You hold the first seat.',
  accept: 'You joined the family.',
  invite: 'Invitation sent. It appears in their Form app to accept.',
  revoke: 'Invitation cancelled.',
  remove: 'Member removed from your family.',
  leave: 'You left the family.',
};

const SESSION_REASONS = new Set(['authentication_required', 'session_changed', 'disposed', 'family_unavailable']);
const FAILURES: Readonly<Record<string, { title: string; detail: string }>> = {
  family_read_failed: { title: 'Couldn’t load your family', detail: 'Check your connection and try again.' },
  idempotency_key_missing: { title: 'Nothing was sent', detail: 'A secure request key isn’t available on this device.' },
};

const hidden: ActionView = { visible: false, available: false, reason: null };
const action = (available: boolean, reason: string | null): ActionView =>
  ({ visible: true, available, reason: available ? null : reason });

function notice(state: FamilyConsumerState): FamilyNotice | null {
  const { status, reason } = state.family;
  if (status === 'loading' || (status === 'unavailable' && reason === 'not_loaded')) {
    return { tone: 'busy', title: 'Loading family', detail: 'Checking who shares your membership.', reference: null, recovery: false };
  }
  if (status === 'submitting') {
    return { tone: 'busy', title: 'Saving your change', detail: 'Waiting for Form to confirm.', reference: null, recovery: false };
  }
  if (status === 'unknown') {
    return { tone: 'warning', title: 'Change not confirmed',
      detail: 'We couldn’t confirm your last family change. Check again looks up that same request; it won’t be sent twice.',
      reference: reason, recovery: true };
  }
  if (status === 'failed') {
    const known = reason ? FAILURES[reason] : undefined;
    return { tone: 'error', title: known?.title ?? 'That change wasn’t made',
      detail: known?.detail ?? 'Form didn’t accept it, so your family is unchanged.', reference: reason, recovery: false };
  }
  return null;
}

export function familyView(state: FamilyConsumerState, viewerAccountId: string, inviteDraft: string): FamilyView {
  const { family, invitations } = state;
  const empty: FamilyView = { visible: false, role: null, notice: null, seats: null, access: null, members: [], pending: [],
    inbound: [], inboundNotice: null, invite: hidden, create: hidden, leave: hidden, checkAgain: hidden, retry: hidden };
  if (family.status === 'unavailable' && family.reason && SESSION_REASONS.has(family.reason)) return empty;

  const snapshot = family.snapshot;
  const loaded = family.status !== 'loading' && !(family.status === 'unavailable' && family.reason === 'not_loaded');
  const role: FamilyRole | null = snapshot
    ? (snapshot.ownerAccountId === viewerAccountId ? 'owner'
      : snapshot.members.some(member => member.accountId === viewerAccountId) ? 'member' : null)
    : (loaded && family.status !== 'unknown' ? 'none' : null);

  const busy = state.busy || family.status === 'loading' || family.status === 'submitting';
  const blocked = busy ? 'Wait for the current change to finish.'
    : family.status === 'unknown' ? 'Check your last change first.' : null;

  const seats = snapshot ? { used: snapshot.members.length, total: snapshot.totalSeats, pending: snapshot.pendingInvitations.length } : null;
  const access = snapshot ? {
    active: { label: 'Your family access is active.', tone: 'success' as const },
    inactive: { label: 'Your family access isn’t active.', tone: 'info' as const },
    unknown: { label: 'Form is still confirming your family access.', tone: 'warning' as const },
  }[snapshot.entitlement.status] : null;

  const members: FamilyMemberRow[] = snapshot ? snapshot.members.map(member => {
    const you = member.accountId === viewerAccountId;
    return {
      accountId: member.accountId,
      label: you ? 'You' : accountLabel(member.accountId),
      detail: member.role === 'owner' ? 'Owner' : 'Member',
      you,
      remove: role === 'owner' && member.role === 'member' ? action(!blocked, blocked) : hidden,
    };
  }) : [];
  const pending: FamilyInviteRow[] = snapshot ? snapshot.pendingInvitations.map(invite => ({
    invitationId: invite.invitationId, label: accountLabel(invite.inviteeAccountId),
    revoke: role === 'owner' ? action(!blocked, blocked) : hidden,
  })) : [];

  const draft = inviteDraft.trim();
  let invite = hidden;
  if (role === 'owner' && snapshot && seats) {
    const reason = blocked
      ?? (seats.used >= seats.total ? `All ${seats.total} seats are in use.` : null)
      ?? (!draft ? 'Enter their Form account ID first.' : null)
      ?? (snapshot.members.some(member => member.accountId === draft) ? 'That account is already in your family.' : null)
      ?? (snapshot.pendingInvitations.some(item => item.inviteeAccountId === draft) ? 'That account already has an invitation.' : null);
    invite = action(!reason, reason);
  }

  const inboundReady = invitations.status === 'ready';
  const inbound: FamilyInboundRow[] = inboundReady && role !== 'member' ? invitations.items.map(item => ({
    invitationId: item.invitationId, label: `Invitation from ${accountLabel(item.ownerAccountId)}`,
    accept: action(!blocked, blocked),
  })) : [];
  const inboundNotice = invitations.status === 'failed' ? 'Couldn’t check for invitations. Try again in a moment.' : null;

  return {
    visible: true, role, notice: notice(state), seats, access, members, pending, inbound, inboundNotice, invite,
    create: role === 'none' ? action(!blocked, blocked) : hidden,
    leave: role === 'member' ? action(!blocked, blocked) : hidden,
    checkAgain: family.status === 'unknown' ? action(!state.busy, 'Wait for the current check to finish.') : hidden,
    retry: (family.status === 'failed' && family.reason === 'family_read_failed') || invitations.status === 'failed'
      ? action(!busy, 'Wait for the current change to finish.') : hidden,
  };
}
