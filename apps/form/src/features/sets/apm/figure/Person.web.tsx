import { Asset } from 'expo-asset';
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { personEngine, type PersonEngine } from './engine';
import type { PersonProps } from './props';

const FIGURE = Asset.fromModule(require('../../../../../assets/figure/figure.bin')).uri;

export function Person(props: PersonProps) {
  const box = useRef<View | null>(null), engine = useRef<PersonEngine | null>(null), latest = useRef(props);
  latest.current = props;
  useEffect(() => {
    const host = box.current as unknown as HTMLElement | null; let gone = false;
    personEngine(FIGURE).then((made) => { if (gone || !host) return; engine.current = made; made.attach(host, () => latest.current); }).catch(() => undefined);
    return () => { gone = true; if (host) engine.current?.detach(host); };
  }, []);
  useEffect(() => { engine.current?.wake(); });
  return <View ref={box} accessible accessibilityRole="image" accessibilityLabel={props.label} pointerEvents="none" style={StyleSheet.absoluteFill} />;
}
