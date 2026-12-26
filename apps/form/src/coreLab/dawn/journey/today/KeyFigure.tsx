import { PaperFigure, type FigureMovement } from '../../../../features/shared/illustration';
import { MotionProvider } from '../../../../features/shared/motionProvider';
import { PlannedGrip } from '../../../athlete/PlannedGrip';
import type { Move } from '../../../contract';

/** A small still figure in the one pose that says what the movement is. */
export function KeyFigure({ move, movement = move?.movement, size }: { size: number } & ({ move: Move; movement?: undefined } | { move?: undefined; movement: FigureMovement })) {
  return movement && (
    <MotionProvider reduceMotion><PlannedGrip move={move}><PaperFigure movement={movement} size={size} decorative /></PlannedGrip></MotionProvider>
  );
}
