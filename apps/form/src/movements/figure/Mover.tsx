import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { stills } from './body/stills';
import type { MoverProps } from './mover.contract';

/** The person on a phone build and in tests: a picture at the clearest moment. The live body needs WebGL 2 and runs on web (Mover.web.tsx). */
export function Mover({ item, phase, label }: MoverProps) {
  return <View accessible accessibilityRole="image" accessibilityLabel={label} pointerEvents="none" style={StyleSheet.absoluteFill}>
    <Image accessible={false} source={stills[item.id]?.[phase === 0 ? 1 : 0]} resizeMode="contain" style={{ width: '100%', height: '100%' }} />
  </View>;
}
