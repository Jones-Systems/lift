import { tokens as v3 } from '../../features/shared/editions.tokens';
import { PlannedGrip } from '../athlete/PlannedGrip';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Icon, type IconName } from '../../features/shared/icons';
import type { TodayProps } from '../contract';
import { Action } from '../kit';
import { useStudioFontScale } from '../typeScale';
import { countText, duration, Link, Mark, Row, s, theme, usePage } from './common';
import { Scene } from './Scene';

function Fact({ icon, label }: { icon: IconName; label: string }) {
  return (
    <View style={styles.fact}>
      <Icon name={icon} size={19} color={theme.muted} />
      <Text style={styles.factText}>{label}</Text>
    </View>
  );
}

export function Today(props: TodayProps) {
  const { reduced, profile, active, latest, week, onStart, onRecap, onChange, onPlan, onGroups, onProgress, onProfile } = props;
  const { compact, narrow, width, height, measure, gutter } = usePage();
  const large = useStudioFontScale() > 1.25;
  const current = active ?? latest;
  const plan = current?.plan ?? props.plan;
  const count = current?.entries.length ?? 0;
  const partial = count < plan.total;
  const saved = !!latest && !active;
  const resumeSaved = saved && partial ? props.onResumeSaved : undefined;
  const trainingPaused = profile.avoid === 'pause' || !props.plan.total;
  const paused = !current && trainingPaused;
  const next = active && partial
    ? plan.moves.find(move => active.entries.filter(entry => entry.moveId === move.id).length < move.sets)
    : undefined;

  const heading = active ? 'In progress' : saved ? partial ? 'Saved today' : 'Completed today' : 'Today’s workout';
  const primary = paused ? 'Review my preferences' : active ? (partial ? 'Resume workout' : 'Review workout')
    : resumeSaved ? 'Resume workout' : saved ? 'View workout recap' : 'Start workout';
  const onWorkout = paused ? onProfile : saved ? resumeSaved ?? onRecap : onStart;
  const name = profile.name.trim();
  const groupName = props.groupTitle.trim();
  const groupDetail = [groupName.toLowerCase() !== 'groups' && groupName, props.groupUpdate].filter(Boolean).join('  ·  ');
  const sceneHeight = Math.round(Math.min(width * 0.69, height * (compact || large ? 0.28 : 0.37)));
  const inset = { marginHorizontal: gutter };

  return (
    <ScrollView onLayout={measure} style={s.page} contentContainerStyle={s.content}>
      <View style={[s.header, inset]}>
        <View style={s.brand}>
          <Mark />
          <Text style={styles.greeting}>{name ? `Hi, ${name}` : 'Form'}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Profile" testID="dawn-profile"
          style={({ pressed }) => [styles.profile, pressed && s.pressed]} onPress={onProfile}>
          <Icon name="user-round" color={theme.ink} size={23} />
        </Pressable>
      </View>
      <View style={styles.picture}>
        <PlannedGrip move={paused || saved ? undefined : active ? next : plan.moves[0]}>
          <Scene kind={paused ? 'progress' : 'today'} height={sceneHeight} reduced={reduced}
            count={count} total={current?.plan.total} entries={current?.entries}
            movement={paused || saved ? undefined : active ? next?.movement : plan.moves[0]?.movement} />
        </PlannedGrip>
      </View>
      <View style={[inset, styles.plan]}>
        {!paused && <Text style={styles.kicker}>{heading}</Text>}
        <Text accessibilityRole="header" style={[s.heading, (large || narrow) && s.smallHeading]}>
          {paused ? 'Training is paused' : plan.name}
        </Text>
        {paused ? <Text style={s.lead}>You can review your choices before you start training again.</Text> : (
          <>
            <View style={styles.facts}>
              <Fact icon="clock" label={current ? duration(current.seconds) : `${plan.minutes} min`} />
              {!current && <Fact icon="dumbbell" label={countText(plan.moves.length, 'move')} />}
              <Fact icon="list-checks" label={current
                ? `${count} of ${countText(plan.total, 'set')} logged` : countText(plan.total, 'set')} />
              {!!props.schedule && <Fact icon="calendar-clock" label={`Moved to ${props.schedule}`} />}
            </View>
            {next && <Text style={s.detail}>{`Next up · ${next.name}`}</Text>}
          </>
        )}
      </View>
      <View style={[inset, styles.actions]}>
        <Action theme={theme} label={primary} onPress={onWorkout} testID="dawn-workout" />
        <View style={large ? undefined : styles.links}>
          {resumeSaved && <Link label="View recap" onPress={onRecap} />}
          {!active && !trainingPaused && (saved
            ? <Link label={resumeSaved ? 'Start another' : 'Start another workout'} onPress={onStart} />
            : <Link label="Edit workout" onPress={onChange} testID="dawn-edit" />)}
          <Link label="View plan" onPress={onPlan} />
          {props.onReschedule && <Link label="Reschedule" onPress={props.onReschedule} testID="dawn-reschedule" />}
        </View>
      </View>
      <View style={[inset, styles.destinations]}>
        <Row icon="users-round" title="Groups" detail={groupDetail} onPress={onGroups} testID="dawn-groups" />
        <Row icon="calendar-days" title="This week" detail={`${countText(week, 'workout')} saved`}
          onPress={onProgress} testID="dawn-progress" />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  greeting: { fontFamily: theme.display, color: theme.ink, fontSize: v3.typeSize.pt25, lineHeight: v3.leading.pt30, letterSpacing: v3.tracking.tight60, flexShrink: 1 },
  profile: { width: v3.size.pt48, height: v3.size.pt48, backgroundColor: theme.soft, borderRadius: v3.radius.r24, alignItems: 'center', justifyContent: 'center' },
  picture: { paddingVertical: v3.space.s8, flexGrow: 1, justifyContent: 'center' },
  plan: { gap: v3.space.s6 },
  kicker: { fontFamily: theme.bold, fontSize: v3.typeSize.pt17, lineHeight: v3.leading.pt22, color: theme.action },
  facts: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: v3.space.s16, rowGap: v3.space.s5, marginTop: v3.space.s4 },
  fact: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s5, maxWidth: '100%' },
  factText: { fontFamily: theme.body, fontSize: v3.typeSize.pt17, lineHeight: v3.leading.pt23, color: theme.muted, flexShrink: 1 },
  actions: { marginTop: v3.space.s20, gap: v3.space.s2 },
  links: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-evenly', columnGap: v3.space.s16 },
  destinations: { marginTop: v3.space.s8 },
});
