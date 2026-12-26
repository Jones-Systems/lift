import { tokens as v3 } from '../../features/shared/editions.tokens';
import { PlannedGrip } from '../athlete/PlannedGrip';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Icon } from '../../features/shared/icons';
import type { TodayProps } from '../contract';
import { Action, Type, unbroken } from '../kit';
import { useStudioFontScale } from '../typeScale';
import { duration, Link, Masthead, Page, quantity, styles, usePage } from './elements';
import { theme } from './theme';
import { TodayScene } from './TodayScene';
import { WorkoutTrail } from './WorkoutTrail';

function Groups({ groupTitle, groupUpdate, onGroups }: TodayProps) {
  const group = groupTitle.trim();
  const detail = [group !== 'Groups' && group, groupUpdate].filter(Boolean).join(' · ');
  return (
    <Pressable accessibilityRole="button" onPress={onGroups} accessibilityLabel={detail ? `Groups. ${detail}` : 'Groups'}
      style={({ pressed }) => [s.destination, pressed && styles.pressed]}>
      <Svg width={52} height={52} viewBox="0 0 56 56" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Path fill="#FEC367" d="M4 33C-1 6 32-7 47 10Q64 31 41 48Q14 64 4 33Z" />
        <Path fill="#8B472D" d="M9 19Q20 6 27 19L26 26L28 29L24 29L23 33L19 34L18 42L10 38Z" />
        <Path fill={theme.ink} d="M8 33Q1 26 8 21C1 8 16 6 14 14Q28 9 29 22L22 20L16 26L14 33Z" />
        <Path fill="#428771" d="M2 43Q7 29 19 35Q29 35 31 52L14 51Z" />
        <Path fill="#FFD7A3" d="M33 18Q47 13 47 28L46 35L39 37L38 31L34 30L33 27L30 26Z" />
        <Path fill={theme.ink} d="M30 20Q34 10 46 15Q57 19 50 35L41 32L42 24L37 20Z" />
        <Path fill="#D8532D" d="M25 53Q25 37 40 33Q57 29 54 46L43 51Z" />
      </Svg>
      <View style={s.details}>
        <Type theme={theme} role="strong">Groups</Type>
        {!!detail && <Type theme={theme} color={theme.muted}>{unbroken(detail)}</Type>}
      </View>
      <Icon name="chevron-right" color={theme.muted} size={20} />
    </Pressable>
  );
}

export function Today(props: TodayProps) {
  const { active, latest, profile, reduced, week } = props;
  const { onLayout, gutter, width, height } = usePage();
  const large = useStudioFontScale() > 1.3;
  const session = active ?? latest;
  const plan = session?.plan ?? props.plan;
  const saved = !active && !!latest;
  const canStart = profile.avoid !== 'pause' && props.plan.total > 0 && props.plan.moves.length > 0;
  const held = !session && !canStart;
  const done = session?.entries.length ?? 0;
  const resumeSaved = saved && done < plan.total ? props.onResumeSaved : undefined;
  const next = plan.moves.find(move => (active?.entries.filter(entry => entry.moveId === move.id).length ?? 0) < move.sets);
  const status = active ? 'In progress' : done < plan.total ? 'Partial workout saved' : 'Workout complete';
  const begin = held ? 'Review choices' : active || resumeSaved ? 'Resume workout' : saved ? 'View recap' : 'Start workout';
  const onWorkout = held ? props.onChange : saved ? resumeSaved ?? props.onRecap : props.onStart;
  const title = held ? (profile.avoid === 'pause' ? 'Training is paused' : 'No workout yet') : plan.name;
  const summary = session
    ? `${done} of ${plan.total} sets logged${saved ? ` in ${duration(session.seconds)}` : ''}`
    // Each fact keeps its number and word together, so large text wraps between facts, never inside one.
    : [`${plan.minutes} min`, quantity(plan.moves.length, 'exercise'), quantity(plan.total, 'set')]
      .map(fact => fact.replaceAll(' ', '\u00a0')).join('   ');
  const inset = { paddingHorizontal: gutter };
  const compact = large || (resumeSaved && height < 550);
  const landscape = Math.round(Math.min(width * 0.68, height * (compact ? 0.24 : 0.365)));
  return (
    <Page onLayout={onLayout}>
      <View style={inset}>
        <Masthead title="Today">
          <Link icon="user-round" label={profile.name.trim() || 'Profile'} onPress={props.onProfile} accessibilityLabel="Profile" />
        </Masthead>
      </View>

      <View style={s.workout}>
        <View style={inset}>
          {session && <Type theme={theme} style={s.status} color={theme.muted}>{status}</Type>}
          <Text accessibilityRole="header" style={[s.title, width < 371 && s.small]} maxFontSizeMultiplier={1.5}>
            {title}
          </Text>
          {!!props.schedule && !held && (
            <Type theme={theme} style={styles.center} color={theme.muted}>{`Moved to ${props.schedule}`}</Type>
          )}
          {held ? (
            <Type theme={theme} style={styles.center} color={theme.muted}>Change your preferences whenever you’re ready.</Type>
          ) : (
            <WorkoutTrail label={summary} plan={plan} unit={profile.unit} session={session} />
          )}
        </View>
        <PlannedGrip move={next}>
          <TodayScene movement={saved || held ? undefined : next?.movement} height={landscape} reduced={reduced}
            greeting={!!props.greeting} count={session ? done : week} total={session ? plan.total : profile.days.length} />
        </PlannedGrip>
        <View style={inset}>
          <View style={s.primary}>
            <Action theme={theme} label={begin} onPress={onWorkout} testID="grove-workout" />
          </View>
          <View style={!large && styles.actions}>
            {resumeSaved && <Link label="View recap" onPress={props.onRecap} />}
            {!active && !held && (saved && canStart
              ? <Link label="Start another" onPress={props.onStart} />
              : <Link label={saved ? 'Review choices' : 'Edit workout'} onPress={(!saved && props.onEdit) || props.onChange} />)}
            <Link label="View plan" onPress={props.onPlan} />
            {props.onReschedule && <Link label="Reschedule" onPress={props.onReschedule} />}
          </View>
        </View>
      </View>

      <View style={[inset, styles.rule]}>
        <Groups {...props} />
        <Link label={`${quantity(week, 'workout')} saved this week`} icon="chart-no-axes-combined"
          accessibilityLabel={`Progress. ${quantity(week, 'workout')} saved this week`} onPress={props.onProgress} />
      </View>
    </Page>
  );
}

const s = StyleSheet.create({
  workout: { flexGrow: 1, justifyContent: 'space-evenly', paddingVertical: v3.space.s12, rowGap: v3.space.s4 },
  title: { color: theme.ink, fontFamily: theme.display, textAlign: 'center', fontSize: v3.typeSize.pt36, lineHeight: v3.leading.pt40, letterSpacing: v3.tracking.tight130 },
  small: { fontSize: v3.typeSize.pt31, lineHeight: v3.leading.pt35, letterSpacing: v3.tracking.tight80 },
  status: { textAlign: 'center', fontFamily: v3.font.textSemibold, marginBottom: v3.space.s4 },
  primary: { paddingTop: v3.space.s8, marginBottom: v3.space.s4 },
  destination: { minHeight: v3.size.pt72, flexDirection: 'row', alignItems: 'center', paddingVertical: v3.space.s12, gap: v3.space.s14 },
  details: { flex: 1, rowGap: v3.space.s2 },
});
