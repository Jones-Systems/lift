import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { useState, type ReactNode } from 'react';
import { Text, View } from 'react-native';
import type { CommunityIssuedInvitation, CommunityMotion, CommunityPolicy } from '../../../api/community';
import { ApiError } from '../../../api/transport';
import { Type } from '../../kit';
import { room, useCommunity, type Room } from './session';
import { Confirm, Heading, Note, Panel, PickOne, Read, s, Submit } from './ui';

type Props = { group: Room; issued?: CommunityIssuedInvitation };

export function Policy({ group, children }: { group: Room; children(policy: CommunityPolicy | null): ReactNode }) {
  const { groups } = useCommunity();
  return <Read name="group policy" load={async () => {
    try {
      await groups.loadPolicy(group.id);
      const policy = groups.getSnapshot().policy;
      if (policy.groupId !== group.id || !policy.data) throw new Error();
      return policy.data;
    } catch (error) {
      if (error instanceof ApiError && error.status === 404 && error.code === 'community_not_found') return null;
      throw error;
    }
  }}>{children}</Read>;
}

function Code({ group, issued }: Props) {
  const { theme } = useCommunity();
  if (!issued || group.id !== issued.groupId) return null;
  if (!issued.tokenAvailable || issued.state !== 'pending') return <Panel>
    <Type theme={theme}>No code is available. Check the invitation’s status and revoke any unused invitation.</Type>
  </Panel>;
  return <Panel>
    <Type theme={theme} role="strong">One-time invitation · {group.name}</Type>
    <Note>Select and copy the code now. Send it privately to one person. It won’t appear again after you leave.</Note>
    <Text selectable style={{ color: theme.ink, fontFamily: theme.body, fontSize: v3.typeSize.pt18 }}>{issued.token}</Text>
    <Note>Expires {new Date(issued.expiresAt).toLocaleString()}</Note>
  </Panel>;
}

export function Invitations({ group, issued }: Props) {
  const { groups, change, theme } = useCommunity();
  if (group.role === 'member') return <Note>Invitation management requires an owner or admin.</Note>;
  const destination = room(group, 'invitations');
  return <>
    <Heading title="Invitations" detail={`Anyone with a valid code can preview ${group.name} and request to join. Matched groups require a vote.`} />
    <Code group={group} issued={issued} />
    <Read name="invitations" load={async () => {
      await groups.loadInvitations(group.id);
      return groups.getSnapshot().invitations.data!;
    }}>{list => <>
      <Policy group={group}>{policy => policy ? <Note>Open Group decisions to propose an invitation.</Note> :
        <Submit label="Create invitation" onPress={() => change({
        label: 'Create invitation', send: key => groups.issueInvitation(group.id, key), retry: key => groups.retry(key),
        finish: value => ({ route: { ...destination, issued: value } }),
      })} />}</Policy>
      {!list.length && <Note>No invitations to show.</Note>}
      {list.map((invite, index) => <View key={invite.id} style={[s.section, { borderColor: theme.line }]}>
        <Type theme={theme} role="strong">Invitation {index + 1} · {invite.state}</Type>
        <Note>Created {new Date(invite.createdAt).toLocaleString()} · Expires {new Date(invite.expiresAt).toLocaleString()}</Note>
        {invite.state === 'pending' && <>
          <Confirm label={`Revoke invitation ${index + 1}`} explain="This code will stop working."
            onConfirm={() => change({ label: 'Revoke invitation',
              send: key => groups.revokeInvitation(group.id, invite.id, invite.revision, key),
              retry: key => groups.retry(key), finish: value => ({ route: destination, notice: `Invitation status · ${value.state}` }) })} />
          <Confirm label={`Replace invitation ${index + 1}`} explain="Invalidate the original code and issue a new one."
            onConfirm={() => change({ label: 'Replace invitation',
              send: key => groups.replaceInvitation(group.id, invite.id, invite.revision, key),
              retry: key => groups.retry(key), finish: value => ({ route: { ...destination, issued: value } }) })} />
        </>}
      </View>)}
    </>}</Read>
  </>;
}

