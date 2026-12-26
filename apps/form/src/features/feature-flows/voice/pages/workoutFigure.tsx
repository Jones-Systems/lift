// The paper figure held at the telling moment of a movement (the bottom of a squat, the fold of a hinge), so small
// pictures can be told apart at a glance. A held pose is not motion, so it also stands in for the moving figure
// under Reduce Motion.
import type { ViewStyle } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';
import { PaperFigure, type FigureMovement } from '../../../shared/illustration';
import { MotionProvider } from '../../../shared/motionProvider';
import { workout as w } from './workout.tokens';

export const heldAt = (movement: FigureMovement): number => (movement === 'push' ? w.held.push : movement === 'hinge' ? w.held.hinge : w.held.squat);

type HeldProps = { movement: FigureMovement; size: number; style?: ViewStyle; label?: string };

function Held({ movement, size, style, label }: HeldProps) {
  const at = useSharedValue(heldAt(movement));
  return (
    <MotionProvider reduceMotion={false}>
      <PaperFigure decorative={!label} label={label} movement={movement} state="demo" progress={at} size={size} style={style} />
    </MotionProvider>
  );
}

/** One figure per movement: a new movement is a new held pose. */
export const HeldFigure = (props: HeldProps) => <Held key={props.movement} {...props} />;

/** "8 reps · 16 kg". Anything longer takes a comma, so a line break never leaves a lone dot behind. */
export const amountWords = (reps: string, kg: number | null, long = false) =>
  (kg === null ? `${reps}, bodyweight` : `${reps}${long ? ',' : ' ·'} ${kg}\u00a0kg`);
