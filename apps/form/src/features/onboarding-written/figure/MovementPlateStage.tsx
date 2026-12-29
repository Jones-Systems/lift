import { View } from 'react-native';
import type { MovementPlateProps } from './plateProps';

/** Phones draw no 3D body yet, so the words and cues stand alone there. */
export function MovementPlate({ label, testID }: MovementPlateProps) {
  return <View testID={testID} accessible accessibilityLabel={label} />;
}