function Ballot({ group, motion }: { group: Room; motion: CommunityMotion }) {
  const { theme, change, api } = useCommunity();
  const [choice, select] = useState(motion.ownBallot);
  const subject = group.members.find(member => member.memberId === motion.subjectMemberId);
  const title = motion.kind === 'growth' ? `Add ${motion.places} group ${motion.places === 1 ? 'place' : 'places'}`
    : motion.kind === 'friend' ? 'Reserve a place for a friend' : `Remove ${subject?.alias ?? 'a member'}`;
  const destination = room(group, 'votes');
  return <View style={[s.section, { borderColor: theme.line }]}>
    <Type theme={theme} role="strong">{title}</Type>
    <Note>{motion.state.replace(/_/g, ' ')} · {motion.requiredYes} yes votes needed from {motion.electorateSize} voters</Note>
    <Note>Voting deadline · {new Date(motion.expiresAt).toLocaleString()}</Note>
    {motion.ownBallot && <Note>Your recorded vote · {motion.ownBallot}</Note>}
    {motion.kind === 'removal' && !subject ? <Note>Member unavailable.</Note> : motion.state === 'open' ? <>
      <PickOne<NonNullable<typeof choice>> title="Your choice, if eligible" value={choice} select={select}
        choices={[[ 'yes', 'Yes' ], [ 'no', 'No' ], [ 'abstain', 'Abstain' ]] as const} />
      <Submit label="Submit vote" reason={!choice || choice === motion.ownBallot ? 'Choose a new vote first.' : undefined}
        onPress={() => choice && change({ label: 'Submit vote',
          send: key => api.setBallot(group.id, motion.id, { choice, expectedRevision: motion.ballotRevision }, key),
          finish: () => ({ route: destination, notice: 'Vote received.' }) })} />
    </> : motion.state === 'awaiting_finalization' && <Confirm label="Finalize decision"
      explain={`Count the votes and apply the outcome for “${title}”.`}
      onConfirm={() => change({ label: 'Finalize decision', send: key => api.finalizeMotion(group.id, motion.id, key),
        finish: result => ({ route: destination, notice: `Decision · ${result.state.replace(/_/g, ' ')}` }) })} />}
  </View>;
}

export function Votes({ group, issued }: Props) {
  const { api, change, theme } = useCommunity();
  const destination = room(group, 'votes');
  return <>
    <Heading title="Group decisions" detail={group.name} />
    <Code group={group} issued={issued} />
    <Policy group={group}>{policy => !policy ? <Note>No matching policy is available. Only matched groups use voting.</Note> : <>
      <Type theme={theme} role="strong">{policy.intent === 'accountability' ? 'Accountability' : 'Encouragement'} · Capacity {policy.capacity}</Type>
      <Read name="decisions" load={() => api.listMotions(group.id)}>{motions => motions.length
        ? motions.map(motion => <Ballot key={motion.id} group={group} motion={motion} />) : <Note>No decisions yet.</Note>}</Read>
      <Confirm label="Propose a friend invitation" explain="Ask the group to vote on reserving one place. Only eligible voters can participate."
        onConfirm={() => change({ label: 'Propose invitation',
          send: key => api.createMotion(group.id, { kind: 'friend', expectedRevision: policy.revision }, key),
          finish: () => ({ route: destination, notice: 'Proposal submitted.' }) })} />
      {policy.capacity < 20 && <Confirm label="Propose one more place" explain="Ask the group to vote on adding one place for matching."
        onConfirm={() => change({ label: 'Propose growth',
          send: key => api.createMotion(group.id, { kind: 'growth', places: 1, expectedRevision: policy.revision }, key),
          finish: () => ({ route: destination, notice: 'Proposal submitted.' }) })} />}
      <Read name="friend reservations" load={() => api.listFriendReservations(group.id)}>{items => items.map(item =>
        <View key={item.id} style={s.stack}>
          <Note>Friend reservation · {item.state} · Expires {new Date(item.expiresAt).toLocaleString()}</Note>
          {item.state === 'available' && (item.invitationId
            ? <Read name="friend invitation" load={() => api.readFriendInvitation(group.id, item.id)}>{invite =>
                invite.id === item.invitationId && invite.state === 'pending' ?
                  <Confirm label="Revoke friend invitation" explain="This also cancels the reservation." onConfirm={() => change({
                    label: 'Revoke friend invitation', send: key => api.revokeInvitation(group.id, invite.id, invite.revision, key),
                    finish: value => ({ route: destination, notice: `Invitation status · ${value.state}` }),
                  })} /> : <Note>No matching pending invitation.</Note>}</Read>
            : <Submit label="Create friend invitation" onPress={() => change({
                label: 'Create friend invitation', send: key => api.issueFriendInvitation(group.id, item.id, key),
                finish: value => ({ route: { ...destination, issued: value } }),
              })} />)}
        </View>)}</Read>
    </>}</Policy>
  </>;
}
