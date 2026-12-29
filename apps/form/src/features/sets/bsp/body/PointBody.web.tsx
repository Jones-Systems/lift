// The live person on web. Where 3D can't be drawn it says so and the list of places does the same job.
import { Asset } from 'expo-asset';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { pointEngine, type Host, type PointEngine } from './engine';
import { BodyList } from './BodyList';
import type { PointBodyProps } from './types';

const FIGURE = Asset.fromModule(require('../../../../../assets/figure/figure.bin')).uri;
const off = () => { try { return new URLSearchParams(window.location.search).get('3d') === '0'; } catch { return false; } };

export function PointBody(props: PointBodyProps) {
  const box = useRef<View | null>(null), host = useRef<Host | null>(null), engine = useRef<PointEngine | null>(null), latest = useRef(props), [state, setState] = useState<'on' | 'none'>(() => (off() ? 'none' : 'on'));
  latest.current = props;
  useEffect(() => {
    if (state === 'none') return undefined; let gone = false;
    pointEngine(FIGURE).then((e) => { if (gone || !box.current) return; engine.current = e; host.current = { el: box.current as unknown as HTMLElement, props: latest.current }; e.attach(host.current); }).catch(() => { if (!gone) setState('none'); });
    return () => { gone = true; if (host.current) engine.current?.detach(host.current); host.current = null; };
    // One stage borrows the body for as long as it is mounted; changes go through `update`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { if (host.current) engine.current?.update(host.current, props); });
  if (state === 'none') return <BodyList {...props} />;
  return <View accessibilityLabel={props.label} style={StyleSheet.absoluteFill}><View ref={box} style={StyleSheet.absoluteFill} /></View>;
}
