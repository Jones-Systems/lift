import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Icon } from '../../features/shared/icons';
import { PaperFigure } from '../../features/shared/illustration';
import { PlannedGrip } from '../athlete/PlannedGrip';
import type { Move, Profile } from '../contract';
import { laneFor, p, Txt, useLarge } from './kit';
import { moveWords, plural, setWords, weightWord, type PaceMove } from './model';
import { run, Stride, Tap, useStill } from './motion';
import { r } from './ready.tokens';
import { MoveThumb } from './Still';

/** Figures that lie down fill only the lower part of their square. */
export const lying = (move: Pick<Move, 'movement'>) => ['deadbug', 'bridge', 'press', 'push', 'plank'].includes(move.movement);

/** A picture of one exercise, with a weight in the hands only when `kg` asks for one. `demo` shows both ends of the movement in turn. */
export function MovePicture({ move, kg = Math.max(...move.targets.map(set => set.kg)), size, demo }: { move: PaceMove; kg?: number; size: number; on?: boolean; demo?: boolean }) {
  // Someone lying down is drawn at the foot of the square, and comes up to stand level with the words beside them.
  if (!demo) return <View style={lying(move) && { transform: [{ translateY: -size * 0.18 }] }}><MoveThumb movement={move.movement} goblet={move.id === 'goblet' && kg > 0} empty={kg <= 0} size={size} /></View>;
  return <PlannedGrip move={move}><PaperFigure decorative movement={move.movement} size={size} state="demo" /></PlannedGrip>;
}

/** Grows to the height of what is inside it, and shrinks back. What is inside can be pressed at once. */
function Unfold({ open, children }: { open: boolean; children: ReactNode }) {
  const still = useStill();
  const [tall, setTall] = useState(0);
  const [kept, setKept] = useState(open);
  if (open && !kept) setKept(true);
  const at = useSharedValue(open ? 1 : 0);
  useEffect(() => {
    at.value = withTiming(open ? 1 : 0, run(still ? 0 : r.open));
    const timer = open ? undefined : setTimeout(() => setKept(false), still ? 0 : r.open + 40);
    return () => { cancelAnimation(at); clearTimeout(timer); };
  }, [at, open, still]);
  const motion = useAnimatedStyle(() => ({ height: at.value * tall }));
  if (!kept) return null;
  return (
    // Until it has been measured it simply takes its own height.
    <Animated.View style={[s.fold, tall > 0 && motion]}>
      <View style={tall > 0 ? s.inside : undefined} onLayout={event => setTall(Math.ceil(event.nativeEvent.layout.height))}>{children}</View>
    </Animated.View>
  );
}

/** What opens under an exercise: the movement, what to think about, and every set. */
function Inside({ move, unit, done }: { move: PaceMove; unit: Profile['unit']; done: number }) {
  const large = useLarge();
  const { fill } = laneFor(move);
  return (
    <View style={s.open}>
      <View style={[s.about, large && s.stacked]}>
        <View style={[s.show, lying(move) && s.low]}><MovePicture move={move} size={r.row.show} demo /></View>
        <Txt style={!large && s.words}>{move.cue}</Txt>
      </View>
      <View style={s.sets}>
        {move.targets.map((set, i) => (
          <View key={i} accessible accessibilityLabel={`Set ${i + 1}, ${setWords(set, unit)}${i < done ? ', done' : ''}`} style={s.set}>
            <View style={[s.line, { backgroundColor: i < done ? fill : p.theme.line }]} />
            <Txt role="strong">{plural(set.reps, 'rep')}</Txt>
            {move.weighted && <Txt role="small" color={p.theme.muted}>{weightWord(set.kg, unit)}</Txt>}
          </View>
        ))}
      </View>
    </View>
  );
}

/** The exercises of a workout, one under another. Tapping one opens its cue and every set in place, and closes the one before. */
export function ExerciseList({ moves, unit, started = false, done }: { moves: readonly PaceMove[]; unit: Profile['unit']; started?: boolean; done(id: string): number }) {
  const large = useLarge();
  // In an open workout the exercise that is on shows itself. Before one, everything fits on the page and nothing is open.
  const [chosen, choose] = useState(() => started && !large ? moves.find(move => done(move.id) < move.targets.length)?.id : undefined);
  return (
    <View style={s.list} accessibilityLabel="Exercises">
      {moves.map((move, i) => {
        const count = done(move.id);
        const open = move.id === chosen;
        const all = count >= move.targets.length;
        return (
          <Stride key={move.id} index={i} from="right" far={16}>
            <Tap label={`${move.name}, ${moveWords(move, unit)}${count ? `, ${plural(count, 'set')} done` : ''}`} hint={open ? 'Closes it' : 'Shows how it goes and every set'} state={{ expanded: open }}
              feel="selection" give={0.985} onPress={() => choose(open ? undefined : move.id)} testID={`ready-stop-${move.id}`} style={s.row}>
              {!large && <MovePicture move={move} size={r.row.thumb} />}
              <View style={s.words}>
                <Txt role="lead">{move.name}</Txt>
                <Txt role="detail" color={p.theme.muted}>{started && count ? all ? `${plural(count, 'set')} done` : `${count} of ${plural(move.targets.length, 'set')} done` : moveWords(move, unit)}</Txt>
              </View>
              {all && <View style={s.tick}><Icon name="check" size={p.size.iconS - 4} color={p.theme.onAction} /></View>}
              <View style={open && s.turned}><Icon name="chevron-down" size={p.size.iconS + 2} color={p.theme.muted} /></View>
            </Tap>
            <Unfold open={open}><Inside move={move} unit={unit} done={count} /></Unfold>
          </Stride>
        );
      })}
    </View>
  );
}

export { ExerciseList as ExerciseLane, MovePicture as MoveDisc };

const s = StyleSheet.create({
  list: { marginHorizontal: -p.space.s },
  row: { minHeight: r.row.high, flexDirection: 'row', alignItems: 'center', gap: p.space.sm, paddingHorizontal: p.space.s, paddingVertical: p.space.xs },
  words: { flex: 1 },
  turned: { transform: [{ rotate: '180deg' }] },
  tick: { width: r.row.mark, height: r.row.mark, borderRadius: r.row.mark, backgroundColor: p.theme.action, alignItems: 'center', justifyContent: 'center' },
  fold: { overflow: 'hidden' },
  inside: { position: 'absolute', left: 0, right: 0, top: 0 },
  open: { gap: p.space.m, padding: p.space.ml, marginBottom: p.space.m, borderRadius: p.radius.xl, backgroundColor: p.theme.card },
  about: { flexDirection: 'row', alignItems: 'center', gap: p.space.m },
  stacked: { flexDirection: 'column', alignItems: 'flex-start' },
  // The picture has air around the person. Less of it is kept here.
  show: { width: r.row.show, height: r.row.show, margin: -p.space.m },
  low: { height: r.row.show * 0.62, justifyContent: 'flex-end', marginTop: 0, marginRight: 0, overflow: 'hidden' },
  sets: { flexDirection: 'row', flexWrap: 'wrap', columnGap: p.space.m, rowGap: p.space.s },
  set: { flexGrow: 1, flexBasis: 0, minWidth: r.row.set },
  line: { height: r.row.line, borderRadius: r.row.line, marginBottom: p.space.xs },
});
