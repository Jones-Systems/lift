// The score: a workout written like music. Each exercise is a stem, each set a dot on it, first set at the foot. It
// looks the same on every screen, so it only has to be learned once. Without `done` it is simply the written workout;
// with `done`, finished sets are large and dark and the rest are small and pale.
import { memo } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Reanimated from 'react-native-reanimated';
import { exercise, plural } from '../session/catalog';
import type { Spot } from '../session/model';
import { useStage } from '../session/stage';
import { Dot } from './dots';
import { Glide, outCurve } from './motion';
import { SCORE, SCORE_PAINT, type ScoreSize } from './score.tokens';
import { G, M, R, SIZE, TYPE } from './tokens';
import { Tap, Txt } from './ui';

export type ScoreMove = { exercise: string; sets: readonly unknown[] };
export type ScoreProps = {
  moves: readonly ScoreMove[];
  /** Whether a set has been done. Leave it out for a workout that has not started. */
  done?: (move: number, set: number) => boolean;
  /** Where the red dot sits. It glides there when this changes. */
  current?: Spot | null;
  /** Show short exercise names under the stems. */
  labels?: boolean;
  size?: ScoreSize;
  /** Makes each stem a button; it gives back that exercise's first open set. */
  onPick?: (spot: Spot) => void;
  /** Play the arrival: stems grow and dots swell, outward from `origin` (an exercise and a set). */
  enter?: boolean;
  tone?: 'white' | 'red';
  origin?: readonly [number, number];
  /** Room to fill, the page width by default. */
  width?: number;
  style?: StyleProp<ViewStyle>;
};

export type ScoreLayout = {
  width: number; height: number; column: number; perLine: number;
  /** Centre of a set's dot. */
  at: (spot: Spot) => { x: number; y: number };
  /** Foot of an exercise's stem. */
  foot: (move: number) => { x: number; y: number };
};
/** Works out where every dot goes. Long workouts and large text run on to another line, as music does. */
export function scoreLayout(moves: readonly ScoreMove[], { size, labels, width, fontScale }: { size: ScoreSize; labels: boolean; width: number; fontScale: number }): ScoreLayout {
  const spec = SCORE[size];
  const longest = labels ? Math.max(1, ...moves.map((move) => exercise(move.exercise).short.length)) : 0;
  const least = Math.max(spec.now, longest * SCORE.letter * fontScale + (labels ? SCORE.labelRoom : 0));
  const perLine = Math.max(1, Math.min(moves.length || 1, Math.floor(width / least)));
  const column = labels ? Math.min(width / perLine, Math.max(least, spec.column * SCORE.spread)) : Math.min(width / perLine, spec.column);
  const label = labels ? spec.labelGap + TYPE.small.line * fontScale : 0;
  const lines = Array.from({ length: Math.ceil(moves.length / perLine) }, (_, line) => (
    Math.max(1, ...moves.slice(line * perLine, (line + 1) * perLine).map((move) => move.sets.length)) - 1) * spec.pitch + spec.now);
  const tops = lines.map((_, line) => lines.slice(0, line).reduce((sum, tall) => sum + tall + label + spec.lineGap, 0));
  const foot = (move: number) => {
    const line = Math.floor(move / perLine);
    return { x: (move % perLine) * column + spec.now / 2, y: (tops[line] ?? 0) + (lines[line] ?? spec.now) - spec.now / 2 };
  };
  return {
    width: column * perLine, column, perLine, foot,
    height: (tops[tops.length - 1] ?? 0) + (lines[lines.length - 1] ?? 0) + label,
    at: ({ move, set }) => ({ x: foot(move).x, y: foot(move).y - set * spec.pitch }),
  };
}

