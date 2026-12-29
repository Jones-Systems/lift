// On iPhone and in tests there is no live 3D view yet, so nothing stands in for it: the name and cues carry the movement.
import type { StyleProp, ViewStyle } from 'react-native';
import type { MoveId } from '../../../variants/d/moves';

export type Body3DProps = { move: MoveId; /** The colour behind the figure, so it stands on the page and not in a box. */ ground: string; /** A second colour the ground eases into toward the floor. */ to?: string; /** Points at the top that words cover; the figure stands below them. */ above?: number; mat?: string; calm: boolean; /** How close the camera comes: 1 is the whole movement. */ zoom?: number; style?: StyleProp<ViewStyle>; onAbsent?: () => void };
export function Body3D(_: Body3DProps) { return null; }
