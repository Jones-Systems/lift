// The movement on iPhone and in tests: a picture of the same person. The live person is WebGL2 and only runs on web (Person.web.tsx).
import { Image, View } from 'react-native';
import { pictures } from '../art';
import { s } from '../styles.tokens';
import type { PersonProps } from './props';

export function Person({ exercise, label }: PersonProps) {
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={s.over}>
      <Image source={pictures[exercise.id]} resizeMode="contain" accessible={false} style={s.person} />
    </View>
  );
}
