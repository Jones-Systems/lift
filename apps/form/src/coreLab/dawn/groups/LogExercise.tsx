import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View, type ScrollView } from 'react-native';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import type { FigureMovement } from '../../../features/shared/illustration';
import { displayLoad, kgFromDisplay, loadLabel } from '../../../features/training/model';
import { usePressGuard } from '../../usePressGuard';
import { voice, Words } from './lettering';
import { crew } from './crew.tokens';
import { logArt as art } from './log.tokens';
import { LogSets, LogStepper, type LogSet } from './LogParts';
import { trimmed, type Room, type SharedWorkout, type Unit } from './model';
import type { Common } from './shared';
import { audienceName, ShareAudience } from './ShareAudience';
import { ShareFrame, useSharePage } from './ShareFrame';
import { ShareSeen, ShareToggle, ShareWords } from './ShareParts';
import type { ShareChoice } from './ShareWorkout';
import { WorkoutLane } from './WorkoutLane';
import { WorkoutMark } from './WorkoutMarks';
import { WorkoutSingle } from './WorkoutSingle';

export type LogExerciseProps = Common & {
  rooms: Room[]; from?: string; unit: Unit; back(): void; save(workout: SharedWorkout, choice: ShareChoice): void;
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

export function LogExercise({ theme, rooms, from, unit, back, save }: LogExerciseProps) {
  const { inset, height, large, short } = useSharePage();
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
  const [chosen, choose] = useState<string[]>([]);
  const [weights, setWeights] = useState(false);
  const [note, setNote] = useState('');
  // Brings a mark that was only peeking in from the side all the way into view.
  useEffect(() => { lane.current?.scrollTo({ x: Math.max(0, (places.current[exercise.id] ?? 0) - art.peek), animated: true }); }, [exercise.id]);
  const at = Math.min(picked, sets.length - 1);
  const current = sets[at];
  const weighted = sets.some(set => set.kg > 0);
  const sharing = chosen.length > 0;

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
    save(draft, { rooms: chosen, weights: weights && weighted, minutes: false, note: sharing && note.trim() ? note.trim() : undefined });
  };
  // One set is lit while logging. The card they would see shows the whole exercise.
  const rays = useMemo(() => sets.map((set, i) => ({ key: set.id, reps: set.reps, lit: sharing || i === at })), [sets, at, sharing]);
  const fan = short ? art.fan.short : height < 780 ? art.fan.middle : art.fan.tall;

  return (
    <ShareFrame theme={theme} testID="log" back={back} backLabel={rooms.find(room => room.group.id === from)?.group.title ?? 'Back'} title="Log an exercise" bar={short}
      button={sharing ? `Save and share with ${audienceName(rooms, chosen)}` : 'Save just for me'} buttonText={sharing && short ? `Share with ${audienceName(rooms, chosen)}` : undefined}
      icon={sharing ? undefined : 'lock'} onPress={confirm}
      note={short ? undefined : sharing ? 'Saved to your own history too.' : 'Saved to your own history only.'}>
      <WorkoutLane ref={lane} color={theme.paper} accessibilityRole="radiogroup" accessibilityLabel="Exercise"
        style={{ marginHorizontal: -inset }} contentContainerStyle={[styles.marks, { paddingHorizontal: inset }]}>
        {exercises.map(item => (
          <View key={item.id} onLayout={event => { places.current[item.id] = event.nativeEvent.layout.x; }}>
            <WorkoutMark theme={theme} name={item.name} movement={item.movement} size={short ? art.markShort : art.mark} selected={item.id === exercise.id} onPress={() => pick(item)} />
          </View>
        ))}
      </WorkoutLane>
      <View>
        <View style={[styles.fan, sharing ? styles.preview : styles.alone, sharing && { backgroundColor: theme.card }]}>
          <WorkoutSingle theme={theme} workout={trimmed(draft, { weights: weights && weighted, minutes: false })} rays={rays} height={fan} arriving
            beat={`${exercise.id}-${sets.length}`} reps={2} numbers={voice(theme, 'strong')} bare={!sharing} />
        </View>
        {sharing && <ShareSeen theme={theme} />}
      </View>
      <LogSets theme={theme} sets={sets} selected={at} unit={unit} select={select} add={add} remove={remove} />
      <View style={styles.steppers}>
        <LogStepper theme={theme} wide={large} name="reps" value={`${current.reps} ${current.reps === 1 ? 'rep' : 'reps'}`} amount={current.reps}
          less={current.reps > 1 ? () => changeReps(-1) : undefined} more={() => changeReps(1)} />
        <LogStepper theme={theme} wide={large} name="weight" value={current.kg > 0 ? loadLabel(current.kg, unit) : 'bodyweight'} amount={current.kg}
          less={current.kg > 0 ? () => changeLoad(-1) : undefined} more={() => changeLoad(1)} />
      </View>
      <View style={styles.who}>
        <View style={styles.ask}>
          <Words theme={theme} role="strong">Who sees it?</Words>
          {sharing && weighted && <ShareToggle theme={theme} small label="Weights" spoken="Show the weights" on={weights} change={setWeights} />}
        </View>
        <ShareAudience theme={theme} rooms={rooms} from={from} chosen={chosen} choose={choose} inset={inset} />
        <Words theme={theme} role="note" color={theme.muted} style={styles.later}>{!sharing ? 'Nobody else sees it.' : short ? 'It’s saved to your own history too. People who join later can see it.' : 'People who join later can see it too.'}</Words>
      </View>
      {sharing && <ShareWords theme={theme} value={note} change={setNote} />}
    </ShareFrame>
  );
}

const styles = StyleSheet.create({
  marks: { gap: art.marksGap, paddingTop: art.marksTop },
  // The outline is always there, so nothing moves by a hair when it starts to show.
  fan: { borderRadius: art.fan.radius, borderWidth: art.fan.edge, overflow: 'hidden' },
  alone: { borderColor: v3.color.transparent },
  preview: { borderStyle: 'dashed', borderColor: crew.color.ownLine },
  steppers: { flexDirection: 'row', flexWrap: 'wrap', gap: art.gap },
  who: { gap: art.close },
  ask: { minHeight: art.ask, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', alignContent: 'center', justifyContent: 'space-between' },
  later: { marginTop: art.close },
});
