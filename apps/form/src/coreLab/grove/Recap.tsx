import { StyleSheet, Text, View } from 'react-native';
import { Icon } from '../../features/shared/icons';
import type { RecapProps } from '../contract';
import { Action, Type } from '../kit';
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

export function Recap({ session, reduced, profile, insight, week, onDone, onProgress, onResume, onShare }: RecapProps) {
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
          {sets > 0 && <WorkoutTrail plan={plan} session={session} unit={profile.unit} label="View logged sets" />}
          <View style={[s.comparison, styles.rule]}>
            <Type theme={theme} style={styles.center}>{insight || `${quantity(week, 'workout')} saved this week`}</Type>
          </View>
        </View>
      </View>
      <View style={inset}>
        <Action theme={theme} label="Done" onPress={onDone} />
        {partial && !onResume && <Type theme={theme} style={styles.center}>Your workout is saved. Check your current preferences before resuming.</Type>}
            {partial && onResume && <Link label="Resume workout" onPress={onResume} />}
        <View style={!large && styles.actions}>
          <Link label="View progress" onPress={onProgress} />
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
  status: { flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '100%' },
  shrink: { flexShrink: 1 },
  saved: { flexShrink: 1, fontFamily: theme.bold },
  poster: { flexGrow: 1, justifyContent: 'space-evenly', paddingTop: 8, paddingBottom: 16, gap: 8 },
  title: { fontFamily: theme.display, fontSize: 37, lineHeight: 42, letterSpacing: -1.3, color: theme.ink, textAlign: 'center' },
  small: { fontSize: 31, lineHeight: 36 },
  subtitle: { marginTop: 4, textAlign: 'center' },
  legend: { paddingTop: 8 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 },
  stat: { flexGrow: 1, minWidth: 82, alignItems: 'center' },
  stacked: { flexDirection: 'column', alignItems: 'stretch', flexWrap: 'nowrap' },
  statRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', flexWrap: 'wrap', columnGap: 12 },
  number: { fontFamily: theme.display, color: theme.ink, fontSize: 34, lineHeight: 40, letterSpacing: -1, fontVariant: ['tabular-nums'] },
  comparison: { gap: 6, paddingTop: 14 },
});
