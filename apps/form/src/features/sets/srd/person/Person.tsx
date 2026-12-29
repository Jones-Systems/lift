// The 3D person as a picture: on iPhone and in tests. The live person needs WebGL2 and is in Person.web.tsx.
import { useEffect } from 'react';
import { View } from 'react-native';
import type { PersonProps } from './props';
import { Still } from './Still';

export function Person({ at, label, style, testID, onLive }: PersonProps) {
  useEffect(() => { onLive?.(false); }, [onLive]);
  return <View testID={testID} accessible accessibilityRole="image" accessibilityLabel={label} style={style}><Still at={at} /></View>;
}
