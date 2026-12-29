// The 3D person's licence asks for this line wherever the person is shown.
import { Text, type StyleProp, type TextStyle } from 'react-native';
import figureHeader from '../../../../assets/figure/figure.json';
import { C, creditType } from './tokens';

export function Credit({ color = C.soft, style }: { color?: string; style?: StyleProp<TextStyle> }) {
  return <Text style={[creditType, { color }, style]}>{`3D body: ${figureHeader.body}. Muscle map: ${figureHeader.attribution}, adapted.`}</Text>;
}
