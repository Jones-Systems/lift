import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Platform, StyleSheet, View, type ScrollView } from 'react-native';
import { Icon } from '../../../features/shared/icons';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import { useStudioFontScale } from '../../typeScale';
import type { Theme } from '../../contract';
import { Words } from './lettering';
import { crew } from './crew.tokens';
import type { SharedWorkout } from './model';
import { Rise, useSeen } from './motion';
import { workoutArt as art } from './workout.tokens';
import { WorkoutFan, type FanRay } from './WorkoutFan';
import { WorkoutLane } from './WorkoutLane';
import { WorkoutDisc, WorkoutMark, WorkoutSteps } from './WorkoutMarks';
import { workoutLine, WorkoutSingle } from './WorkoutSingle';

export type WorkoutCardProps = {
  theme: Theme; workout: SharedWorkout;
  /** What the person said with it. It is the top of the card, over the sunrise. */
  words?: string;
  /** Keeps a place for the words while someone starts to write them. */
  hint?: string;
  /** How tall the words have become, so a page can keep them in sight. */
  said?(height: number): void;
  /** The reader's own workout. */
  own?: boolean;
  /** Shows every set. Uncontrolled after the first render. */
  open?: boolean;
  /** Plays the rays opening once, for a card that just arrived. */
  arriving?: boolean;
  /** A draft nobody else can see yet, outlined with dashes. */
  preview?: boolean;
  /** Brings one exercise forward, such as the first with a weight when weights are turned on. */
  focus?: number;
  /** Changing it opens the light once more, such as when a group is chosen. */
  beat?: number | string;
};

export { workoutLine };
const raysOf = (workout: SharedWorkout, selected: number): FanRay[] => workout.moves.flatMap((move, group) =>
  move.sets.map((set, i) => ({ key: `${move.id}-${group}-${i}`, reps: set.reps, group, lit: group === selected })));

/** A finished workout as a small sunrise: one ray for each set. Shows only what was shared. */
export function WorkoutCard({ theme, workout, words, hint, said, own = false, open: opened = false, arriving = false, preview = false, focus, beat = 0 }: WorkoutCardProps) {
  const [chosen, select] = useState(focus ?? 0);
  useEffect(() => { if (focus !== undefined) select(focus); }, [focus]);
  const selected = Math.min(chosen, workout.moves.length - 1);
  const { ref, seen } = useSeen();
  const move = workout.moves[selected];
  const rays = useMemo(() => raysOf(workout, selected), [workout, selected]);
  const top = words || hint;
  const edge = own ? top ? crew.color.own : crew.color.ownLine : art.color.disc;
  if (!move) return null;
  const shared = { theme, workout, rays, arriving };
  const reps = seen ? 2 : 0;
  return (
    <View ref={ref} collapsable={false} testID="workout-card"
      style={[styles.card, { backgroundColor: theme.card, borderColor: edge, borderStyle: preview ? 'dashed' : 'solid' }]}>
      {!!top && (
        <View onLayout={event => said?.(event.nativeEvent.layout.height)} testID="workout-words"
          style={[styles.said, { backgroundColor: own ? crew.color.own : crew.color.sand }]}>
          <Words theme={theme} color={own ? crew.color.ownInk : theme.ink} style={!words && styles.hint}>{top}</Words>
        </View>
      )}
      {workout.moves.length === 1 ? <WorkoutSingle {...shared} beat={beat} reps={reps} />
        : <Several {...shared} selected={selected} select={select} opened={opened} beat={`${selected} ${beat}`} reps={reps} />}
    </View>
  );
}

