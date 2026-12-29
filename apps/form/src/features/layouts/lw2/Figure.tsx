// The 3D person where live 3D is not available, on iPhone and in tests: a quiet line of words, never another drawing.
import { View, type StyleProp, type ViewStyle } from 'react-native';
import type { MoveId } from '../../../variants/d/moves';
import { moveOf } from './data';
import { T } from './text';

export type FigureProps = {
  move: MoveId; /** The page colour behind the figure. */ ground: string; /** A lighter colour at the top, for a page that is lit from above. */ groundTop?: string; /** The moment of the movement it stands in, 0 to 1. */ at?: number;
  /** Shows the movement twice when it appears, then stands still. Never with reduced motion. */ auto?: boolean; /** A tap shows the movement again. */ tap?: boolean;
  zoom?: number; yaw?: number; /** Moves the figure up or across, in shares of the picture. */ rise?: number; shift?: number; style?: StyleProp<ViewStyle>; testID?: string; onTap?: () => void; label?: string; /** Shows a short line under the figure on what a tap does. */ hint?: boolean;
};

export function Figure({ move, style, testID }: FigureProps) {
  return <View testID={testID} accessible accessibilityRole="image" accessibilityLabel={`3D figure doing a ${moveOf(move).name.toLowerCase()}`} style={[{ alignItems: 'center', justifyContent: 'center' }, style]}><T k="note" quiet>{moveOf(move).name}</T></View>;
}
