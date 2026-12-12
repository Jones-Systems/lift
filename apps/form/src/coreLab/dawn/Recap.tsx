import { useId, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Icon } from '../../features/shared/icons';
import { loadLabel } from '../../features/training/model';
import { formatRest } from '../../features/training/workoutView';
import type { RecapProps } from '../contract';
import { Action } from '../kit';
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

export function Recap({ reduced, profile, session, insight, week, onDone, onResume, onProgress, onShare }: RecapProps) {
  const { width, height, narrow, compact, gutter, measure } = usePage();
  const large = useStudioFontScale() > 1.25;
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
      <ScrollView contentContainerStyle={styles.content}>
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
          <Stat value={String(sets)} label={`of ${countText(plan.total, 'set')}`} large={large} />
          <Stat value={String(reps)} label={reps === 1 ? 'rep' : 'reps'} large={large} />
          <Stat value={clock} label="active time" spoken={`${duration(seconds)} active time`} large={large} />
        </View>
        {!!insight && <Text style={[inset, styles.insight]}>{insight}</Text>}
        <View style={[inset, styles.actions]}>
          {!docked && done}
          <View style={!large && styles.links}>
            {partial && !onResume && <Text style={[inset, styles.insight]}>Your workout is saved. Check your current preferences before resuming.</Text>}
            {partial && onResume && <Link label="Resume workout" onPress={onResume} testID="dawn-resume" />}
            <Link label="View progress" onPress={onProgress} testID="dawn-view-progress" />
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
      {docked && <View style={[inset, styles.dock]}>{done}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { paddingTop: 4, flexWrap: 'wrap', rowGap: 4 },
  brand: { flexShrink: 1, color: theme.ink, fontFamily: theme.display, fontSize: 24, lineHeight: 29, letterSpacing: -0.4 },
  saved: { flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '100%' },
  savedText: { flexShrink: 1, fontFamily: theme.bold, color: theme.action, fontSize: 16, lineHeight: 21 },
  content: { paddingTop: 4, paddingBottom: 34 },
  legend: { textAlign: 'center', fontSize: 15, lineHeight: 20, marginTop: 4 },
  heading: { gap: 4, marginTop: 12 },
  figures: { paddingVertical: 10, borderTopColor: theme.line, borderBottomColor: theme.line, borderTopWidth: 1, borderBottomWidth: 1, marginTop: 12, gap: 8 },
  tightFigures: { paddingVertical: 7, marginTop: 8 },
  across: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap' },
  stat: { gap: 2 },
  statRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', gap: 12 },
  value: { color: theme.ink, fontFamily: theme.display, fontSize: 34, lineHeight: 38, letterSpacing: -1, fontVariant: ['tabular-nums'] },
  insight: { fontFamily: theme.body, fontSize: 18, lineHeight: 25, color: theme.ink, paddingTop: 12 },
  actions: { marginTop: 16, marginBottom: 4 },
  dock: { paddingVertical: 10 },
  links: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-evenly', columnGap: 16 },
  list: { borderTopWidth: 1, borderTopColor: theme.line },
  week: { flexDirection: 'row', alignItems: 'center', paddingTop: 12, gap: 10 },
  listHeading: { flex: 1 },
  disclosure: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 50, paddingVertical: 10 },
  focus: { outlineWidth: 2, outlineStyle: 'solid', outlineColor: theme.action, outlineOffset: 2 },
  movement: { marginBottom: 16, gap: 5 },
});
