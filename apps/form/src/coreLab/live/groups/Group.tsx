import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import type { CommunityMember, CommunityPost, CommunityPostInput, CommunityResources } from '../../../api/community';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import { Action, Type } from '../../kit';
import { Invitations, Policy, Votes } from './Invitations';
import { Privacy, Together } from './Privacy';
import { ReportButton } from './Safety';
import { home, room, useCommunity, type Room, type GroupRoute } from './session';
import { Confirm, Field, Heading, Hero, Note, Panel, PickOne, Read, Row, s, Submit } from './ui';

const tabs = [['activity', 'Activity'], ['together', 'Together'], ['members', 'Members']] as const;

export function Group({ group, route }: { group: Room; route: GroupRoute }) {
  const { theme, go } = useCommunity();
  const { width, fontScale } = useWindowDimensions();
  const large = width < 360 || fontScale > 1.2;
  switch (route.page) {
    case 'manage': return <Manage group={group} />;
    case 'invitations': return <Invitations group={group} issued={route.issued} />;
    case 'votes': return <Votes group={group} issued={route.issued} />;
    case 'profile': case 'sharing': return <Privacy group={group} profile={route.page === 'profile'} />;
    case 'compose': return <Compose group={group} />;
  }
  return <>
    <Heading title={group.name} detail={`Here as ${group.me.alias} · ${group.role}`} />
    <View style={s.wrap}>
      <Action theme={theme} label="Manage" kind="outline" onPress={() => go(room(group, 'manage'))} />
      <Action theme={theme} label="Sharing" kind="quiet" onPress={() => go(room(group, 'sharing'))} />
    </View>
    <View accessibilityRole="tablist" accessibilityLabel="Group sections" style={{ flexDirection: large ? 'column' : 'row' }}>
      {tabs.map(([page, label]) => {
        const selected = page === route.page;
        return <PressFeedback key={page} accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected }}
          onPress={() => go(room(group, page))}
          style={[!large && s.fill, { minHeight: v3.size.pt48, alignItems: 'center', justifyContent: 'center', paddingVertical: v3.space.s8,
            borderBottomWidth: v3.stroke.heavy, borderBottomColor: selected ? theme.action : theme.line }]}>
          <Type theme={theme} role="strong" color={selected ? theme.action : theme.muted} style={{ fontSize: v3.typeSize.pt16 }}>{label}</Type>
        </PressFeedback>;
      })}
    </View>
    {route.page === 'members' ? <Members group={group} /> : route.page === 'together'
      ? <Together group={group} /> : <Activity group={group} cursor={route.cursor} />}
  </>;
}

const templates = { checking_in: 'Checking in', at_my_pace: 'Taking it at my pace' };
function Activity({ group, cursor }: { group: Room; cursor?: string }) {
  const { theme, go, api, change } = useCommunity();
  return <>
    <Submit label="Check in or share a win" onPress={() => go(room(group, 'compose'))} />
    <Read key={cursor ?? 'latest'} name="posts" load={() => api.readPosts(group.id, { cursor, limit: 20 })}>{page => {
      const visible = page.posts.filter(post => post.memberId === group.memberId ||
        (post.state === 'published' && post.memberId && group.members.some(member => member.memberId === post.memberId)));
      return <>
        {!visible.length && <><Hero /><Type theme={theme}>{cursor ? 'No visible posts on this page.' : 'No posts to show yet.'}</Type></>}
        {visible.map(post => {
          const own = post.memberId === group.memberId;
          const hidden = post.state === 'hidden' || post.state === 'rejected';
          return <View key={post.id} style={[s.section, { borderColor: theme.line }]}>
            <Type theme={theme} role="strong">{own ? `${group.me.alias} (you)` : post.alias ?? 'Group member'}</Type>
            <Note>{new Date(post.createdAt).toLocaleString()} · {post.state === 'pending' ? 'Pending review' : post.state}</Note>
            {!hidden && <Type theme={theme}>{post.kind === 'win' ? post.text ?? 'Shared a win' :
              post.template ? templates[post.template] : 'Check-in'}</Type>}
            {own ? !hidden && <Confirm label="Hide post" explain="Remove this post from group activity. You can’t undo this."
              onConfirm={() => change({
                label: 'Hide post', send: key => api.hidePost(group.id, post.id, post.revision, key),
                finish: () => ({ route: room(group), notice: 'Post hidden.' }),
              })} /> : <ReportButton group={group} target={{ kind: 'post', resourceId: post.id }} />}
          </View>;
        })}
        {page.nextCursor && <Submit label="Older posts" quiet onPress={() => go({ ...room(group), cursor: page.nextCursor! })} />}
      </>;
    }}</Read>
    <Action theme={theme} label={cursor ? 'Latest posts' : 'Refresh activity'} kind="quiet" onPress={() => go(room(group))} />
  </>;
}

