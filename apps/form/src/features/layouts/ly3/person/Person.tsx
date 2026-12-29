// Outside the web gallery there is no drawing yet: the space keeps its size and its description, and the words carry the step.
import { useEffect } from 'react';
import { View } from 'react-native';
import type { PersonProps } from './props';

export function Person({ label, onMissing, style, testID }: PersonProps) {
  useEffect(() => { onMissing?.(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <View testID={testID} accessible accessibilityRole="image" accessibilityLabel={label} style={style} />;
}
