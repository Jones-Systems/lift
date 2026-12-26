import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { Icon } from '../../../features/shared/icons';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import { Type } from '../../kit';
import { useStudioFontScale } from '../../typeScale';
import type { Theme } from '../../contract';
import { crew } from './crew.tokens';
import { setCount, type SharedWorkout } from './model';
import { Rise, useSeen } from './motion';
import { workoutArt as art } from './workout.tokens';
import { WorkoutFan, type FanRay } from './WorkoutFan';
import { WorkoutDisc, WorkoutMark, WorkoutSteps } from './WorkoutMarks';

export type WorkoutCardProps = {
  theme: Theme; workout: SharedWorkout;
  /** The reader's own workout. */
  own?: boolean;
  /** Shows every set. Uncontrolled after the first render. */
  open?: boolean;
  /** Plays the rays opening once, for a card that just arrived. */
  arriving?: boolean;
  /** A draft only the person can see, outlined with dashes. */
  preview?: boolean;
  /** Brings one exercise forward, such as the first with a weight when weights are turned on. */
  focus?: number;
};

const plural = (count: number, one: string) => `${count} ${one}${count === 1 ? '' : 's'}`;
export function workoutLine(workout: SharedWorkout) {
  return [workout.minutes ? `${workout.minutes} min` : '', workout.kind === 'workout' ? plural(workout.moves.length, 'exercise') : '',
    plural(setCount(workout), 'set')].filter(Boolean).join(' · ');
}
const raysOf = (workout: SharedWorkout, selected: number): FanRay[] => workout.moves.flatMap((move, group) =>
  move.sets.map((set, i) => ({ key: `${move.id}-${group}-${i}`, reps: set.reps, group, lit: group === selected })));

/** A finished workout as a small sunrise: one ray for each set. Shows only what was shared. */
export function WorkoutCard({ theme, workout, own = false, open: opened = false, arriving = false, preview = false, focus }: WorkoutCardProps) {
  const [chosen, select] = useState(focus ?? 0);
  useEffect(() => { if (focus !== undefined) select(focus); }, [focus]);
  const selected = Math.min(chosen, workout.moves.length - 1);
  const { ref, seen } = useSeen();
  const move = workout.moves[selected];
  const rays = useMemo(() => raysOf(workout, selected), [workout, selected]);
  const edge = own || preview ? crew.color.ownLine : art.color.disc;
  if (!move) return null;
  const shared = { theme, workout, rays, selected, select, arriving, seen };
  return (
    <View ref={ref} collapsable={false} testID="workout-card"
      style={[styles.card, { backgroundColor: theme.card, borderColor: edge, borderStyle: preview ? 'dashed' : 'solid' }]}>
      {workout.moves.length === 1 ? <Single {...shared} /> : <Several {...shared} opened={opened} />}
    </View>
  );
}

type Shared = { theme: Theme; workout: SharedWorkout; rays: FanRay[]; selected: number; select(index: number): void; arriving: boolean; seen: boolean };

function Single({ theme, workout, rays, arriving, seen }: Shared) {
  const move = workout.moves[0];
  const large = useStudioFontScale() > 1.3;
  const fan = (behind?: '20%') => (
    <WorkoutFan rays={rays} height={art.card.singleSky} movement={move.movement} arriving={arriving} reps={seen ? 2 : 0} behind={behind} />
  );
  return (
    <View style={{ minHeight: art.card.singleSky }}>
      {fan(large ? undefined : '20%')}
      <View style={[styles.words, !large && styles.beside]}>
        <Type theme={theme} role="title" style={styles.title}>{workout.title}</Type>
        {!!workout.minutes && <Type theme={theme} role="caption" color={theme.muted}>{workoutLine(workout)}</Type>}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.lane}>
          <WorkoutSteps theme={theme} workout={workout} move={move} open />
        </ScrollView>
      </View>
    </View>
  );
}

