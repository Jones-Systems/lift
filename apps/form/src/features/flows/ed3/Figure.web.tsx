// The person doing the movement, twice, then standing still. Tapping shows it again.
import { Asset } from 'expo-asset';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { FigureProps } from './Figure';
import { canShow, person, type Person } from './person';

const FIGURE = Asset.fromModule(require('../../../../assets/figure/figure.bin')).uri;
export const hasFigure = (move: string): boolean => canShow(move);

export function Figure({ move, reduceMotion, label, testID }: FigureProps) {
  const box = useRef<View | null>(null), body = useRef<Person | null>(null), [ready, setReady] = useState(false);
  useEffect(() => {
    let gone = false; const host = box.current as unknown as HTMLElement;
    person(FIGURE).then((p) => { if (!gone) { body.current = p; setReady(true); } }).catch(() => { /* Without 3D the cues stand on their own. */ });
    return () => { gone = true; body.current?.leave(host); };
  }, []);
  useEffect(() => { if (ready) body.current?.show(box.current as unknown as HTMLElement, move, !reduceMotion); }, [ready, move, reduceMotion]);
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityHint="Shows the movement again" style={StyleSheet.absoluteFill}
      onPress={() => body.current?.show(box.current as unknown as HTMLElement, move, true)}>
      <View ref={box} style={StyleSheet.absoluteFill} />
    </Pressable>
  );
}