export function Score({ moves, done, current = null, labels = false, size = 'large', onPick, enter, tone = 'white', origin = [0, 0], width, style }: ScoreProps) {
  const stage = useStage();
  const spec = SCORE[size];
  const paint = SCORE_PAINT[tone];
  const room = width ?? stage.width - G.gutter * 2;
  const layout = scoreLayout(moves, { size, labels, width: room, fontScale: stage.fontScale });
  const now = current ? layout.at(current) : null;
  const spoken = moves.map((move, index) => describe(move, index, done)).join('. ');
  return (
    <View style={[{ width: layout.width, height: layout.height }, style]} accessible={!onPick} accessibilityRole={onPick ? undefined : 'image'} accessibilityLabel={onPick ? undefined : spoken}>
      {moves.map((move, index) => {
        const foot = layout.foot(index);
        const tall = (move.sets.length - 1) * spec.pitch;
        const here = current?.move === index;
        const beat = (set: number) => Math.round(Math.hypot(index - origin[0], set - origin[1]) * M.waveStep * 2);
        return (
          <View key={index} pointerEvents="none" style={StyleSheet.absoluteFill}>
            {tall > 0 ? <Stem x={foot.x - spec.stem / 2} y={foot.y - tall} tall={tall} wide={spec.stem} color={paint.stem} delay={beat(0)} enter={enter} /> : null}
            {move.sets.map((_, set) => {
              const filled = done ? done(index, set) : true;
              return <Dot key={set} size={spec.dot} scale={filled ? 1 : SCORE.todo} color={filled ? paint.done : paint.todo} enter={enter} delay={beat(set)}
                style={[s.dot, { left: foot.x - spec.dot / 2, top: foot.y - set * spec.pitch - spec.dot / 2 }]} />;
            })}
            {labels ? <Txt as={here ? 'smallStrong' : 'small'} color={here || !done ? paint.name : paint.quiet} numberOfLines={1}
              style={[s.label, { left: foot.x - spec.dot / 2, top: foot.y + spec.now / 2 + spec.labelGap }]}>{exercise(move.exercise).short}</Txt> : null}
          </View>
        );
      })}
      {now ? <Glide x={now.x - spec.now / 2} y={now.y - spec.now / 2} style={s.now}><Dot size={spec.now} color={paint.now} enter={enter} delay={M.swell} /></Glide> : null}
      {onPick ? moves.map((move, index) => {
        const foot = layout.foot(index);
        const tall = Math.max(SIZE.target, (move.sets.length - 1) * spec.pitch + spec.now + (labels ? spec.labelGap + TYPE.small.line * stage.fontScale : 0));
        const open = done ? move.sets.findIndex((_, set) => !done(index, set)) : 0;
        return (
          <Tap key={index} accessibilityLabel={describe(move, index, done)} accessibilityState={{ selected: current?.move === index }} onPress={() => onPick({ move: index, set: Math.max(0, open) })}
            hold={[s.pick, { left: foot.x - spec.dot / 2, top: foot.y - (move.sets.length - 1) * spec.pitch - spec.now / 2, width: Math.max(SIZE.target, layout.column) }]} style={{ height: tall }}>{null}</Tap>
        );
      }) : null}
    </View>
  );
}

function describe(move: ScoreMove, index: number, done?: ScoreProps['done']) {
  const count = done ? move.sets.filter((_, set) => done(index, set)).length : 0;
  return `${exercise(move.exercise).name}, ${done ? `${count} of ${plural(move.sets.length, 'set')} done` : plural(move.sets.length, 'set')}`;
}

/** Grows up from the foot, the way a note is drawn. */
const Stem = memo(function Stem({ x, y, tall, wide, color, delay, enter }: { x: number; y: number; tall: number; wide: number; color: string; delay: number; enter?: boolean }) {
  const { reduceMotion } = useStage();
  return (
    <Reanimated.View style={[s.stem, { left: x, top: y, width: wide, height: tall, backgroundColor: color }, !reduceMotion && enter && {
      animationName: { from: { transform: [{ translateY: tall / 2 }, { scaleY: 0 }] }, to: { transform: [{ translateY: 0 }, { scaleY: 1 }] } },
      animationDuration: SCORE.stemGrow, animationDelay: delay, animationTimingFunction: outCurve, animationFillMode: 'backwards',
    }]} />
  );
});

const s = StyleSheet.create({
  dot: { position: 'absolute' },
  stem: { position: 'absolute', borderRadius: R.full },
  label: { position: 'absolute' },
  now: { position: 'absolute', left: 0, top: 0 },
  pick: { position: 'absolute' },
});
