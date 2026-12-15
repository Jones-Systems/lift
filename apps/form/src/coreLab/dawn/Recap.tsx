import { tokens as v3 } from '../../features/shared/editions.tokens';
import { useId, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Icon } from '../../features/shared/icons';
import { loadLabel } from '../../features/training/model';
import { formatRest } from '../../features/training/workoutView';
import type { RecapProps } from '../contract';
import { Action, DockEdge, useScrollEdge } from '../kit';
import { Entrance } from '../../features/shared/motionPrimitives';
import { FollowUps, Lifted } from '../RecapParts';
import { useStudioFontScale } from '../typeScale';
import { countText, duration, Link, Mark, s, theme, usePage } from './common';
import { Scene } from './Scene';

function Stat({ value, label, spoken, large }: { value: string; label: string; spoken?: string; large: boolean }) {
  return (
    <View accessible accessibilityLabel={spoken ?? `${value} ${label}`} style={large ? styles.statRow : styles.stat}>
      <Text style={styles.value}>{value}</Text>
      <Text style={s.detail}>{label}</Text>
    </View>
  );
}

function SetList({ session, profile }: Pick<RecapProps, 'session' | 'profile'>) {
  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState(false);
  const panel = useId();
  if (!session.entries.length) return null;
  return (
    <View style={styles.list}>
      <Pressable accessibilityRole="button" accessibilityLabel="Sets by exercise"
        accessibilityState={{ expanded: open }} aria-expanded={open} aria-controls={panel}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} onPress={() => setOpen(value => !value)}
        style={({ pressed }) => [styles.disclosure, focused && styles.focus, pressed && s.pressed]}>
        <Icon name="list-checks" color={theme.action} />
        <Text style={[s.rowTitle, styles.listHeading]}>Sets by exercise</Text>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={21} color={theme.muted} />
      </Pressable>
      <View id={panel}>
        {open && session.plan.moves.map(move => {
          const entries = session.entries.filter(entry => entry.moveId === move.id);
          if (!entries.length) return null;
          return (
            <View style={styles.movement} key={move.id}>
              <Text style={s.rowTitle}>{move.name}</Text>
              {entries.map(({ kg, reps }, index) => (
                <Text style={s.detail} key={index}>
                  {`Set ${index + 1}   ${countText(reps, 'rep')}${kg > 0 ? ` at ${loadLabel(kg, profile.unit)}` : move.weighted ? ', No added weight' : ', Body weight'}`}
                </Text>
              ))}
            </View>
          );
        })}
      </View>
    </View>
  );
}

