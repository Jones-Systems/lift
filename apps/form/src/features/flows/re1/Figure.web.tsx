import { Asset } from 'expo-asset';
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { makePerson, type Person } from './person';
import type { FigureProps } from './figureProps';

const FIGURE = Asset.fromModule(require('../../../../assets/figure/figure.bin')).uri;

export function Figure(props: FigureProps) {
  const box = useRef<View | null>(null), person = useRef<Person | null>(null), latest = useRef(props); latest.current = props;
  useEffect(() => {
    let gone = false;
    makePerson(FIGURE).then((made) => {
      if (gone || !box.current) { made.dispose(); return; }
      person.current = made; made.mount(box.current as unknown as HTMLElement, latest.current);
    }).catch(() => undefined); // Without 3D the words still say everything.
    return () => { gone = true; person.current?.dispose(); person.current = null; };
  }, []);
  useEffect(() => { person.current?.update(props); });
  return <View ref={box} aria-hidden style={StyleSheet.absoluteFill} pointerEvents="none" />;
}
