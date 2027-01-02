import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View, type ScrollView } from 'react-native';
import type { FigureMovement } from '../../../features/shared/illustration';
import { displayLoad, kgFromDisplay, loadLabel } from '../../../features/training/model';
import { usePressGuard } from '../../usePressGuard';
import { chat } from './chat.tokens';
import { voice, Words } from './lettering';
import { logArt as art } from './log.tokens';
import { LogPost, LogSets, LogStepper, type LogSet } from './LogParts';
import { trimmed, type Room, type SharedWorkout, type Unit } from './model';
import type { Common } from './shared';
import { ShareFrame, useSharePage } from './ShareFrame';
import { ShareSees, ShareToggle } from './ShareParts';
import { wordsLimit, type ShareChoice } from './ShareWorkout';
import { WorkoutLane } from './WorkoutLane';
import { WorkoutMark } from './WorkoutMarks';
import { PostHeading, WorkoutPost } from './WorkoutPost';
import { WorkoutSingle } from './WorkoutSingle';
import { whole } from './ShareAudience';

export type LogExerciseProps = Common & {
  rooms: Room[]; from?: string; unit: Unit;
  /** Opens with the post already being prepared. */
  posting?: boolean; back(): void; save(workout: SharedWorkout, choice: ShareChoice): void;
};

type Exercise = { id: string; name: string; movement: FigureMovement; reps: number; start?: Record<Unit, number> };
// The same names and gentle starting weights as the plan's own exercises.
const exercises: readonly Exercise[] = [
  { id: 'squat', name: 'Squat', movement: 'squat', reps: 8 },
  { id: 'push', name: 'Wall push-up', movement: 'wallpush', reps: 8 },
  { id: 'bridge', name: 'Glute bridge', movement: 'bridge', reps: 10 },
  { id: 'row', name: 'Supported row', movement: 'row', reps: 8, start: { kg: 5, lb: 15 } },
  { id: 'calf', name: 'Calf raise', movement: 'calf', reps: 10 },
  { id: 'curl', name: 'Dumbbell curl', movement: 'curl', reps: 8, start: { kg: 2.5, lb: 10 } },
  { id: 'press', name: 'Floor press', movement: 'press', reps: 8, start: { kg: 2.5, lb: 10 } },
  { id: 'core', name: 'Dead bug', movement: 'deadbug', reps: 6 },
  { id: 'hinge', name: 'Dumbbell hinge', movement: 'hinge', reps: 8, start: { kg: 5, lb: 15 } },
  { id: 'floor', name: 'Push-up', movement: 'push', reps: 6 },
];
const stepOf: Record<Unit, number> = { lb: 5, kg: 2.5 };

