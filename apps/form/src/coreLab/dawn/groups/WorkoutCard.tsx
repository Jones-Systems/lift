// What a shared workout looks like: its name, one column for each set with the reps above it, and every set on demand.
import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import { Body3D, bodyStill } from './figure';
import { look, type Tone } from './look.tokens';
import { loadText, setCount, type SharedMove, type SharedWorkout } from './model';
import { Grow, Settle } from './motion';
import { styles as p, T, TextLink, useRoomy } from './parts';
import type { Theme } from '../../contract';
import { useStudioFontScale } from '../../typeScale';

const { s, r, size, color: c } = look;
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
export const workoutLine = (workout: SharedWorkout) => [
  workout.minutes && `${workout.minutes} min`, workout.moves.length > 1 && plural(workout.moves.length, 'exercise'), plural(setCount(workout), 'set'),
].filter(Boolean).join(' · ');

/** "15 lb", "bodyweight", or the honest answer that it was kept private. Different loads are listed set by set. */
export function loadsOf(workout: SharedWorkout, move: SharedMove) {
  const all = move.sets.map(set => loadText(workout, move, set));
  const each = all.every(text => text === all[0]) ? all[0] : all.join(', ');
  return each[0].toUpperCase() + each.slice(1);
}

/** Reps, one column for each set, gathered by exercise. */
/** What fits a closed card. The rest is one tap away. */
const atFirst = 3;
function Sets({ theme, workout, color, live, still }: { theme: Theme; workout: SharedWorkout; color: string; live: boolean; still: boolean }) {
  const moves = workout.moves.slice(0, atFirst);
  const most = Math.max(...moves.flatMap(m => m.sets.map(set => set.reps)), 1);
  const { width, large } = useRoomy();
  const narrow = width < 365;
  const slim = narrow || moves.reduce((n, m) => n + m.sets.length, 0) > 8;
  // Names under the columns get room to stay whole when a person reads larger text.
  const text = Math.max(1, useStudioFontScale());
  let order = 0;
  return (
    <View style={[styles.chart, large && styles.wraps]}>
      {moves.map(move => ({ move, bars: move.sets.length * ((slim ? size.columnSlim : size.column) + size.columnGap) })).map(({ move, bars }) => (
        <View key={move.id} style={[styles.group, { minWidth: bars, maxWidth: Math.max((narrow ? size.groupSlim : size.groupMin) * text, bars) }]} accessible accessibilityLabel={`${move.name}: ${move.sets.map(set => set.reps).join(', ')} reps`}>
          <View style={styles.columns}>
            {move.sets.map((set, i) => (
              <Grow key={i} still={still} index={live ? 0 : order++} share={0.32 + 0.68 * set.reps / most} height={size.chart} width={slim ? size.columnSlim : size.column} color={color}>
                <T theme={theme} role="note" style={styles.reps}>{set.reps}</T>
              </Grow>
            ))}
          </View>
          {workout.moves.length > 1 && <T theme={theme} role="small" soft>{move.name}</T>}
        </View>
      ))}
    </View>
  );
}

const repsOf = (move: SharedMove) => move.sets.length > 3 && move.sets.every(set => set.reps === move.sets[0].reps)
  ? `${move.sets.length} × ${move.sets[0].reps}` : move.sets.map(set => set.reps).join(', ');
/** The first few movements, each as a person doing it, with the reps of every set. */
function Moves({ theme, workout, back }: { theme: Theme; workout: SharedWorkout; back: string }) {
  const { large } = useRoomy();
  return (
    <View style={[styles.moves, large && styles.stacked]}>
      {workout.moves.slice(0, atFirst).map(move => (
        <View key={move.id} style={large ? styles.line : styles.move} accessible accessibilityLabel={`${move.name}: ${move.sets.map(set => set.reps).join(', ')} reps`}>
          <View style={[styles.tile, large && styles.tileFixed, { backgroundColor: back }]}>
            {move.body && <Image source={bodyStill[move.body]} style={styles.picture} resizeMode="contain" accessible={false} />}
          </View>
          <View style={large && p.fill}>
            <T theme={theme} role="strong">{repsOf(move)}</T>
            <T theme={theme} role="small" soft>{move.name}</T>
          </View>
        </View>
      ))}
    </View>
  );
}

