import { useState } from 'react';
import { View } from 'react-native';
import type { CommunityMatching, CommunityPreferences } from '../../../api/community';
import { Action, Type } from '../../kit';
import { home, room, useCommunity } from './session';
import { Choice, Confirm, Field, Heading, Hero, Note, Panel, PickOne, Read, Row, s, Submit } from './ui';

const intents = [['supportive_community', 'Encouragement'], ['accountability', 'Accountability']] as const;
const goals = [['strength', 'Strength'], ['mobility', 'Mobility'], ['consistency', 'Consistency']] as const;
export const regions = [
  ['US-NE', 'US Northeast'], ['US-SE', 'US Southeast'], ['US-MW', 'US Midwest'], ['US-SW', 'US Southwest'],
  ['US-W', 'US West'], ['CA', 'Canada'], ['EU', 'European Union'], ['OTHER', 'Other region'],
] as const;
const disclosure = 'I understand that group members can see my alias and membership.';

export function Directory() {
  const { api, theme, go, matching } = useCommunity();
  return <>
    <Heading title="Your groups" detail="Community is optional and for adults 18 and over." />
    <Hero />
    <Read name="groups" load={api.listGroups}>{groups => <>
      {groups.length === 0 ? <Panel>
        <Type theme={theme} role="title">No groups yet</Type>
        <Type theme={theme}>Start one with people you know or find a group with similar goals.</Type>
      </Panel> : <View>{groups.map(group =>
        <Row key={group.id} label={group.name} detail={`Joined · ${group.role}`} icon="users-round" onPress={() => go(room(group))} />
      )}</View>}
      <Read name="matching" load={async () => {
        await matching.load();
        return matching.getSnapshot().read.data!;
      }}>{match => {
        const assigned = groups.find(group => group.id === match.assignedGroupId);
        if (match.state === 'assigned' && assigned) return <Panel>
          <Type theme={theme} role="strong">Matched with {assigned.name}</Type>
          {!!match.relaxation.length && <Note>{match.relaxation.map(value =>
            value === 'broader_region' ? 'Broader region' : 'Mixed goals').join(' · ')}</Note>}
          <Row label="Open matched group" onPress={() => go(room(assigned))} />
        </Panel>;
        return <Row label={match.state === 'queued' ? 'Manage matching' : 'Find a group'}
          detail={match.state === 'queued' ? 'Waiting for a match. Edit your choices or cancel.' : match.state === 'assigned'
            ? 'No current membership confirmed for your last match.' : 'Choose what matters to you.'}
          onPress={() => go({ page: 'matching' })} />;
      }}</Read>
      <View>
        <Row label="Use an invitation" icon="mail" detail="Preview the group before joining." onPress={() => go({ page: 'join' })} />
        <Row label="Create a group" icon="plus" detail="Start an invite-only group." onPress={() => go({ page: 'create' })} />
      </View>
      <Note>Joining shows your alias and membership. Choose what else to share in each group.</Note>
    </>}</Read>
    <Row label="Safety and membership history" icon="shield-check" onPress={() => go({ page: 'safety' })} />
    <Action theme={theme} label="Refresh groups" kind="quiet" onPress={() => go(home)} />
  </>;
}

