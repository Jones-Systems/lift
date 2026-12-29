import { Asset } from 'expo-asset';
import { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { ms } from '../tokens';
import { personEngine, type PersonEngine } from './engine';
import type { PersonProps } from './props';

const FIGURE = Asset.fromModule(require('../../../../../assets/figure/figure.bin')).uri;

/** Fills its box. Until the body has loaded, and where a browser cannot draw it, the plain colour behind it shows. */
export function Person({ move, back, rep, at, loop, empty, label }: PersonProps) {
  const box = useRef<View | null>(null), engine = useRef<PersonEngine | null>(null), [seen] = useState(() => new Animated.Value(0)), wanted = useRef(rep);
  wanted.current = rep;
  useEffect(() => {
    let gone = false; const el = box.current as unknown as HTMLElement;
    personEngine(FIGURE).then((body) => {
      if (gone) return;
      engine.current = body; body.attach(el, { move, back, at, loop, empty }); if (wanted.current > 0) body.play();
      Animated.timing(seen, { toValue: 1, duration: ms.person, useNativeDriver: false }).start();
    }).catch((error: unknown) => { console.info('The 3D person is not shown here', error); });
    return () => { gone = true; engine.current?.detach(el); engine.current = null; };
  }, [move, back, at, loop, empty, seen]);
  useEffect(() => { if (rep > 0) engine.current?.play(); }, [rep]);
  return (
    <Animated.View accessible accessibilityRole="image" accessibilityLabel={label} style={[StyleSheet.absoluteFill, { opacity: seen }]}>
      <View ref={box} style={StyleSheet.absoluteFill} />
    </Animated.View>
  );
}
