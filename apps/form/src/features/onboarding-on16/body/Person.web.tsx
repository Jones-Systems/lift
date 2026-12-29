// The live 3D person on web. The picture is see-through: the page owns the room, this owns the body and its shadow. A
// browser that cannot draw 3D shows a picture of the same person.
import { Asset } from 'expo-asset';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import type { PersonProps } from './contract';
import { studio, type Host, type Studio, type Wanted } from './engine';
import { stillOf } from './still';

const FIGURE = Asset.fromModule(require('../../../../assets/figure/figure.bin')).uri;

export function Person({ move, mode, at, tone, easier, person, turnable, zoom, focusY, shift, reduceMotion, label, load, scene, testID, style }: PersonProps) {
  const { seat, support, low } = scene ?? {};
  const box = useRef<View | null>(null), host = useRef<Host | null>(null), owner = useRef<Studio | null>(null);
  const [none, setNone] = useState(false);
  const want = useMemo<Wanted>(() => ({ move, mode, at, tone, easier, person, turnable, zoom, focusY, shift, reduceMotion, load, scene: { seat, support, low } }), [move, mode, at, tone, easier, person, turnable, zoom, focusY, shift, reduceMotion, load, seat, support, low]);
  const latest = useRef(want); latest.current = want;
  useEffect(() => {
    let gone = false;
    studio(FIGURE).then((s) => { if (gone || !box.current) return; owner.current = s; host.current = s.attach(box.current as unknown as HTMLElement, latest.current); }).catch(() => { if (!gone) setNone(true); });
    return () => { gone = true; if (host.current) owner.current?.detach(host.current); host.current = null; };
  }, []);
  useEffect(() => { if (host.current) owner.current?.update(host.current, want); }, [want]);
  return <View testID={testID} accessible accessibilityRole="image" accessibilityLabel={label} style={[styles.box, style]}><View ref={box} style={StyleSheet.absoluteFill} />{none ? <Image source={stillOf({ move, easier, load, scene, person, at: mode === 'still' ? at ?? 0 : 1 })} resizeMode="contain" style={styles.fill} /> : null}</View>;
}
const styles = StyleSheet.create({ box: { overflow: 'hidden' }, fill: { width: '100%', height: '100%' } });
