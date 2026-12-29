// Keeps the figure's place on the page and says what it stands for, with whatever picture it is given.
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import type { MoveFigureProps } from './contract';

export function Standin({ height, onToggle, label, children }: Pick<MoveFigureProps, 'height' | 'onToggle' | 'label'> & { children?: ReactNode }) {
  const box = { height, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' } as const;
  if (!onToggle) return <View accessible accessibilityRole="image" accessibilityLabel={label} style={box}>{children}</View>;
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onToggle} style={box}>{children}</Pressable>;
}