export function Admission({ joining }: { joining: boolean }) {
  const { groups, join, theme, change, go } = useCommunity();
  const [token, setToken] = useState('');
  const [preview, setPreview] = useState(false);
  const [name, setName] = useState('');
  const [alias, setAlias] = useState('');
  const [accepted, accept] = useState(false);
  const identity = <>
    <Field label="Group alias" value={alias} set={value => { setAlias(value); accept(false); }} />
    <Note>Choose a name you’re comfortable sharing. Activity sharing starts off.</Note>
    <Choice label={disclosure} selected={accepted} toggle={() => accept(!accepted)} />
  </>;
  const blocked = !alias.trim() ? 'Enter a group alias.' : !accepted ? 'Review and accept the membership disclosure.' : undefined;
  if (!joining) return <>
    <Heading title="Create a group" detail="You’ll be the owner. People with an invitation can preview the group name." />
    <Field label="Group name" value={name} max={80} set={value => { setName(value); accept(false); }} />
    {identity}
    <Submit label="Create group" reason={!name.trim() ? 'Enter a group name.' : blocked} onPress={() => change({
      label: 'Create group',
      send: key => groups.createGroup({ name: name.trim(), alias: alias.trim(), membershipDisclosureAccepted: true }, key),
      retry: key => groups.retry(key),
      finish: group => ({ route: room(group), notice: 'Group created.' }),
    })} />
  </>;
  if (!preview) return <>
    <Heading title="Use an invitation" detail="Enter the private code. You can review the group before joining." />
    <Field label="Invitation code" value={token} set={setToken} secret max={128} />
    <Submit label="Preview invitation" reason={!/^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/.test(token.trim())
      ? 'Enter the full 43-character code.' : undefined} onPress={() => setPreview(true)} />
  </>;
  return <>
    <Read name="invitation" load={async () => {
      await join.previewInvitation({ token: token.trim() });
      return join.getSnapshot().preview.data!;
    }}>{invite => <>
      <Heading title={invite.name} detail={invite.membershipDisclosure} />
      <Note>Expires {new Date(invite.expiresAt).toLocaleString()}. Joining a matched group ends any pending search.</Note>
      {identity}
      <Submit label="Join group" reason={blocked} onPress={() => change({
        label: 'Join group',
        send: key => join.joinInvitation({ token: token.trim(), alias: alias.trim(), membershipDisclosureAccepted: true }, key),
        retry: key => join.retry(key),
        finish: result => ({ route: room({ id: result.groupId, memberId: result.memberId }), notice: 'Invitation accepted.' }),
      })} />
    </>}</Read>
    <Action theme={theme} kind="quiet" label="Use another code" onPress={() => go({ page: 'join' })} />
  </>;
}

export function Matching() {
  const { matching } = useCommunity();
  return <Read name="matching" load={async () => {
    await matching.load();
    return matching.getSnapshot().read.data!;
  }}>{match => <Preferences match={match} />}</Read>;
}

export function CancelMatching() {
  const { change, matching } = useCommunity();
  return <Confirm label="Cancel matching" explain="Stop looking for a group and clear your matching choices."
    onConfirm={() => change({ label: 'Cancel matching', send: key => matching.cancel(key), retry: () => matching.retry(),
      finish: () => ({ route: home, notice: 'Cancellation received.' }) })} />;
}

