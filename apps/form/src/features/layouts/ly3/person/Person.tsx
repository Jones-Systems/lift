// Outside the web gallery there is no drawing yet: the space keeps its size and its description, and the words carry the step.
import { View } from 'react-native';
import type { PersonProps } from './props';

export function Person({ label, style, testID }: PersonProps) {
  return <View testID={testID} accessible accessibilityRole="image" accessibilityLabel={label} style={style} />;
}
