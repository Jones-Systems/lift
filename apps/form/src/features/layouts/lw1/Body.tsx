// Outside the web preview there is no live 3D body yet, so nothing is drawn rather than a stand-in figure.
import { useEffect } from 'react';
import { View } from 'react-native';
import type { BodyProps } from './bodyProps';

export function Body({ look, label, onLive }: BodyProps) {
  useEffect(() => { onLive(false); }, [onLive]);
  return <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ flex: 1, backgroundColor: look.sky[1] }} />;
}
