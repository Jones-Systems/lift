// The person on iPhone and in tests: a picture. The live body is WebGL2 and only runs on web (Person.web.tsx).
import { StyleSheet, View } from 'react-native';
import type { PersonProps } from './personProps';
import { StillStage } from './StillStage';

export type { PersonMove } from './moves';
export function Person({ move, mode, label, testID, style, top = 0, bottom = 0 }: PersonProps) {
  return (
    <View testID={testID} accessible accessibilityRole="image" accessibilityLabel={label} style={[StyleSheet.absoluteFill, style]}>
      <StillStage move={mode === 'rest' ? 'standing' : move} top={top} bottom={bottom} />
    </View>
  );
}
