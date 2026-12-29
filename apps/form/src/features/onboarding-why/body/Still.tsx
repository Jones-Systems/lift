// Pictures of the 3D person, drawn by the live body and saved with the app. They stand in while it loads, where a browser
// has no WebGL, and on iPhone until a native 3D view exists.
import { Image, StyleSheet, View } from 'react-native';
import type { FigureProps } from './figureProps';
import { moveInfo } from './moves';
import { stills } from './stills';

type Props = Pick<FigureProps, 'move' | 'mode' | 'at' | 'calm' | 'label' | 'style' | 'testID'>;
/** Which of the two pictures is closer to the moment asked for. */
export function nearer({ move, mode, at, calm }: Pick<Props, 'move' | 'mode' | 'at' | 'calm'>): 0 | 1 {
  const { far, middle } = moveInfo(move), t = calm && at == null ? middle : at ?? (mode === 'play' ? 0 : middle);
  return Math.min(Math.abs(t - far), Math.abs(t - 1)) < Math.abs(t) && Math.abs(t - far) < 0.25 ? 1 : 0;
}
export function Still({ move, mode, at, calm, label, style, testID }: Props) {
  return (
    <View testID={testID} accessible={!!label} accessibilityRole="image" accessibilityLabel={label || undefined} style={[s.fill, style]}>
      <Image source={stills[move][nearer({ move, mode, at, calm })]} resizeMode="contain" style={s.art} accessible={false} />
    </View>
  );
}
const s = StyleSheet.create({ fill: { flex: 1, width: '100%', height: '100%' }, art: { width: '100%', height: '100%' } });
