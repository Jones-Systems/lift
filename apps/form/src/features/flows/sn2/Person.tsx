// On iPhone and in tests the person is not drawn yet: the field keeps its tone and the words carry the move.
import { useEffect } from 'react';
import { View } from 'react-native';
import { tone } from './look';
import type { PersonProps } from './personProps';

export function preparePerson(): void {}
export function Person({ light, onLive }: PersonProps) {
  useEffect(() => { onLive?.(false); }, [onLive]);
  return <View testID="sn2-person" style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: tone[light][1] }} />;
}
