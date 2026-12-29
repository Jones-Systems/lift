// On iPhone and in tests the person is a picture. The live body is WebGL2 and only runs on web (Figure.web.tsx).
import React, { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import type { FigureProps } from './props';
import { Still } from './Still';

export function Figure({ movement, place, playing, at, label, onRep, onReady }: FigureProps) {
  const ready = useRef(onReady);
  ready.current = onReady;
  useEffect(() => ready.current?.('none'), []);
  return <View style={StyleSheet.absoluteFill} pointerEvents="none" accessible accessibilityRole="image" accessibilityLabel={label}>
    <Still movement={movement} place={place} playing={playing} at={at} onRep={onRep} />
  </View>;
}