/** It is always saved to the person's own history. Posting it in the crew as well is a separate choice, and starts off. */
export function LogExercise({ theme, rooms, from, unit, posting: begun = false, back, save }: LogExerciseProps) {
  const { inset, height, large, short, narrow } = useSharePage();
  const guard = usePressGuard();
  // The tap that opened this page never presses a button on it.
  useState(() => guard.take());
  const serial = useRef(0);
  const lane = useRef<ScrollView>(null);
  const places = useRef<Record<string, number>>({});
  const fresh = (exercise: Exercise, count = 3): LogSet[] => Array.from({ length: count }, () => ({
    id: `set-${++serial.current}`, reps: exercise.reps, kg: exercise.start ? kgFromDisplay(exercise.start[unit], unit) : 0,
  }));
  const [exercise, setExercise] = useState(exercises[0]);
  const [sets, setSets] = useState(() => fresh(exercises[0]));
  const [picked, select] = useState(0);
  const home = rooms.find(room => room.group.id === from) ?? rooms[0];
  const [posting, setPosting] = useState(begun && !!home);
  const [writing, setWriting] = useState(false);
  const [said, setSaid] = useState(0);
  const post = useRef<View>(null);
  const [weights, setWeights] = useState(false);
  const [note, setNote] = useState('');
  // Brings a mark that was only peeking in from the side all the way into view.
  useEffect(() => { lane.current?.scrollTo({ x: Math.max(0, (places.current[exercise.id] ?? 0) - art.peek), animated: true }); }, [exercise.id]);
  const at = Math.min(picked, sets.length - 1);
  const current = sets[at];
  const weighted = sets.some(set => set.kg > 0);

  const pick = (next: Exercise) => { if (next.id !== exercise.id) { setExercise(next); setSets(fresh(next)); select(0); } };
  const changeReps = (by: number) => setSets(all => all.map((set, i) => i === at ? { ...set, reps: Math.max(1, Math.min(99, set.reps + by)) } : set));
  // A new weight carries into the sets after it that still matched, the way the dumbbells in your hands do.
  const changeLoad = (by: number) => setSets(all => {
    const old = all[at].kg;
    const kg = kgFromDisplay(Math.max(0, Math.min(500, displayLoad(old, unit) + by * stepOf[unit])), unit);
    return all.map((set, i) => i === at || (i > at && set.kg === old) ? { ...set, kg } : set);
  });
  const add = () => { setSets(all => [...all, { ...all[all.length - 1], id: `set-${++serial.current}` }]); select(sets.length); };
  const remove = () => { setSets(all => all.filter((_, i) => i !== at)); select(Math.max(0, at - 1)); };
  // Exactly what would be sent, so the preview can never promise something else.
  const draft: SharedWorkout = {
    kind: 'exercise', title: exercise.name, weights, unit,
    moves: [{ id: exercise.id, name: exercise.name, movement: exercise.movement, weighted, sets: sets.map(({ reps, kg }) => ({ reps, kg })) }],
  };
  const confirm = () => {
    if (!guard.take()) return;
    save(draft, { rooms: posting && home ? [home.group.id] : [], weights: weights && weighted, minutes: false, note: posting && note.trim() ? note.trim() : undefined });
  };
  const rays = useMemo(() => sets.map((set, i) => ({ key: set.id, reps: set.reps, lit: i === at })), [sets, at]);
  const place = home?.group.title ?? '';
  const fan = short ? art.fan.short : height < 780 ? art.fan.middle : art.fan.tall;

  return (
    <ShareFrame theme={theme} testID="log" back={back} backLabel={from ? home?.group.title : 'Back'} title="Log an exercise" bar={short}
      button={posting ? `Save and post in ${place}` : 'Save to my history'} text={posting ? `Save and post in ${whole(place)}` : undefined} onPress={confirm} note={posting ? undefined : 'Only you will see it.'}
      words={posting ? { value: note, change: setNote, label: 'Add a few words, if you like', limit: wordsLimit, focus: setWriting, testID: 'log-words' } : undefined}
      sight={{ post, said, show: Number(posting) }}>
      <WorkoutLane ref={lane} color={theme.paper} accessibilityRole="radiogroup" accessibilityLabel="Exercise"
        style={{ marginHorizontal: -inset }} contentContainerStyle={[styles.marks, { paddingHorizontal: inset }]}>
        {exercises.map(item => (
          <View key={item.id} onLayout={event => { places.current[item.id] = event.nativeEvent.layout.x; }}>
            <WorkoutMark theme={theme} name={item.name} movement={item.movement} size={short ? art.markShort : art.mark} selected={item.id === exercise.id} onPress={() => pick(item)} />
          </View>
        ))}
      </WorkoutLane>
      <View style={styles.fan}>
        <WorkoutSingle theme={theme} workout={trimmed(draft, { weights: false, minutes: false })} rays={rays} height={fan} arriving
          beat={`${exercise.id}-${sets.length}`} reps={2} numbers={voice(theme, 'strong')} bare />
      </View>
      <LogSets theme={theme} sets={sets} selected={at} unit={unit} select={select} add={add} remove={remove} />
      <View style={styles.steppers}>
        <LogStepper theme={theme} wide={large} name="reps" value={`${current.reps} ${current.reps === 1 ? 'rep' : 'reps'}`} amount={current.reps}
          less={current.reps > 1 ? () => changeReps(-1) : undefined} more={() => changeReps(1)} />
        <LogStepper theme={theme} wide={large} name="weight" value={current.kg > 0 ? loadLabel(current.kg, unit) : 'bodyweight'} amount={current.kg}
          less={current.kg > 0 ? () => changeLoad(-1) : undefined} more={() => changeLoad(1)} />
      </View>
      <LogPost theme={theme} room={home} on={posting} change={setPosting}>
        {weighted && <ShareToggle theme={theme} label="Weights" spoken="Show the weights" on={weights} change={setWeights} />}
        <ShareSees theme={theme} name={home?.alias} weights={weights} hasWeights={weighted} one />
        <View>
        <PostHeading theme={theme}>How it will look</PostHeading>
        <View ref={post} collapsable={false} style={{ marginHorizontal: (narrow ? chat.gutter.narrow : chat.gutter.wide) - inset }}>
          <WorkoutPost theme={theme} who="You" own when="Not sent yet" workout={trimmed(draft, { weights: weights && weighted, minutes: false })}
            words={note.trim() ? note : undefined} hint={writing ? 'Your words go here' : undefined} said={setSaid} preview arriving />
        </View>
        </View>
      </LogPost>
    </ShareFrame>
  );
}

const styles = StyleSheet.create({
  marks: { gap: art.marksGap, paddingTop: art.marksTop },
  fan: { borderRadius: art.fan.radius, overflow: 'hidden' },
  steppers: { flexDirection: 'row', flexWrap: 'wrap', gap: art.gap },
});
