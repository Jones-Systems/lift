import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import type { Entry, Profile } from '../contract';
import { laneFor, p, Txt, useLarge } from './kit';
import { plural, weightWord, type PaceMove } from './model';
import { run, useSeen, useStill } from './motion';
import { MovePicture } from './readyMoves';
import { r } from './recap.tokens';

const and = (words: readonly string[]) => words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;

/** "8, 8 and 10 reps, bodyweight", or "8 reps with 15 lb and 6 reps with 20 lb" when the weight changed. */
function doneWords(entries: readonly Entry[], unit: Profile['unit']) {
  if (entries.every(entry => entry.kg === entries[0].kg)) {
    const last = entries[entries.length - 1];
    const reps = plural(last.reps, 'rep');
    const words = entries.length > 1 && entries.every(entry => entry.reps === last.reps) ? `${entries.length} sets of ${reps}`
      : and(entries.map(entry => entry === last ? reps : String(entry.reps)));
    return `${words}, ${weightWord(last.kg, unit)}`;
  }
  return and(entries.map(entry => `${plural(entry.reps, 'rep')} ${entry.kg ? `with ${weightWord(entry.kg, unit)}` : 'without weight'}`));
}

/** One set on the line: as long as its reps, drawn from its start when its turn comes. */
function Stretch({ width, color, play, delay, duration }: { width: number; color: string; play: boolean; delay: number; duration: number }) {
  const still = useStill();
  const drawn = useSharedValue(play && !still ? 0 : 1);
  useEffect(() => {
    drawn.value = still || !play ? 1 : withDelay(delay, withTiming(1, run(duration, Easing.linear)));
    return () => cancelAnimation(drawn);
  }, [delay, drawn, duration, play, still]);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateX: (drawn.value - 1) * (width + 1) }] }));
  return (
    <View style={[s.stretch, { width }]}><Animated.View style={[StyleSheet.absoluteFill, s.fill, { backgroundColor: color }, motion]} /></View>
  );
}

/** One exercise: its picture, what was done, and a line with a stretch for each set. All lines share one scale. */
function Row({ move, mine, unit, most, after, roomy, fresh }: {
  move: PaceMove; mine: readonly Entry[]; unit: Profile['unit']; most: number; /** Reps drawn before this exercise, so the lines follow one another. */ after: number; roomy: boolean; fresh: boolean;
}) {
  const large = useLarge();
  const { ref, seen } = useSeen();
  const [room, setRoom] = useState(0);
  const each = Math.max(0, room - (mine.length - 1) * r.line.gap) / Math.max(1, most);
  let before = 0;
  return (
    <View ref={ref} collapsable={false} style={s.row}>
      {!large && <MovePicture move={move} kg={Math.max(...mine.map(entry => entry.kg))} size={roomy ? r.line.thumbRoomy : r.line.thumb} />}
      <View style={s.words}>
        <Txt role={roomy && !large ? 'title' : 'strong'} header={false}>{move.name}</Txt>
        <Txt role={roomy && !large ? 'body' : 'detail'} color={p.theme.muted}>{doneWords(mine, unit)}</Txt>
        <View style={s.line} onLayout={event => setRoom(event.nativeEvent.layout.width)}>
          {room > 0 && (seen || !fresh) && mine.map((entry, i) => {
            const delay = r.line.wait + (after + before) * r.line.reps;
            before += entry.reps;
            return <Stretch key={i} width={Math.max(r.line.high, entry.reps * each)} color={laneFor(move, r.marks).fill} play={fresh} delay={delay} duration={entry.reps * r.line.reps} />;
          })}
        </View>
      </View>
    </View>
  );
}

/** What was done, one exercise after another. */
export function SetList({ moves, entries, unit, roomy = false, fresh = false }: { moves: readonly PaceMove[]; entries: readonly Entry[]; unit: Profile['unit']; /** Few exercises, so each has more room. */ roomy?: boolean; /** The workout was finished just now, so the lines draw themselves. */ fresh?: boolean }) {
  const rows = moves.map(move => ({ move, mine: entries.filter(entry => entry.moveId === move.id) })).filter(row => row.mine.length)
    .map(row => ({ ...row, reps: row.mine.reduce((sum, entry) => sum + entry.reps, 0) }));
  const most = Math.max(1, ...rows.map(row => row.reps));
  let after = 0;
  return (
    <View style={s.list}>
      {rows.map(({ move, mine, reps }) => {
        const before = after;
        after += reps;
        return <Row key={move.id} move={move} mine={mine} unit={unit} most={most} after={before} roomy={roomy} fresh={fresh} />;
      })}
    </View>
  );
}

const s = StyleSheet.create({
  list: { gap: p.space.ml },
  row: { flexDirection: 'row', alignItems: 'center', gap: p.space.m },
  words: { flex: 1 },
  line: { flexDirection: 'row', gap: r.line.gap, height: r.line.high, marginTop: p.space.s },
  stretch: { height: r.line.high, borderRadius: r.line.high, overflow: 'hidden' },
  fill: { borderRadius: r.line.high },
});
