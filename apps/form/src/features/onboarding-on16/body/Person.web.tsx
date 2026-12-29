// The live 3D person on web. The picture is see-through: the page owns the room, this owns the body and its shadow.
import { Asset } from 'expo-asset';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { PersonProps } from './contract';
import { studio, type Host, type Studio, type Wanted } from './engine';

const FIGURE = Asset.fromModule(require('../../../../assets/figure/figure.bin')).uri;

export function Person({ move, mode, at, tone, easier, person, turnable, zoom, focusY, shift, reduceMotion, label, testID, style }: PersonProps) {
  const box = useRef<View | null>(null), host = useRef<Host | null>(null), owner = useRef<Studio | null>(null);
  const [state, setState] = useState<'loading' | 'live' | 'none'>('loading');
  const want = useMemo<Wanted>(() => ({ move, mode, at, tone, easier, person, turnable, zoom, focusY, shift, reduceMotion }), [move, mode, at, tone, easier, person, turnable, zoom, focusY, shift, reduceMotion]);
  const latest = useRef(want); latest.current = want;
  useEffect(() => {
    let gone = false;
    studio(FIGURE).then((s) => { if (gone || !box.current) return; owner.current = s; host.current = s.attach(box.current as unknown as HTMLElement, latest.current, () => { if (!gone) setState('live'); }); }).catch(() => { if (!gone) setState('none'); });
    return () => { gone = true; if (host.current) owner.current?.detach(host.current); host.current = null; };
  }, []);
  useEffect(() => { if (host.current) owner.current?.update(host.current, want); }, [want]);
  void state;
  return <View testID={testID} accessible accessibilityRole="image" accessibilityLabel={label} style={[styles.box, style]}><View ref={box} style={StyleSheet.absoluteFill} /></View>;
}
const styles = StyleSheet.create({ box: { overflow: 'hidden' } });