function Detail({ theme, workout, move, tone, logToo, moving, play }: {
  theme: Theme; workout: SharedWorkout; move: SharedMove; tone: Tone; logToo?(move: SharedMove): void; moving: boolean; play(): void;
}) {
  const same = move.sets.every(set => set.reps === move.sets[0].reps);
  return (
    <View>
      <View style={styles.detail}>
        {move.body && !moving && (
          <PressFeedback accessibilityLabel={`Show how a ${move.name.toLowerCase()} moves`} onPress={play} style={[styles.still, { backgroundColor: tone.wash }]}>
            <Image source={bodyStill[move.body]} style={styles.picture} resizeMode="contain" accessible={false} />
          </PressFeedback>
        )}
        <View style={p.fill}>
          <T theme={theme} role="strong">{move.name}</T>
          <T theme={theme} role="note">{same ? `${plural(move.sets.length, 'set')} of ${move.sets[0].reps}` : `${move.sets.map(set => set.reps).join(', ')} reps`}</T>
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

export function WorkoutCard({ theme, workout, tone, own = false, open = false, live = false, still = false, opened, logToo }: {
  theme: Theme; workout: SharedWorkout; tone: Tone; own?: boolean; open?: boolean;
  /** Still being put together, so columns follow the numbers at once. */
  live?: boolean;
  /** Seen before, so nothing grows again. */
  still?: boolean; opened?(open: boolean): void; logToo?(move: SharedMove): void;
}) {
  const [shown, show] = useState(open);
  const [moving, setMoving] = useState<string>();
  const ink = own ? c.own : tone.mid;
  const single = workout.moves.length === 1 ? workout.moves[0] : undefined;
  const back = own ? c.card : tone.wash;
  const count = workout.moves.length;
  return (
    <View style={[styles.card, { backgroundColor: own ? c.ownPale : c.card }, !own && { boxShadow: look.shadow }]}>
      <View>
        <T theme={theme} role="head">{workout.title}</T>
        <T theme={theme} role="note" soft>{workoutLine(workout)}</T>
      </View>
      {!shown && (single || workout.moves.some(move => !move.body) ? (
        <View style={styles.single}>
          {single?.body && <View style={[styles.still, { backgroundColor: back }]}><Image source={bodyStill[single.body]} style={styles.picture} resizeMode="contain" accessible={false} /></View>}
          <Sets theme={theme} workout={workout} color={ink} live={live} still={still} />
        </View>
      ) : <Moves theme={theme} workout={workout} back={back} />)}
      {shown && workout.moves.map((move, i) => (
        <Settle key={move.id} index={i} from={10}><Detail theme={theme} workout={workout} move={move} tone={tone} logToo={logToo} moving={moving === move.id} play={() => setMoving(moving === move.id ? undefined : move.id)} /></Settle>
      ))}
      {!live && <TextLink theme={theme} label={shown ? 'Show less' : 'See every set'} text={shown || count <= atFirst ? undefined : `See all ${count} exercises`} trail={shown ? 'chevron-up' : 'chevron-down'} onPress={() => { show(!shown); opened?.(!shown); }} style={styles.more} color={own ? c.own : undefined} />}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: r.card, paddingHorizontal: s.x16, paddingTop: s.x14, paddingBottom: s.x4, gap: s.x10 },
  wraps: { flexWrap: 'wrap' },
  chart: { flex: 1, minWidth: 0, flexDirection: 'row', columnGap: s.x14, rowGap: s.x10 },
  group: { gap: s.x4, flexShrink: 1 },
  columns: { flexDirection: 'row', alignItems: 'flex-end', gap: size.columnGap },
  reps: { textAlign: 'center' },
  moves: { flexDirection: 'row', gap: s.x10 },
  stacked: { flexDirection: 'column' },
  move: { flex: 1, minWidth: 0, maxWidth: size.option, gap: s.x4 },
  line: { flexDirection: 'row', alignItems: 'center', gap: s.x12 },
  tile: { height: size.still, borderRadius: r.bubble, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  tileFixed: { width: size.still },
  single: { flexDirection: 'row', alignItems: 'flex-end', gap: s.x14 },
  detail: { flexDirection: 'row', gap: s.x12, alignItems: 'flex-start' },
  still: { width: size.still, height: size.still, borderRadius: r.bubble, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  stage: { borderRadius: r.bubble, overflow: 'hidden', marginTop: s.x8 },
  links: { flexDirection: 'row', flexWrap: 'wrap', columnGap: s.x18 },
  picture: { width: size.still, height: size.still },
  more: { marginTop: -s.x6 },
});
