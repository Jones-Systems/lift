import { memo } from 'react';
import { Image, View, type StyleProp, type ViewStyle } from 'react-native';
import { workoutGrip } from '../../../athlete/grip';
import { fit, FRAMES } from '../../../athlete3d/frames';
import { moveFor, type MoveId } from '../../../athlete3d/moves';
import type { FigureMovement } from '../../../../features/shared/illustration';
import { STILLS } from './stills';
import { figure } from './tokens';

/** Anything that names an exercise: a whole `Move`, or just its movement. 'cheer' is the end of a workout, 'chair' is sitting down and standing up. */
export type Demo = { movement: FigureMovement | 'cheer' | 'breathe' | 'chair'; id?: string; name?: string; kg?: number };

/** Which movement shows this exercise, or null when it has none. */
export const turnsOf = (move: Demo, kg = move.kg): MoveId | null =>
  moveFor(move.movement, move.movement === 'squat' && workoutGrip('squat', move.id ?? '', move.name ?? '', kg ?? 1) === 'goblet');

/** The still at the exact size and place of the live person in a box of this size. */
export function StillInPlace({ id, width, height }: { id: MoveId; width: number; height: number }) {
  const live = fit(FRAMES[id], width, height), still = fit(FRAMES[id], 1, 1), size = live.metre / still.metre;
  return <Image accessible={false} aria-hidden source={STILLS[id]} resizeMode="contain" style={{ position: 'absolute', width: size, height: size, left: (width - size) / 2, top: live.floor - still.floor * size }} />;
}

/**
 * A picture of an exercise in the pose that explains it best, on a clear ground. It is decoration: the words beside it name
 * the exercise. People keep one scale from row to row, and whoever crouches or lies is centred.
 */
export const Still = memo(function Still({ move, size, height = size, style }: { move: Demo; size: number; height?: number; style?: StyleProp<ViewStyle> }) {
  const id = turnsOf(move) ?? 'stand', [left, top, right, bottom] = FRAMES[id].box;
  const image = Math.min(size, height) * Math.min(figure.zoom, figure.fill * size / Math.min(size, height) / (right - left), figure.fill * height / Math.min(size, height) / (bottom - top));
  return (
    <View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[{ width: size, height, overflow: 'hidden' }, style]}>
      <Image accessible={false} source={STILLS[id]} resizeMode="contain" style={{ position: 'absolute', width: image, height: image, left: size / 2 - (left + right) / 2 * image, top: height / 2 - (top + bottom) / 2 * image }} />
    </View>
  );
});