function Several({ theme, workout, rays, selected, select, arriving, seen, opened }: Shared & { opened: boolean }) {
  const [open, setOpen] = useState(opened);
  const panel = useId();
  const trail = useRef<ScrollView>(null);
  const places = useRef<number[]>([]);
  useEffect(() => { trail.current?.scrollTo({ x: Math.max(0, (places.current[selected] ?? 0) - (selected ? 34 : art.card.pad)), animated: true }); }, [selected]);
  const move = workout.moves[selected];
  return (
    <>
      <WorkoutFan rays={rays} height={art.card.sky} movement={move.movement} arriving={arriving} beat={selected} reps={seen ? 2 : 0} />
      <View style={styles.words}>
        <View style={styles.heading}>
          <View style={styles.grow}>
            <Type theme={theme} role="title" style={styles.title}>{workout.title}</Type>
          </View>
          <PressFeedback accessibilityLabel={open ? 'Show less' : 'See every set'} accessibilityState={{ expanded: open }}
            {...(Platform.OS === 'web' && { 'aria-controls': panel })} onPress={() => setOpen(value => !value)} style={styles.toggle}>
            <Type theme={theme} role="strong" color={theme.action} style={styles.toggleText}>{open ? 'Show less' : 'Every set'}</Type>
            <Icon name={open ? 'chevron-up' : 'chevron-down'} size={18} color={theme.action} />
          </PressFeedback>
        </View>
        <Type theme={theme} role="caption" color={theme.muted}>{workoutLine(workout)}</Type>
      </View>
      <View nativeID={panel}>
        {open ? (
          <View style={styles.every}>
            {workout.moves.map((item, i) => (
              <Rise key={item.id} index={i} distance={18}>
                <View style={styles.move}>
                  <WorkoutDisc theme={theme} movement={item.movement} size={art.mark.disc} />
                  <View style={styles.grow}>
                    <Type theme={theme} role="strong">{item.name}</Type>
                    <WorkoutSteps theme={theme} workout={workout} move={item} open wrap />
                  </View>
                </View>
              </Rise>
            ))}
          </View>
        ) : (
          <ScrollView ref={trail} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.trail}
            accessibilityRole="radiogroup" accessibilityLabel="Exercises in this workout">
            {workout.moves.map((item, i) => (
              <View key={item.id} style={styles.leg} onLayout={event => { places.current[i] = event.nativeEvent.layout.x; }}>
                <WorkoutMark theme={theme} name={item.name} movement={item.movement} selected={i === selected} onPress={() => select(i)} />
                <WorkoutSteps theme={theme} workout={workout} move={item} open={i === selected} beside />
              </View>
            ))}
          </ScrollView>
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: art.card.radius, borderWidth: art.card.edge, overflow: 'hidden' },
  beside: { marginLeft: `${art.card.singleWidth * 100}%`, paddingLeft: 0, paddingBottom: art.card.pad },
  lane: { marginTop: art.card.gap, flexGrow: 0 },
  words: { paddingHorizontal: art.card.pad, paddingTop: art.card.top },
  heading: { flexDirection: 'row', alignItems: 'center', gap: art.card.gap },
  grow: { flex: 1, minWidth: 0 },
  title: { fontSize: art.card.title, lineHeight: art.card.titleLead },
  toggle: { flexDirection: 'row', alignItems: 'center', minHeight: art.card.toggle, marginVertical: art.card.toggleReach, gap: art.mark.gap },
  toggleText: { fontSize: art.card.toggleText, lineHeight: art.card.toggleLead },
  trail: { paddingHorizontal: art.card.pad, paddingTop: art.card.gap, paddingBottom: art.card.bottom, gap: art.card.gap, flexGrow: 1 },
  leg: { flexDirection: 'row', alignItems: 'flex-start', gap: art.card.gap },
  every: { paddingHorizontal: art.card.pad, paddingTop: art.card.gap, paddingBottom: art.card.pad, gap: art.card.pad },
  move: { flexDirection: 'row', alignItems: 'flex-start', gap: art.card.pad },
});
