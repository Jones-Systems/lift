// The track: the whole workout on one line. Exercises are the large marks, their sets the small dots between them, and
// one red dot glides to wherever you are. Every exercise can be tapped to go there.
import { memo, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Reanimated from 'react-native-reanimated';
import { Icon } from '../../features/shared/icons';
import { exercise, type PlannedMove } from '../session/catalog';
import { loggedAt, type Session, type Spot } from '../session/model';
import { useStage } from '../session/stage';
import type { Act } from '../session/useSession';
import { Dot } from './dots';
import { glideCurve } from './motion';
import { G, M, SIZE } from './tokens';
import { Tap, Txt } from './ui';
import { TONE, W, type Tone } from './workout.tokens';

const T = W.track;
export type TrackLayout = {
  width: number; mark: number; markNow: number; dot: number; dotNow: number; here: number;
  marks: { x: number; from: number; to: number }[];
  /** Centre of each set's dot, by exercise and set. */
  dots: number[][];
};

/** Places marks and dots so the line fills the page, and only runs past it when a workout is very long. */
export function trackLayout(moves: readonly PlannedMove[], current: number, room: number, small: boolean): TrackLayout {
  const size = small ? { mark: T.markSmall, markNow: T.markNowSmall, dot: T.dotSmall, dotNow: T.dotNowSmall, here: T.hereSmall }
    : { mark: T.mark, markNow: T.markNow, dot: T.dot, dotNow: T.dotNow, here: T.here };
  let solid = size.here - size.dotNow;
  let shares = 0;
  moves.forEach((move, index) => {
    solid += (index === current ? size.markNow : size.mark) + move.sets.length * (index === current ? size.dotNow : size.dot);
    shares += T.afterMark + (move.sets.length - 1) * T.betweenSets + (index ? T.beforeMark : 0);
  });
  const gap = Math.min(T.gapMax, Math.max(T.gapMin, (room - solid) / Math.max(1, shares)));
  let x = 0;
  const marks: TrackLayout['marks'] = [];
  const dots = moves.map((move, index) => {
    const here = index === current;
    const mark = here ? size.markNow : size.mark;
    const dot = here ? size.dotNow : size.dot;
    if (index) x += gap * T.beforeMark;
    marks.push({ x: x + mark / 2, from: x, to: x });
    x += mark + gap * T.afterMark;
    return move.sets.map((_, set) => {
      if (set) x += gap * T.betweenSets;
      const at = x + dot / 2;
      x += dot;
      return at;
    });
  });
  const width = x + (size.here - size.dotNow) / 2;
  marks.forEach((mark, index) => {
    mark.from = index ? mark.x - size.mark / 2 - (gap * T.beforeMark) / 2 : 0;
    if (index) marks[index - 1].to = mark.from;
  });
  if (marks.length) marks[marks.length - 1].to = Math.max(width, marks[marks.length - 1].from + SIZE.target);
  return { width: Math.max(width, marks[marks.length - 1]?.to ?? 0), marks, dots, ...size };
}

/** Moves along the line whenever its place changes. */
const Along = memo(function Along({ x, size, children, style }: { x: number; size: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { reduceMotion } = useStage();
  return (
    <Reanimated.View pointerEvents="none" style={[s.along, { width: size, height: size, top: (T.height - size) / 2, transform: [{ translateX: x - size / 2 }] }, style,
      !reduceMotion && { transitionProperty: 'transform', transitionDuration: M.glide, transitionTimingFunction: glideCurve }]}>{children}</Reanimated.View>
  );
});

export function useTrackRoom() {
  const { width, compact } = useStage();
  const gutter = compact ? W.gutterSmall : G.gutter;
  return { gutter, room: width - gutter * 2, compact };
}

export function Track({ moves, session, act, tone = 'white', enter }: { moves: readonly PlannedMove[]; session: Session; act: Act; tone?: Tone; enter?: boolean }) {
  const { gutter, room, compact } = useTrackRoom();
  const layout = trackLayout(moves, session.spot.move, room, compact);
  const paint = TONE[tone];
  const go = (spot: Spot) => act({ type: 'jump', spot });
  const line = (
    <View style={{ width: layout.width, height: T.height }}>
      {moves.map((move, index) => move.sets.map((_, set) => {
        const done = loggedAt(session, { move: index, set }) !== null;
        const here = index === session.spot.move;
        return (
          <Along key={`${index}:${set}`} x={layout.dots[index][set]} size={layout.dotNow}>
            <Dot size={layout.dotNow} scale={here || done ? (here ? 1 : layout.dot / layout.dotNow) : layout.dot / layout.dotNow} color={done ? paint.done : paint.step} enter={enter} delay={(index * 2 + set) * M.waveStep} />
          </Along>
        );
      }))}
      {moves.map((move, index) => {
        const count = move.sets.filter((_, set) => loggedAt(session, { move: index, set })).length;
        const done = count === move.sets.length;
        const here = index === session.spot.move;
        const strong = done || here;
        return (
          <Along key={index} x={layout.marks[index].x} size={layout.markNow} style={s.middle}>
            <Dot size={layout.markNow} scale={here ? 1 : layout.mark / layout.markNow} color={strong ? paint.done : paint.todo} enter={enter} delay={index * 2 * M.waveStep} style={s.under} />
            {done ? <View style={s.tick}><Icon name="check" size={SIZE.iconSmall} color={paint.onDone} /></View> : <Txt as={here ? 'strong' : 'smallStrong'} color={strong ? paint.onDone : paint.onTodo} style={s.number} numberOfLines={1}>{index + 1}</Txt>}
          </Along>
        );
      })}
      <Along x={layout.dots[session.spot.move]?.[session.spot.set] ?? 0} size={layout.here}><Dot size={layout.here} color={paint.here} /></Along>
      {moves.map((move, index) => {
        const { from, to } = layout.marks[index];
        const open = move.sets.findIndex((_, set) => !loggedAt(session, { move: index, set }));
        const count = move.sets.filter((_, set) => loggedAt(session, { move: index, set })).length;
        return (
          <Tap key={index} accessibilityLabel={`${exercise(move.exercise).name}, exercise ${index + 1} of ${moves.length}, ${count} of ${move.sets.length} sets done`}
            accessibilityState={{ selected: index === session.spot.move }} onPress={() => go({ move: index, set: Math.max(0, open) })}
            hold={[s.along, { left: from, width: to - from, height: T.height }]} style={{ height: T.height }}>{null}</Tap>
        );
      })}
    </View>
  );
  return layout.width > room + 1
    ? <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.scroll} contentContainerStyle={{ paddingHorizontal: gutter }}>{line}</ScrollView>
    : <View style={{ paddingHorizontal: gutter }}>{line}</View>;
}

const s = StyleSheet.create({
  along: { position: 'absolute', left: 0, top: 0 },
  middle: { alignItems: 'center', justifyContent: 'center' },
  // Placed, so it paints above the dot behind it.
  tick: { position: 'relative' },
  under: { position: 'absolute' },
  number: { position: 'relative' },
  scroll: { flexGrow: 0, height: T.height },
});