function Compose({ group }: { group: Room }) {
  const { theme, api, change } = useCommunity();
  const [choice, select] = useState<keyof typeof templates | 'win' | null>(null);
  const [text, set] = useState('');
  const body = choice === 'win' ? text.trim() : choice ? templates[choice] : '';
  return <>
    <Heading title="Share with your group" detail="Posts go to review first. Keep personal and health information out." />
    <PickOne<NonNullable<typeof choice>> title="Choose your post" choices={[[ 'checking_in', templates.checking_in ], [ 'at_my_pace', templates.at_my_pace ],
      [ 'win', 'Share a win' ]] as const} value={choice} select={select} />
    {choice === 'win' && <Field label="Your win" value={text} set={set} max={500} />}
    <Panel>
      <Type theme={theme} role="strong">Audience · members of {group.name}</Type>
      <Type theme={theme}>{group.me.alias}</Type>
      <Type theme={theme}>{body || 'Choose a message to preview.'}</Type>
      <Note>No workout data will be attached.</Note>
    </Panel>
    <Submit label="Submit for review" reason={!body ? 'Choose a check-in or enter a win.' : undefined} onPress={() => {
      if (!choice) return;
      const input: CommunityPostInput = choice === 'win'
        ? { kind: 'win', text: body, policyVersion: 'community-v1', audiencePreviewAccepted: true }
        : { kind: 'check_in', template: choice, policyVersion: 'community-v1', audiencePreviewAccepted: true };
      change({
        label: 'Submit post', send: key => api.createPost(group.id, input, key),
        finish: (post: CommunityPost) => ({ route: room(group), notice: post.state === 'pending' ? 'Post submitted for review.' : `Post status · ${post.state}` }),
      });
    }} />
  </>;
}

function MemberActions({ group, member }: { group: Room; member: CommunityMember }) {
  const { api, groups, change } = useCommunity();
  const target = member.memberId;
  const destination = room(group, 'members');
  const role = member.role === 'member' ? 'admin' : 'member';
  return <View style={s.stack}>
    <ReportButton group={group} target={{ kind: 'member', resourceId: target }} />
    <Confirm label={`Block ${member.alias}`}
      explain="You’ll stop seeing one another across groups. This also cancels both people’s pending invitations here and removes mutual reactions."
      onConfirm={() => change({
        label: 'Block member', send: key => api.blockMember(group.id, target, key),
        finish: block => ({ route: destination, notice: block.active ? `Blocked. Your block reference is ${block.id}.` : 'Block is inactive.' }),
      })} />
    {member.role !== 'owner' && <Policy group={group}>{policy => policy ? member.role === 'member' &&
      <Confirm label="Propose removal" explain={`Ask the group to vote on removing ${member.alias}. This proposal names the member.`}
        onConfirm={() => change({ label: 'Propose removal',
          send: key => groups.createRemovalMotion(group.id, target, { expectedRevision: policy.revision, confirmed: true }, key),
          retry: key => groups.retry(key), finish: () => ({ route: room(group, 'votes'), notice: 'Proposal submitted.' }) })} />
      : <>
        {group.role === 'owner' && <Confirm label={`Make ${member.alias} a${role === 'admin' ? 'n' : ''} ${role}`}
          explain={`Change this person’s role to ${role}. This resets their sharing and revokes their outstanding invitations.`}
          onConfirm={() => change({ label: 'Change role',
            send: key => groups.updateRole(group.id, target, { role, expectedRevision: member.revision }, key),
            retry: key => groups.retry(key), finish: () => ({ route: destination, notice: 'Role updated.' }) })} />}
        {(group.role === 'owner' || group.role === 'admin' && member.role === 'member') &&
          <Confirm label={`Remove ${member.alias}`} explain={`End this person’s access to ${group.name}. They won’t be able to rejoin with a new code.`}
            onConfirm={() => change({ label: 'Remove member',
              send: key => groups.removeMember(group.id, target, { expectedRevision: member.revision, confirmed: true }, key),
              retry: key => groups.retry(key), finish: () => ({ route: destination, notice: 'Member removed.' }) })} />}
      </>}</Policy>}
  </View>;
}