export function Recap({ reduced, profile, session, insight, week, onDone, onResume, onWorkout, onWeek, onShare }: RecapProps) {
  const { width, height, narrow, compact, gutter, measure } = usePage();
  const large = useStudioFontScale() > 1.25;
  const edge = useScrollEdge();
  const { plan, entries, seconds } = session;
  const sets = entries.length;
  const partial = sets < plan.total;
  const name = profile.name.trim();
  const title = sets ? `${partial ? 'Nice work' : 'You did it'}${name ? `, ${name}` : ''}.` : 'No sets recorded';
  const reps = entries.reduce((total, set) => total + set.reps, 0);
  const clock = formatRest(Math.floor(seconds) * 1000);
  const sceneHeight = Math.round(Math.min(width * 0.7, height * (compact || large ? 0.25 : 0.29)));
  const inset = { marginHorizontal: gutter };
  const docked = !partial && height < 600;
  const done = <Action theme={theme} label="Done" onPress={onDone} testID="dawn-done" />;
  return (
    <View style={s.page} onLayout={measure}>
      <View style={[s.header, styles.header, inset]}>
        <View style={s.brand}>
          <Mark />
          <Text style={styles.brand}>Recap</Text>
        </View>
        <View style={styles.saved}>
          <Icon name="circle-check" size={19} color={theme.action} />
          <Text style={styles.savedText}>Workout saved</Text>
        </View>
      </View>
      <ScrollView contentContainerStyle={styles.content} {...edge.scrollProps}>
        <Scene key={`${session.id}-${sets}`} kind="recap" count={sets} total={plan.total} entries={entries}
          height={sceneHeight} reduced={reduced || !sets} />
        {sets > 0 && (
          <Text style={[inset, s.detail, styles.legend]}>
            {docked ? 'One ray per set. Longer rays, more reps.' : 'Each lit ray is a set. Longer rays mean more reps.'}
          </Text>
        )}
        <View style={[inset, styles.heading]}>
          <Text accessibilityRole="header" style={[s.heading, (large || narrow) && s.smallHeading]}>{title}</Text>
          <Text style={s.lead}>{partial ? `${plan.name} · Partial workout` : plan.name}</Text>
        </View>
        <View style={[inset, styles.figures, docked && styles.tightFigures, !large && styles.across]}>
          <Entrance index={0} play={!reduced && sets > 0}>
            <Stat value={String(sets)} label={`of ${countText(plan.total, 'set')}`} large={large} />
          </Entrance>
          <Entrance index={2} play={!reduced && sets > 0}>
            <Stat value={String(reps)} label={reps === 1 ? 'rep' : 'reps'} large={large} />
          </Entrance>
          <Entrance index={4} play={!reduced && sets > 0}>
            <Stat value={clock} label="active time" spoken={`${duration(seconds)} active time`} large={large} />
          </Entrance>
        </View>
        <View style={[inset, styles.lifted]}><Lifted theme={theme} session={session} unit={profile.unit} /></View>
        {!!insight && <Text style={[inset, styles.insight]}>{insight}</Text>}
        <View style={[inset, styles.actions]}>
          {!docked && done}
          {sets > 0 && <FollowUps theme={theme} stacked={large} plain={narrow} onWorkout={onWorkout} onWeek={onWeek} />}
          <View style={!large && styles.links}>
            {partial && !onResume && <Text style={[inset, styles.insight]}>Your workout is saved. Check your current preferences before resuming.</Text>}
            {partial && onResume && <Link label="Resume workout" onPress={onResume} testID="dawn-resume" />}
            {!sets && <Link label="This week" onPress={onWeek} testID="dawn-view-progress" />}
            {sets > 0 && <Link icon="share" label="Share a win with a group" onPress={onShare} testID="dawn-share" />}
          </View>
        </View>
        <View style={inset}>
          <SetList key={session.id} session={session} profile={profile} />
          <View style={[styles.list, styles.week]}>
            <Icon name="calendar-days" size={20} color={theme.muted} />
            <Text style={[s.detail, styles.listHeading]}>{`${countText(week, 'workout')} saved this week`}</Text>
          </View>
        </View>
      </ScrollView>
      {docked && (
        <View>
          <DockEdge theme={theme} beneath={edge.beneath} />
          <View style={[inset, styles.dock]}>{done}</View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { paddingTop: v3.space.s4, flexWrap: 'wrap', rowGap: v3.space.s4 },
  brand: { flexShrink: 1, color: theme.ink, fontFamily: theme.display, fontSize: v3.typeSize.pt24, lineHeight: v3.leading.pt29, letterSpacing: v3.tracking.tight40 },
  saved: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s6, maxWidth: '100%' },
  savedText: { flexShrink: 1, fontFamily: theme.bold, color: theme.action, fontSize: v3.typeSize.pt16, lineHeight: v3.leading.pt21 },
  content: { paddingTop: v3.space.s4, paddingBottom: v3.space.s34 },
  legend: { textAlign: 'center', fontSize: v3.typeSize.pt15, lineHeight: v3.leading.pt20, marginTop: v3.space.s4 },
  heading: { gap: v3.space.s4, marginTop: v3.space.s12 },
  figures: { paddingVertical: v3.space.s10, borderTopColor: theme.line, borderTopWidth: v3.stroke.line, marginTop: v3.space.s12, gap: v3.space.s8 },
  tightFigures: { paddingVertical: v3.space.s7, marginTop: v3.space.s8 },
  across: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap' },
  stat: { gap: v3.space.s2 },
  statRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', gap: v3.space.s12 },
  value: { color: theme.ink, fontFamily: theme.display, fontSize: v3.typeSize.pt34, lineHeight: v3.leading.pt38, letterSpacing: v3.tracking.tight100, fontVariant: ['tabular-nums'] },
  insight: { fontFamily: theme.body, fontSize: v3.typeSize.pt18, lineHeight: v3.leading.pt25, color: theme.ink, paddingTop: v3.space.s12 },
  actions: { marginTop: v3.space.s16, marginBottom: v3.space.s4, gap: v3.space.s8 },
  lifted: { marginTop: -v3.stroke.line },
  dock: { paddingVertical: v3.space.s10 },
  links: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-evenly', columnGap: v3.space.s16 },
  list: { borderTopWidth: v3.stroke.line, borderTopColor: theme.line },
  week: { flexDirection: 'row', alignItems: 'center', paddingTop: v3.space.s12, gap: v3.space.s10 },
  listHeading: { flex: 1 },
  disclosure: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s14, minHeight: v3.size.pt50, paddingVertical: v3.space.s10 },
  focus: { outlineWidth: 2, outlineStyle: 'solid', outlineColor: theme.action, outlineOffset: 2 },
  movement: { marginBottom: v3.space.s16, gap: v3.space.s5 },
});
