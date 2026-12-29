// The live person is drawn with WebGL and only exists on web (Stage.web.tsx). Elsewhere the words carry the flow.
import { StyleSheet, View } from 'react-native';
import { tones } from '../look';
import type { StageProps } from './stageProps';

export function Stage({ tone, label }: StageProps) {
  return <View testID="ed1-figure" accessible accessibilityRole="image" accessibilityLabel={label} style={[StyleSheet.absoluteFill, { backgroundColor: tones[tone].ground }]} />;
}
