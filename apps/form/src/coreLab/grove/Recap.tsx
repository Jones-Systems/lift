import { tokens as v3 } from '../../features/shared/editions.tokens';
import { StyleSheet, Text, View } from 'react-native';
import { Icon } from '../../features/shared/icons';
import type { RecapProps } from '../contract';
import { Action, Type } from '../kit';
import { FollowUps, Lifted } from '../RecapParts';
import { useStudioFontScale } from '../typeScale';
import { duration, Link, Page, quantity, styles, usePage } from './elements';
import { Scene } from './Scene';
import { theme } from './theme';
import { WorkoutTrail } from './WorkoutTrail';

function Stat({ value, label, large, spoken }: { value: number | string; label: string; large: boolean; spoken?: string }) {
  return (
    <View accessible accessibilityLabel={spoken ?? `${value} ${label}`} style={[s.stat, large && s.statRow]}>
      <Text style={s.number} maxFontSizeMultiplier={1.5}>{value}</Text>
      <Type theme={theme} color={theme.muted} style={styles.center}>{label}</Type>
    </View>
  );
}

export function Recap({ session, reduced, profile, insight, week, onDone, onWorkout, onWeek, onResume, onShare }: RecapProps) {
  const { height, width, onLayout, gutter, compact } = usePage();
  const large = useStudioFontScale() > 1.3;
  const { entries, plan } = session;
  const sets = entries.length;
  const partial = sets < plan.total;
  const reps = entries.reduce((sum, entry) => sum + entry.reps, 0);
  const minutes = quantity(Math.floor(session.seconds / 60), 'minute');
  const seconds = quantity(Math.floor(session.seconds % 60), 'second');
  const date = new Date(session.savedAt ?? session.startedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const inset = { paddingHorizontal: gutter };
  const landscape = Math.round(Math.min(width * 0.7, height * (compact || large ? 0.23 : 0.32)));
  const header = (
    <View style={[styles.header, inset]}>
      <View style={s.status}>
        <Icon name="lock" size={18} color={theme.muted} />
        <Type theme={theme} color={theme.muted} style={s.shrink}>Private recap</Type>
      </View>
      <View style={s.status}>
        <Icon name="circle-check" size={19} color={theme.action} />
        <Type theme={theme} color={theme.action} style={s.saved}>Workout saved</Type>
      </View>
    </View>
  );
  return (
    <Page onLayout={onLayout} header={header}>
      <View style={s.poster}>
        <View style={inset}>
          <Text accessibilityRole="header" maxFontSizeMultiplier={1.5} style={[s.title, width < 370 && s.small]}>
            {plan.name}
          </Text>
          <Type theme={theme} style={s.subtitle}>{partial ? 'Partial workout' : 'Workout complete'} · {date}</Type>
        </View>
        <View>
          <Scene key={`${session.id}-${sets}`} kind="recap" height={landscape} reduced={reduced} count={sets} total={plan.total} />
          <Type theme={theme} role="caption" color={theme.muted} style={[styles.center, inset, s.legend]}>
            Your tree grows with each set you log.
          </Type>
        </View>
        <View style={inset}>
          <View style={[s.stats, large && s.stacked]}>
            <Stat value={sets} label={`of ${quantity(plan.total, 'set')}`} large={large} />
            <Stat value={reps} label={reps === 1 ? 'rep' : 'reps'} large={large} />
            <Stat value={duration(session.seconds)} label="active time" large={large} spoken={`${minutes}, ${seconds} of active time`} />
          </View>
          <View style={s.lifted}><Lifted theme={theme} session={session} unit={profile.unit} center /></View>
          {sets > 0 && <WorkoutTrail plan={plan} session={session} unit={profile.unit} label="View logged sets" />}
          <View style={[s.comparison, styles.rule]}>
            <Type theme={theme} style={styles.center}>{insight || `${quantity(week, 'workout')} saved this week`}</Type>
          </View>
        </View>
      </View>
      <View style={[inset, s.actions]}>
        <Action theme={theme} label="Done" onPress={onDone} />
        {sets > 0 && <FollowUps theme={theme} stacked={large} plain={width < 365} onWorkout={onWorkout} onWeek={onWeek} />}
        {partial && !onResume && <Type theme={theme} style={styles.center}>Your workout is saved. Check your current preferences before resuming.</Type>}
        {partial && onResume && <Link label="Resume workout" onPress={onResume} />}
        <View style={!large && styles.actions}>
          {!sets && <Link label="This week" onPress={onWeek} />}
          {sets > 0 && <Link icon="users-round" label="Share a win" onPress={onShare} />}
        </View>
        {sets > 0 && (
          <Type theme={theme} role="caption" color={theme.muted} style={styles.center}>
            Your workout details stay private.
          </Type>
        )}
      </View>
    </Page>
  );
}

const s = StyleSheet.create({
  status: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s6, maxWidth: '100%' },
  shrink: { flexShrink: 1 },
  saved: { flexShrink: 1, fontFamily: theme.bold },
  poster: { flexGrow: 1, justifyContent: 'space-evenly', paddingTop: v3.space.s8, paddingBottom: v3.space.s16, gap: v3.space.s8 },
  title: { fontFamily: theme.display, fontSize: v3.typeSize.pt37, lineHeight: v3.leading.pt42, letterSpacing: v3.tracking.tight130, color: theme.ink, textAlign: 'center' },
  small: { fontSize: v3.typeSize.pt31, lineHeight: v3.leading.pt36 },
  subtitle: { marginTop: v3.space.s4, textAlign: 'center' },
  legend: { paddingTop: v3.space.s8 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: v3.space.s8 },
  stat: { flexGrow: 1, minWidth: v3.size.pt82, alignItems: 'center' },
  stacked: { flexDirection: 'column', alignItems: 'stretch', flexWrap: 'nowrap' },
  statRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', flexWrap: 'wrap', columnGap: v3.space.s12 },
  number: { fontFamily: theme.display, color: theme.ink, fontSize: v3.typeSize.pt34, lineHeight: v3.leading.pt40, letterSpacing: v3.tracking.tight100, fontVariant: ['tabular-nums'] },
  comparison: { gap: v3.space.s6, paddingTop: v3.space.s14 },
  lifted: { marginTop: v3.space.s12 },
  actions: { gap: v3.space.s8 },
});