function Several({ theme, workout, rays, selected, select, arriving, opened, beat, reps }: {
  theme: Theme; workout: SharedWorkout; rays: FanRay[]; selected: number; select(index: number): void; arriving: boolean;
  opened: boolean; beat: string; reps: number;
}) {
  const [open, setOpen] = useState(opened);
  const large = useStudioFontScale() > 1.3;
  const panel = useId();
  const trail = useRef<ScrollView>(null);
  const places = useRef<number[]>([]);
  // The exercises before it are still closing up when it is chosen, so its place is only known once they rest.
  const resting = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(resting.current), []);
  const settle = (index: number, x: number) => {
    places.current[index] = x;
    clearTimeout(resting.current);
    resting.current = setTimeout(() => trail.current?.scrollTo({ x: Math.max(0, (places.current[selected] ?? 0) - (selected ? art.card.before : art.card.pad)), animated: true }), 70);
  };
  const move = workout.moves[selected];
  return (
    <>
      <WorkoutFan rays={rays} height={art.card.sky} movement={move.movement} arriving={arriving} beat={beat} reps={reps} />
      <View style={styles.words}>
        <View style={[styles.heading, large && styles.stacked]}>
          <View style={!large && styles.grow}>
            <Words theme={theme} role="title" style={styles.title}>{workout.title}</Words>
          </View>
          <PressFeedback accessibilityLabel={open ? 'Show less' : 'See every set'} accessibilityState={{ expanded: open }}
            {...(Platform.OS === 'web' && { 'aria-controls': panel })} onPress={() => setOpen(value => !value)} style={styles.toggle}>
            <Words theme={theme} role="strong" color={theme.action} style={styles.toggleText}>{open ? 'Show less' : 'Every set'}</Words>
            <Icon name={open ? 'chevron-up' : 'chevron-down'} size={18} color={theme.action} />
          </PressFeedback>
        </View>
        <Words theme={theme} role="note" color={theme.muted}>{workoutLine(workout)}</Words>
      </View>
      <View nativeID={panel}>
        {open ? (
          <View style={styles.every}>
            {workout.moves.map((item, i) => (
              <Rise key={item.id} index={i} distance={18}>
                <View style={styles.move}>
                  <WorkoutDisc theme={theme} movement={item.movement} size={art.mark.disc} />
                  <View style={styles.grow}>
                    <Words theme={theme} role="strong">{item.name}</Words>
                    <WorkoutSteps theme={theme} workout={workout} move={item} open wrap />
                  </View>
                </View>
              </Rise>
            ))}
          </View>
        ) : (
          <WorkoutLane ref={trail} color={theme.card} contentContainerStyle={styles.trail}
            accessibilityRole="radiogroup" accessibilityLabel="Exercises in this workout">
            {workout.moves.map((item, i) => (
              <View key={item.id} style={styles.leg} onLayout={event => settle(i, event.nativeEvent.layout.x)}>
                <WorkoutMark theme={theme} name={item.name} movement={item.movement} selected={i === selected} onPress={() => select(i)} />
                <WorkoutSteps theme={theme} workout={workout} move={item} open={i === selected} beside />
              </View>
            ))}
          </WorkoutLane>
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: art.card.radius, borderWidth: art.card.edge, overflow: 'hidden' },
  said: { paddingHorizontal: art.card.pad, paddingVertical: art.card.said },
  hint: { opacity: art.card.hint },
  words: { paddingHorizontal: art.card.pad, paddingTop: art.card.top },
  heading: { flexDirection: 'row', alignItems: 'center', gap: art.card.gap },
  stacked: { flexDirection: 'column', alignItems: 'flex-start', gap: 0 },
  grow: { flex: 1, minWidth: 0 },
  title: { fontSize: art.card.title, lineHeight: art.card.titleLead },
  toggle: { flexDirection: 'row', alignItems: 'center', minHeight: art.card.toggle, marginVertical: art.card.toggleReach, gap: art.mark.gap },
  toggleText: { fontSize: art.card.toggleText, lineHeight: art.card.toggleLead },
  trail: { paddingHorizontal: art.card.pad, paddingTop: art.card.gap, paddingBottom: art.card.bottom, gap: art.card.gap, flexGrow: 1 },
  leg: { flexDirection: 'row', alignItems: 'flex-start', gap: art.card.gap },
  every: { paddingHorizontal: art.card.pad, paddingTop: art.card.gap, paddingBottom: art.card.pad, gap: art.card.pad },
  move: { flexDirection: 'row', alignItems: 'flex-start', gap: art.card.pad },
});
