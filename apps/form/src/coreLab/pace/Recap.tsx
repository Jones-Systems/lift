import { tokens as v3 } from '../../features/shared/editions.tokens';
import { useId, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Icon } from '../../features/shared/icons';
import { loadLabel, plural } from '../../features/training/model';
import { formatRest } from '../../features/training/workoutView';
import type { Entry, Move, Profile, RecapProps } from '../contract';
import { DockEdge, useScrollEdge } from '../kit';
import { FollowUps, Lifted } from '../RecapParts';
import { useStudioFontScale } from '../typeScale';
import { Link, Masthead, Primary, figures, print, theme, useColumn } from './print';
import { laneColor, SetTrack } from './SetTrack';

function performance(value: Pick<Entry, 'reps' | 'kg'>, unit: Profile['unit'], weighted?: boolean) {
  const reps = plural(value.reps, 'rep', 'reps');
  return value.kg > 0 ? `${reps} at ${loadLabel(value.kg, unit)}` : `${reps}, ${weighted ? 'No added weight' : 'Body weight'}`;
}

function Breakdown({ move, sets, unit, color }: {
  move?: Move; sets: Entry[]; unit: Profile['unit']; color: string;
}) {
  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState(false);
  const panel = useId();
  const reps = sets.reduce((sum, set) => sum + set.reps, 0);
  const summary = `${plural(sets.length, 'set', 'sets')}, ${plural(reps, 'rep', 'reps')}`;
  const name = move?.name ?? 'Exercise';
  return (
    <View style={print.rule}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${name}, ${summary}`}
        accessibilityState={{ expanded: open }} aria-expanded={open} aria-controls={panel}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} onPress={() => setOpen(value => !value)}
        style={({ pressed }) => [print.row, s.row, focused && s.focus, pressed && print.pressed]}>
        <View style={[s.swatch, { backgroundColor: color }]} />
        <View style={s.grow}>
          <Text style={print.strong}>{name}</Text>
          <Text style={print.detail}>{summary}</Text>
        </View>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} color={theme.ink} size={20} />
      </Pressable>
      <View id={panel} style={open && s.list}>
        {open && move && <Text style={print.detail}>Planned per set · {performance(move, unit, move.weighted)}</Text>}
        {open && sets.map((set, index) => (
          <View key={index} accessible style={[print.row, s.set]}>
            <Text style={print.detail}>Set {index + 1}</Text>
            <Text style={print.body}>{performance(set, unit, move?.weighted)}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

export function Recap({ reduced, profile, session, insight, week, onDone, onWorkout, onWeek, onShare, onResume }: RecapProps) {
  const { width, height, onLayout } = useColumn();
  const fontScale = useStudioFontScale();
  const large = fontScale > 1.2;
  const edge = useScrollEdge();
  const { entries, plan, seconds } = session;
  const date = new Date(session.savedAt ?? session.startedAt);
  const any = entries.length > 0;
  const partial = entries.length < plan.total;
  const docked = !partial && height < 600;
  const done = <Primary label="Done" onPress={onDone} testID="pace-done" />;
  const order = [...new Set(entries.map(e => e.moveId))];
  const elapsed = seconds < 60 ? `${Math.floor(seconds)} sec` : `${Math.floor(seconds / 60)} min ${Math.floor(seconds % 60)} sec`;
  const time = seconds >= 60 && (width < 370 || large) ? formatRest(Math.floor(seconds) * 1000) : elapsed;
  // SetTrack sizes its numerals from width. The web preview scales them again after layout.
  const trackWidth = Platform.OS === 'web' ? width / Math.max(1, fontScale) : width;
  return (
    <View onLayout={onLayout} style={s.page}>
      <View style={print.masthead}>
        <Masthead title="Recap" />
        <View style={s.saved}>
          <Icon name="circle-check" size={19} color={theme.ink} />
          <Text style={[print.strong, s.savedText]}>Workout saved</Text>
        </View>
      </View>
      <ScrollView style={s.page} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled" {...edge.scrollProps}>
        <View style={[print.inset, s.heading, docked && s.tightHeading]}>
          <Text accessibilityRole="header" maxFontSizeMultiplier={1.5} style={[print.title, docked && s.compactTitle]}>
            {plan.name}
          </Text>
          <View style={[s.meta, large && s.metaStacked]}>
            <Text style={print.detail}>{partial ? 'Partial workout' : 'Workout complete'}</Text>
            {/* Large sizes stack the two lines, so the divider is dropped. */}
            <Text style={print.detail}>{large ? '' : '/   '}{date.toLocaleDateString('en-US', {
              month: 'short', day: 'numeric', year: 'numeric',
            })}</Text>
          </View>
        </View>
        {any && <SetTrack key={`${session.id}-${entries.length}`} session={session} order={order} width={trackWidth} reduced={reduced} />}
        <View style={[print.inset, s.story, docked && s.tightStory]}>
          <Text style={print.detail}>{any ? 'Each lane is a set. Each tick is a rep.' : 'No sets recorded.'}</Text>
          <View style={[s.stats, large && s.stacked]}>
            <View accessible>
              <Text style={s.result}>{entries.length} of {plan.total}</Text>
              <Text style={print.detail}>Sets recorded</Text>
            </View>
            <View accessible accessibilityLabel={`${elapsed} active time`}>
              <Text style={s.result}>{time}</Text>
              <Text style={print.detail}>Active time</Text>
            </View>
          </View>
          <Lifted theme={theme} session={session} unit={profile.unit} />
          {any && !!insight && <Text style={print.body}>{insight}</Text>}
          <View style={s.actions}>
            {!docked && done}
            {any && <FollowUps theme={theme} stacked={large} plain={width < 365} onWorkout={onWorkout} onWeek={onWeek} />}
            <View style={!large && s.links}>
              {partial && !onResume && <Text style={print.body}>Your workout is saved. Check your current preferences before resuming.</Text>}
              {partial && onResume && <Link label="Resume workout" onPress={onResume} testID="pace-resume" />}
              {!any && <Link label="This week" onPress={onWeek} />}
              {any && <Link label="Share a win" icon="share" onPress={onShare} testID="pace-share" />}
            </View>
          </View>
          <View>
            {order.map((id, i) => (
              <Breakdown key={id} move={plan.moves.find(m => m.id === id)}
                sets={entries.filter(e => e.moveId === id)} unit={profile.unit} color={laneColor(i)} />
            ))}
            <View style={[s.week, print.rule]}>
              <Icon name="calendar-days" size={20} color={theme.muted} />
              <Text style={[print.detail, s.grow]}>{plural(week, 'workout', 'workouts')} saved this week</Text>
            </View>
          </View>
        </View>
      </ScrollView>
      {docked && (
        <View>
          <DockEdge theme={theme} beneath={edge.beneath} />
          <View style={[print.inset, s.dock]}>{done}</View>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, minHeight: 0, backgroundColor: theme.paper },
  content: { flexGrow: 1, paddingBottom: v3.space.s16 },
  dock: { paddingVertical: v3.space.s10 },
  saved: { flexDirection: 'row', gap: v3.space.s6, alignItems: 'center', maxWidth: '100%' },
  savedText: { fontSize: v3.typeSize.pt16, flexShrink: 1 },
  heading: { paddingVertical: v3.space.s10, gap: v3.space.s4 },
  tightHeading: { paddingTop: v3.space.s2, paddingBottom: v3.space.s8 },
  compactTitle: { fontSize: v3.typeSize.pt28, lineHeight: v3.leading.pt33 },
  meta: { flexDirection: 'row', flexWrap: 'wrap', columnGap: v3.space.s12 },
  metaStacked: { flexDirection: 'column' },
  story: { paddingTop: v3.space.s10, gap: v3.space.s8 },
  tightStory: { paddingTop: v3.space.s6, gap: v3.space.s4 },
  actions: { gap: v3.space.s8 },
  links: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-evenly', columnGap: v3.space.s20 },
  week: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s8, paddingTop: v3.space.s12 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', columnGap: v3.space.s36, rowGap: v3.space.s12 },
  stacked: { flexDirection: 'column', flexWrap: 'nowrap' },
  result: { color: theme.ink, fontFamily: figures, fontSize: v3.typeSize.pt32, lineHeight: v3.leading.pt38, fontVariant: ['tabular-nums'] },
  row: { minHeight: v3.size.pt60, paddingVertical: v3.space.s7 },
  focus: { outlineWidth: 2, outlineStyle: 'solid', outlineColor: theme.action, outlineOffset: 2 },
  grow: { flex: 1 },
  swatch: { width: v3.size.pt12, height: v3.size.pt28, transform: [{ skewX: '-12deg' }], marginHorizontal: v3.space.s4 },
  list: { paddingBottom: v3.space.s12, paddingLeft: v3.space.s32, gap: v3.space.s8 },
  set: { flexWrap: 'wrap', rowGap: 0 },
});
