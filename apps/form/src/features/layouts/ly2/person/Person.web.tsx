// The 3D person on web. Any number can be on screen: one hidden canvas draws them all and each keeps its own picture.
import { Asset } from 'expo-asset';
import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { studio, type Host, type Studio } from './studio';
import type { PersonProps } from './types';

const file = (): string => Asset.fromModule(require('../../../../../assets/figure/figure.bin')).uri;

export function Person(props: PersonProps) {
  const box = useRef<View | null>(null), host = useRef<Host | null>(null), room = useRef<Studio | null>(null), latest = useRef(props);
  latest.current = props;
  useEffect(() => {
    let gone = false;
    studio(file()).then((s) => {
      if (gone || !box.current) return;
      room.current = s;
      host.current = s.add(box.current as unknown as HTMLElement, latest.current);
    }).catch(() => undefined);
    return () => { gone = true; if (host.current) room.current?.remove(host.current); host.current = null; };
  }, []);
  useEffect(() => { if (host.current) room.current?.update(host.current, latest.current); });
  return <View ref={box} testID={props.testID} pointerEvents="none" accessible accessibilityRole="image" accessibilityLabel={props.label} style={[{ overflow: 'hidden' }, props.style]} />;
}
