// A small picture of the movement, for the strip that says what is on the other side.
import { Image, View } from 'react-native';
import { pictures } from '../art';
import type { Exercise } from '../model';
import { s } from '../styles.tokens';

export function PersonThumb({ exercise }: { exercise: Exercise }) {
  return <View style={s.thumb}><Image source={pictures[exercise.id]} resizeMode="cover" accessible={false} style={[s.person, s.closer]} /></View>;
}
