// What a shared workout looks like: its name, a person for each movement with the reps under them, and every set on demand.
import { useContext, useEffect, useRef, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import { Body3D, bodyStill } from './figure';
import { look, type Tone } from './look.tokens';
import { loadText, setCount, type SharedMove, type SharedWorkout } from './model';
import { Settle } from './motion';
import { Reach, styles as p, T, TextLink, useRoomy } from './parts';
import type { Theme } from '../../contract';
import { displayLoad, loadLabel } from '../../../features/training/model';

const { s, r, size, color: c } = look;
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
export const workoutLine = (workout: SharedWorkout) => [
  workout.minutes && `${workout.minutes} min`, workout.moves.length > 1 && plural(workout.moves.length, 'exercise'), plural(setCount(workout), 'set'),
  !workout.weights && workout.moves.some(move => move.weighted) && 'weights\u00a0private',
].filter(Boolean).join(' · ');

/** "15 lb", "bodyweight", or the honest answer that it was kept private. Different loads are listed set by set. */
export function loadsOf(workout: SharedWorkout, move: SharedMove) {
  const all = move.sets.map(set => loadText(workout, move, set));
  const each = all.every(text => text === all[0]) ? all[0] : all.join(', ');
  return each[0].toUpperCase() + each.slice(1);
}

/** The short answer for a closed card: "45 lb", "45 to 55 lb" or "Bodyweight". Nothing when it was kept private. */
function loadSpan(workout: SharedWorkout, move: SharedMove) {
  if (!move.weighted) return 'Bodyweight';
  if (!workout.weights) return undefined;
  const all = move.sets.map(set => set.kg).filter(kg => kg > 0);
  if (!all.length) return 'Bodyweight';
  const [low, high] = [Math.min(...all), Math.max(...all)];
  return low === high ? loadLabel(low, workout.unit) : `${displayLoad(low, workout.unit)} to ${loadLabel(high, workout.unit)}`;
}
const evenly = (move: SharedMove) => move.sets.every(set => set.reps === move.sets[0].reps);
const repsOf = (move: SharedMove) => move.sets.length > 3 && evenly(move) ? `${move.sets.length} × ${move.sets[0].reps}` : move.sets.map(set => set.reps).join(', ');
const spelled = (move: SharedMove) => evenly(move) ? `${plural(move.sets.length, 'set')} of ${move.sets[0].reps}` : `${move.sets.map(set => set.reps).join(', ')} reps`;
/** What fits a closed card. The rest is one tap away. */
const atFirst = 3;
/** The first few movements with the reps of every set. A person stands beside each one that has a picture. */
function Moves({ theme, workout, back }: { theme: Theme; workout: SharedWorkout; back: string }) {
  const { large, width } = useRoomy();
  const moves = workout.moves.slice(0, atFirst);
  const rows = large || moves.length < 2 || moves.some(move => !move.body);
  const picture = (move: SharedMove) => move.body && (
    <View style={[styles.tile, rows && styles.tileFixed, { backgroundColor: back }]}><Image source={bodyStill[move.body]} style={styles.picture} resizeMode="contain" accessible={false} /></View>
  );
  return (
    <View style={rows ? styles.rows : styles.moves}>
      {moves.map(move => {
        const load = loadSpan(workout, move);
        const label = [move.name, spelled(move), load].filter(Boolean).join(', ');
        return rows ? (
          <View key={move.id} style={styles.line} accessible accessibilityLabel={label}>
            {picture(move)}
            <View style={p.fill}>
              {move.name !== workout.title && <T theme={theme} role="strong">{move.name}</T>}
              <T theme={theme} role="note">{spelled(move)}{load ? ` · ${load}` : ''}</T>
            </View>
          </View>
        ) : (
          <View key={move.id} style={styles.move} accessible accessibilityLabel={label}>
            {picture(move)}
            <View>
              <T theme={theme} role="strong">{repsOf(move)}</T>
              <T theme={theme} role="small" soft>{move.name}</T>
              {!!load && (move.weighted || width >= 365) && <T theme={theme} role="small" soft>{load}</T>}
            </View>
          </View>
        );
      })}
    </View>
  );
}

function Detail({ theme, workout, move, tone, logToo, moving, play }: {
  theme: Theme; workout: SharedWorkout; move: SharedMove; tone: Tone; logToo?(move: SharedMove): void; moving: boolean; play(): void;
}) {
  const reach = useContext(Reach);
  const all = useRef<View>(null);
  // The whole person comes into sight, feet and all.
  useEffect(() => {
    if (!moving) return;
    const frame = requestAnimationFrame(() => { if (all.current) reach(all.current); });
    return () => cancelAnimationFrame(frame);
  }, [moving, reach]);
  return (
    <View ref={all} collapsable={false}>
      <View style={styles.detail}>
        {move.body && !moving && (
          <PressFeedback accessibilityLabel={`Show how a ${move.name.toLowerCase()} moves`} onPress={play} style={[styles.still, { backgroundColor: tone.wash }]}>
            <Image source={bodyStill[move.body]} style={styles.picture} resizeMode="contain" accessible={false} />
          </PressFeedback>
        )}
        <View style={p.fill}>
          <T theme={theme} role="strong">{move.name}</T>
          <T theme={theme} role="note">{spelled(move)}</T>
          <T theme={theme} role="note" soft>{loadsOf(workout, move)}</T>
        </View>
      </View>
      {move.body && moving && (
        <Settle from={10} style={[styles.stage, { backgroundColor: tone.wash }]}>
          <Body3D move={move.body} height={size.bodyShort} playing turnable tone={{ back: tone.wash, floor: tone.pale }} label={`A person doing a ${move.name.toLowerCase()}. Drag to turn.`} />
        </Settle>
      )}
      <View style={styles.links}>
        {logToo && <TextLink theme={theme} icon="plus" label={`Log ${move.name} for yourself`} text="I did this too" onPress={() => logToo(move)} />}
        {move.body && <TextLink theme={theme} label={moving ? `Hide how a ${move.name.toLowerCase()} moves` : `See how a ${move.name.toLowerCase()} moves`} text={moving ? 'Hide' : 'See it move'} onPress={play} color={theme.muted} />}
      </View>
    </View>
  );
}

export function WorkoutCard({ theme, workout, tone, own = false, open = false, opened, logToo }: {
  theme: Theme; workout: SharedWorkout; tone: Tone; own?: boolean; open?: boolean; opened?(open: boolean): void; logToo?(move: SharedMove): void;
}) {
  const [shown, show] = useState(open);
  const [moving, setMoving] = useState<string>();
  const back = own ? c.card : tone.wash;
  const count = workout.moves.length;
  return (
    <View style={[styles.card, { backgroundColor: own ? c.ownPale : c.card }, !own && { boxShadow: look.shadow }]}>
      <View>
        <T theme={theme} role="head">{workout.title}</T>
        <T theme={theme} role="note" soft>{workoutLine(workout)}</T>
      </View>
      {!shown && <Moves theme={theme} workout={workout} back={back} />}
      {shown && workout.moves.map((move, i) => (
        <Settle key={move.id} index={i} from={10}><Detail theme={theme} workout={workout} move={move} tone={tone} logToo={logToo} moving={moving === move.id} play={() => setMoving(moving === move.id ? undefined : move.id)} /></Settle>
      ))}
      <TextLink theme={theme} label={shown ? 'Show less' : 'See every set'} text={shown || count <= atFirst ? undefined : `See all ${count} exercises`} trail={shown ? 'chevron-up' : 'chevron-down'} onPress={() => { show(!shown); opened?.(!shown); }} style={styles.more} color={own ? c.own : undefined} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: r.card, paddingHorizontal: s.x16, paddingTop: s.x14, paddingBottom: s.x4, gap: s.x10 },
  moves: { flexDirection: 'row', gap: s.x10 },
  rows: { gap: s.x10 },
  move: { flex: 1, minWidth: 0, maxWidth: size.option, gap: s.x4 },
  line: { flexDirection: 'row', alignItems: 'center', gap: s.x12 },
  tile: { height: size.still, borderRadius: r.bubble, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  tileFixed: { width: size.still },
  detail: { flexDirection: 'row', gap: s.x12, alignItems: 'flex-start' },
  still: { width: size.still, height: size.still, borderRadius: r.bubble, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  stage: { borderRadius: r.bubble, overflow: 'hidden', marginTop: s.x8 },
  links: { flexDirection: 'row', flexWrap: 'wrap', columnGap: s.x18 },
  picture: { width: size.still, height: size.still },
  more: { marginTop: -s.x6 },
});