function Members({ group }: { group: Room }) {
  const { theme, api } = useCommunity();
  const [selected, select] = useState<string>();
  const list = (roster: Awaited<ReturnType<CommunityResources['rosterProfiles']>>) => <>
      {!roster.length && <Type theme={theme}>No visible profiles.</Type>}
      {roster.map(person => {
        const member = group.members.find(row => row.memberId === person.memberId);
        if (!member || person.alias !== member.alias) return null;
        const own = member.memberId === group.memberId;
        const { avatar, region, sexDescription } = person.profile;
        return <View key={member.memberId} style={[s.section, { borderColor: theme.line }]}>
          <Type theme={theme} role="strong">{person.alias}{own ? ' (you)' : ''}</Type>
          <Note>{[member.role, avatar, region, sexDescription].filter(Boolean).join(' · ')}</Note>
          {!own && <>
            <Action theme={theme} kind="quiet" label={selected === member.memberId ? 'Hide options' : `Options for ${person.alias}`}
              onPress={() => select(selected === member.memberId ? undefined : member.memberId)} />
            {selected === member.memberId && <MemberActions group={group} member={member} />}
          </>}
        </View>;
      })}
  </>;
  return <>
    <Note>Only members visible to you appear here.</Note>
    <Read name="member profiles" load={() => api.rosterProfiles(group.id)}
      fallback={list(group.members.map(({ alias, memberId }) => ({ alias, memberId, profile: {} })))}>
      {list}
    </Read>
  </>;
}

function Manage({ group }: { group: Room }) {
  const { theme, groups, api, go, change } = useCommunity();
  const [alias, set] = useState(group.me.alias);
  const [name, rename] = useState(group.name);
  const owner = group.role === 'owner';
  return <>
    <Heading title={group.name} detail={`Manage your membership · ${group.role}`} />
    <View>
      <Row label="Activity sharing" icon="lock" detail="Choose or withdraw activity fields." onPress={() => go(room(group, 'sharing'))} />
      <Row label="Group profile" detail="Preview and change your optional details." onPress={() => go(room(group, 'profile'))} />
      {group.role !== 'member' && <Row label="Invitations" icon="mail" onPress={() => go(room(group, 'invitations'))} />}
      <Row label="Group decisions" detail="For matched groups only" onPress={() => go(room(group, 'votes'))} />
    </View>
    <Field label="Group alias" value={alias} set={set} />
    <Note>Everyone in {group.name} can see this alias, including on your posts.</Note>
    <Submit label="Save alias" reason={!alias.trim() || alias.trim() === group.me.alias ? 'Enter a new alias.' : undefined}
      onPress={() => change({ label: 'Save alias',
        send: key => groups.updateAlias(group.id, { alias: alias.trim(), expectedRevision: group.me.revision }, key),
        retry: key => groups.retry(key), finish: () => ({ route: room(group, 'manage'), notice: 'Alias updated.' }) })} />
    {owner && <>
      <Field label="Group name" value={name} max={80} set={rename} />
      <Note>Members and people previewing an invitation will see the new name.</Note>
      <Submit label="Rename group" reason={!name.trim() || name.trim() === group.name ? 'Enter a new group name.' : undefined}
        onPress={() => change({ label: 'Rename group',
          send: key => api.renameGroup(group.id, { name: name.trim(), expectedRevision: group.revision }, key),
          finish: () => ({ route: room(group, 'manage'), notice: 'Group renamed.' }) })} />
    </>}
    <View style={[s.section, { borderColor: theme.line }]}>
      <Confirm label={owner ? 'Close group' : 'Leave group'} explain={owner
        ? `As owner, closing ${group.name} ends access for everyone. You can’t undo this.`
        : `Leave ${group.name}? You’ll lose access and stop sharing with this group.`}
        onConfirm={() => change({
          label: owner ? 'Close group' : 'Leave group',
          send: async key => {
            if (owner) await groups.closeGroup(group.id, { expectedRevision: group.revision, confirmed: true }, key);
            else await groups.leave(group.id, { confirmed: true }, key);
          },
          retry: key => groups.retry(key), finish: () => ({ route: home, notice: owner ? 'Group closed.' : 'You left the group.' }),
        })} />
    </View>
  </>;
}