function Preferences({ match }: { match: CommunityMatching }) {
  const { theme, matching, change, go } = useCommunity();
  const queued = match.state === 'queued';
  const prior = queued ? match.preferences : null;
  const [draft, set] = useState<Omit<CommunityPreferences, 'membershipDisclosureAccepted' | 'policyVersion' | 'intent'> & {
    intent: CommunityPreferences['intent'] | null;
  }>({
    alias: prior?.alias ?? '', intent: prior?.intent ?? null, goals: prior?.goals ?? [], language: prior?.language ?? 'en',
    priorities: prior?.priorities ?? ['goals', 'location'], location: prior?.location ?? 'anywhere', region: prior?.region ?? null,
    relax: prior?.relax ?? { broaderRegion: false, mixedGoals: false },
    willingHost: prior?.willingHost ?? false, fillExistingGroups: prior?.fillExistingGroups ?? false,
  });
  const [accepted, accept] = useState(false);
  const edit = (patch: Partial<typeof draft>) => { set({ ...draft, ...patch }); accept(false); };
  if (match.assignedGroupId) return <>
    <Heading title="Match assigned" detail="Refresh your groups to check your current membership." />
    <Submit label="Refresh groups" onPress={() => go(home)} />
  </>;
  if (match.cooldownUntil && Date.parse(match.cooldownUntil) > Date.now() && !queued)
    return <Heading title="Matching is paused" detail={`Try again after ${new Date(match.cooldownUntil).toLocaleString()}.`} />;
  return <>
    <Heading title={queued ? 'Waiting for a match' : 'Find a group'}
      detail="A match adds you to a group automatically. Timing and placement aren’t guaranteed." />
    {queued && <CancelMatching />}
    <Field label="Group alias" value={draft.alias} set={alias => edit({ alias })} />
    <PickOne title="What would help you most?" choices={intents} value={draft.intent} select={intent => edit({ intent })} />
    <PickOne title="Group language" choices={[[ 'en', 'English' ], [ 'es', 'Spanish' ], [ 'fr', 'French' ]] as const}
      value={draft.language} select={language => edit({ language })} />
    <View style={s.stack}>
      <Type theme={theme} role="strong">Goals · optional</Type>
      <View style={s.wrap}>{goals.map(([goal, label]) => {
        const selected = draft.goals.includes(goal);
        return <Choice key={goal} label={label} selected={selected} toggle={() => edit({
          goals: selected ? draft.goals.filter(value => value !== goal) : [...draft.goals, goal],
        })} />;
      })}</View>
    </View>
    <PickOne title="Region for matching" choices={[[ 'none', 'Skip region' ], ...regions] as const} value={draft.region ?? 'none'}
      select={region => edit(region === 'none' ? { region: null, location: 'anywhere', relax: { ...draft.relax, broaderRegion: false } } : { region })} />
    {draft.region && <>
      <PickOne title="Location" choices={[[ 'anywhere', 'Anywhere' ], [ 'local_preferred', 'My region' ],
        [ 'nonlocal_preferred', 'Outside my region' ], [ 'diverse_preferred', 'A mix of regions' ]] as const}
        value={draft.location} select={location => edit({ location })} />
      <PickOne title="Prioritize" choices={[[ 'goals', 'Goals first' ], [ 'location', 'Location first' ]] as const}
        value={draft.priorities[0]} select={first => edit({ priorities: first === 'goals' ? ['goals', 'location'] : ['location', 'goals'] })} />
      <Choice label="Allow a broader region" selected={draft.relax.broaderRegion}
        toggle={() => edit({ relax: { ...draft.relax, broaderRegion: !draft.relax.broaderRegion } })} />
    </>}
    <Choice label="Allow mixed goals" selected={draft.relax.mixedGoals}
      toggle={() => edit({ relax: { ...draft.relax, mixedGoals: !draft.relax.mixedGoals } })} />
    <Choice label="Include existing groups" selected={draft.fillExistingGroups}
      toggle={() => edit({ fillExistingGroups: !draft.fillExistingGroups })} />
    <Choice label="I’m willing to host" detail="Hosts become owners. An owner must close the group to leave."
      selected={draft.willingHost} toggle={() => edit({ willingHost: !draft.willingHost })} />
    <Choice label={disclosure} selected={accepted} toggle={() => accept(!accepted)} />
    <Submit label={queued ? 'Update matching' : 'Start matching'}
      reason={!draft.alias.trim() ? 'Enter a group alias.' : !draft.intent ? 'Choose what would help you most.'
        : !accepted ? 'Review and accept the membership disclosure.' : undefined} onPress={() => {
        if (!draft.intent) return;
        const preferences: CommunityPreferences = { ...draft, intent: draft.intent, alias: draft.alias.trim(),
          membershipDisclosureAccepted: true, policyVersion: 'community-v1' };
        change({ label: queued ? 'Update matching' : 'Start matching',
          send: key => queued ? matching.update(preferences, key) : matching.enroll(preferences, key),
          retry: () => matching.retry(), finish: () => ({ route: home, notice: 'Matching request received.' }) });
      }} />
  </>;
}
