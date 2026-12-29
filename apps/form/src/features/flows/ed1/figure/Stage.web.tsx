import { Asset } from 'expo-asset';
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { tones } from '../look';
import { openPerson, type Person } from './person';
import type { StageProps } from './stageProps';

const FIGURE = Asset.fromModule(require('../../../../../assets/figure/figure.bin')).uri;

export function Stage({ label, ...options }: StageProps) {
  const box = useRef<View | null>(null), person = useRef<Person | null>(null), latest = useRef(options);
  latest.current = options;
  useEffect(() => {
    let gone = false;
    // Without WebGL the ground stays plain and the words carry the flow.
    openPerson(FIGURE).then((p) => { if (gone || !box.current) return; person.current = p; p.attach(box.current as unknown as HTMLElement); p.show(latest.current); }).catch(() => undefined);
    return () => { gone = true; person.current?.detach(); person.current = null; };
  }, []);
  useEffect(() => { person.current?.show(latest.current); });
  return (
    <View testID="ed1-figure" accessible accessibilityRole="image" accessibilityLabel={label} style={[StyleSheet.absoluteFill, { backgroundColor: tones[options.tone].ground }]}>
      <View ref={box} style={StyleSheet.absoluteFill} />
    </View>
  );
}
