import { View } from 'react-native';
import { Txt } from '../../features/shared/ui';
import { t } from '../../features/shared/tokens';
import type { CommunitySummary } from '../../api/community';
import type { SharingGroup } from './index';

type Member = CommunitySummary['members'][number];
type Day = Member['days'][number];
const metrics: readonly { units: [string, string]; value: (day: Day) => number | undefined }[] = [
  { units: ['day of participation', 'days of participation'], value: day => recorded(day.participation) },
  { units: ['workout day', 'workout days'], value: day => recorded(day.workout) },
  { units: ['exercise snack day', 'exercise snack days'], value: day => recorded(day.exerciseSnack) },
  { units: ['plan day met', 'plan days met'], value: day => day.planAdherence === 'met' ? 1 : day.planAdherence === 'not_met' ? 0 : undefined },
  { units: ['workout minute', 'workout minutes'], value: day => day.workoutMinutes },
  { units: ['exercise', 'exercises'], value: day => day.exerciseCount },
];

function recorded(value: Day['workout']) {
  return value === 'recorded' ? 1 : value === 'not_recorded' ? 0 : undefined;
}

function totals(members: Member[]) {
  return metrics.flatMap(({ units, value }) => {
    let total = 0, contributors = 0;
    for (const member of members) {
      if (member.activityStatus) continue;
      let counted = false;
      for (const day of member.days) {
        const amount = value(day);
        if (amount === undefined) continue;
        total += amount;
        counted = true;
      }
      if (counted) contributors++;
    }
    if (!contributors) return [];
    const amount = Number(total.toFixed(1));
    const label = total > 0 && amount === 0 ? `Less than 1 ${units[0]}` : `${amount} ${units[amount === 1 ? 0 : 1]}`;
    const count = `${contributors} of ${members.length} ${members.length === 1 ? 'member' : 'members'}`;
    return [`${label} · ${count}`];
  });
}

export function GroupActivitySummary({ summary }: { summary: SharingGroup['summary'] }) {
  if (summary.status === 'idle') return null;
  if (summary.status === 'loading') return <Txt role="body" tone="secondary">Loading group activity…</Txt>;
  if (!summary.data || summary.data.summaryStatus === 'unavailable')
    return <Txt role="body" tone="secondary">Group activity is unavailable.</Txt>;
  const { members } = summary.data;
  const lines = totals(members);
  return <View style={{ gap: t.space.s16 }}>
    <View style={{ gap: t.space.s4 }}>
      <Txt role="sectionTitle" accessibilityRole="header">Group activity</Txt>
      {lines.length ? lines.map(line => <Txt key={line} role="body">{line}</Txt>)
        : <Txt role="body" tone="secondary">No totals to show yet.</Txt>}
    </View>
    {members.map(member => <View key={member.memberId} accessible style={{ gap: t.space.s4 }}>
      <Txt role="body">{member.alias}</Txt>
      {member.activityStatus === 'not_set_up' ? <Txt role="meta" tone="secondary">Activity not set up</Txt>
        : member.activityStatus === 'behind' ? <>
          <Txt role="meta" tone="secondary">Not up to date yet</Txt>
          <Txt role="meta" tone="secondary">Through {member.projectionThroughDate}</Txt>
        </> : <Txt role="meta" tone="secondary">{member.days.length
          ? `${member.days.length} ${member.days.length === 1 ? 'day' : 'days'} shared` : 'No days shared'}</Txt>}
    </View>)}
  </View>;
}
