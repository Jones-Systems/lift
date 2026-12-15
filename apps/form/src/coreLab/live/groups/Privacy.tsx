import { useState } from 'react';
import { View } from 'react-native';
import { communityShareFields, type CommunityProfile, type CommunityShareFlags, type CommunitySharing } from '../../../api/community';
import { privateProfileInput } from '../../../community/sharing';
import { Action, Type } from '../../kit';
import { regions } from './Admission';
import { assertMembership, room, useCommunity, type Room } from './session';
import { Choice, Confirm, Field, Heading, Note, Panel, PickOne, Read, s, Submit } from './ui';

type FieldName = keyof CommunityShareFlags;
const names: Record<FieldName, string> = {
  participation: 'Participation', workout: 'Workout status', exerciseSnack: 'Exercise snack status',
  planAdherence: 'Plan adherence', workoutMinutes: 'Workout minutes', exerciseCount: 'Exercise count', streakDays: 'Streak days',
};
const hints: Partial<Record<FieldName, string>> = {
  participation: 'Whether a workout, exercise snack or met plan was recorded.',
  workout: 'Turn on to choose minutes or exercise count.',
  planAdherence: 'Whether you met your plan. Turn on to choose streak days.',
};
function toggle(flags: CommunityShareFlags, field: FieldName): CommunityShareFlags {
  const next = { ...flags, [field]: !flags[field] };
  if (!next.workout) { next.workoutMinutes = false; next.exerciseCount = false; }
  if (!next.planAdherence) next.streakDays = false;
  return next;
}

export function Privacy({ group, profile }: { group: Room; profile: boolean }) {
  const { sharing, session, api, change } = useCommunity();
  const id = group.id;
  return <>
    <Heading title={profile ? 'Group profile' : 'Activity sharing'} detail={`Everyone in ${group.name} can see your alias, ${group.me.alias}, and membership. You can’t select individual recipients.`} />
    <Read name="membership" load={async () => {
      await sharing.refreshMembership(id);
      assertMembership(group, session);
      return true;
    }}>{() => profile ? <Read name="profile settings" load={async () => {
      await sharing.loadProfile(id);
      assertMembership(group, session);
      return sharing.getSnapshot().groups[id].profile.data!;
    }}>{saved => <Profile group={group} saved={saved} />}</Read> : <>
      <Read name="activity settings" load={async () => {
        await sharing.loadSharing(id);
        assertMembership(group, session);
        return sharing.getSnapshot().groups[id].sharing.data!;
      }}>{saved => <Activity group={group} saved={saved} />}</Read>
      <Confirm label="Stop all activity sharing" explain={`Withdraw all activity fields from ${group.name}. Your membership, posts and group profile stay separate.`}
        onConfirm={() => change({
          label: 'Stop activity sharing', send: key => api.withdraw(id, key),
          finish: () => {
            sharing.invalidateGroup(id);
            return { route: room(group, 'sharing'), notice: 'Activity sharing withdrawn.' };
          },
        })} />
    </>}</Read>
  </>;
}

function Activity({ group, saved }: { group: Room; saved: CommunitySharing }) {
  const { theme, sharing, session, change } = useCommunity();
  const [flags, set] = useState(saved.flags);
  const preview = sharing.audiencePreview(group.id, flags);
  const changed = communityShareFields.some(field => flags[field] !== saved.flags[field]);
  return <>
    <Note>New fields appear only for full days after sharing starts. Turning a field off removes it from the group summary.</Note>
    <View style={s.stack}>
      {communityShareFields.map(field => {
        if ((!flags.workout && (field === 'workoutMinutes' || field === 'exerciseCount')) ||
          (!flags.planAdherence && field === 'streakDays')) return null;
        return <Choice key={field} label={names[field]} detail={hints[field]} selected={flags[field]}
          toggle={() => set(toggle(flags, field))} />;
      })}
    </View>
    <Panel>
      <Type theme={theme} role="strong">Visible to everyone in {group.name} after saving</Type>
      <Type theme={theme}>{preview?.fields.map(field => names[field]).join(' · ') || 'No activity fields'}</Type>
      <Note>Posts and profile sharing won’t change.</Note>
    </Panel>
    <Submit label="Save activity sharing" reason={!changed ? 'Choose a change to save.' : undefined} onPress={() => change({
      label: 'Save activity sharing',
      send: key => {
        assertMembership(group, session);
        return sharing.updateSharing(group.id, { flags, expectedRevision: saved.revision }, key);
      },
      retry: key => sharing.retry(key),
      finish: () => ({ route: room(group, 'sharing'), notice: 'Activity settings saved.' }),
    })} />
  </>;
}

function Profile({ group, saved }: { group: Room; saved: CommunityProfile }) {
  const { theme, sharing, session, change } = useCommunity();
  const [avatar, setAvatar] = useState(saved.avatar);
  const [region, setRegion] = useState(saved.region);
  const [description, setDescription] = useState(saved.sexDescription ?? '');
  const selected = [avatar, region, description.trim()].filter(Boolean);
  const save = (clear: boolean) => {
    const input = clear ? privateProfileInput(saved.revision) : {
      ...privateProfileInput(saved.revision), avatar, region, sexDescription: description.trim() || null,
      flags: { ...saved.flags, avatar: !!avatar, region: !!region, sex: !!description.trim() },
    };
    change({ label: 'Update group profile',
      send: key => { assertMembership(group, session); return sharing.updateProfile(group.id, input, key); },
      retry: key => sharing.retry(key),
      finish: () => ({ route: room(group, 'profile'), notice: 'Group profile settings saved.' }) });
  };
  return <>
    <PickOne title="Avatar" value={avatar ?? 'none'} choices={[[ 'none', 'No avatar' ], [ 'leaf', 'Leaf' ],
      [ 'sun', 'Sun' ], [ 'mountain', 'Mountain' ]] as const} select={value => setAvatar(value === 'none' ? null : value)} />
    <PickOne title="Region" value={region ?? 'none'} choices={[[ 'none', 'No region' ], ...regions] as const}
      select={value => setRegion(value === 'none' ? null : value)} />
    <Field label="Sex description · optional" value={description} set={setDescription} />
    <Panel>
      <Type theme={theme} role="strong">Group profile preview · {group.name}</Type>
      <Type theme={theme}>{[group.me.alias, ...selected].join(' · ')}</Type>
      <Note>Everyone in this group can see these details. Age stays private.</Note>
      {(saved.flags.adherence || saved.flags.ranking) && <Note>
        Additional permissions on file · {[saved.flags.adherence && 'Adherence', saved.flags.ranking && 'Ranking'].filter(Boolean).join(' · ')}.
        Saving keeps these permissions. Rankings are unavailable.
      </Note>}
    </Panel>
    <Submit label="Save group profile" onPress={() => save(false)} />
    <Confirm label="Stop profile sharing" explain="Clear all optional profile details and permissions in this group. Activity settings stay separate."
      onConfirm={() => save(true)} />
  </>;
}

function day(offset: number) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

export function Together({ group }: { group: Room }) {
  const { theme, session, sharing } = useCommunity();
  const [offset, setOffset] = useState(0);
  const date = day(offset);
  const id = group.id;
  return <>
    <Heading title="Shared activity" detail={`${date} · Only details members chose to share appear here.`} />
    <View style={s.wrap}>
      <Action theme={theme} kind="quiet" label="Previous day" onPress={() => setOffset(offset - 1)} />
      {offset < 0 && <Action theme={theme} kind="quiet" label="Next day" onPress={() => setOffset(offset + 1)} />}
    </View>
    <Read key={date} name="shared activity" load={async () => {
      await sharing.refreshMembership(id);
      assertMembership(group, session);
      await sharing.loadSummary(id, { from: date, to: date });
      assertMembership(group, session);
      const summary = sharing.getSnapshot().groups[id].summary.data;
      if (summary?.summaryStatus !== 'available') throw new Error();
      return summary.members.filter(person => group.members.some(member => member.memberId === person.memberId)).map(person =>
        sharing.selectedMemberProjection({ groupId: id, memberId: person.memberId, localDate: date }, [...communityShareFields])
      ).filter(person => Object.keys(person.activity).length);
    }}>{people => people.length ? people.map(person =>
      <View key={person.selection.memberId} style={[s.section, { borderColor: theme.line }]}>
        <Type theme={theme} role="strong">{person.alias}</Type>
        {communityShareFields.map(field => {
          const value = person.activity[field];
          return value === undefined ? null : <Type key={field} theme={theme}>
            {names[field]} · {String(value).replace(/_/g, ' ')}
          </Type>;
        })}
      </View>
    ) : <Type theme={theme}>No shared details for this day.</Type>}</Read>
  </>;
}
