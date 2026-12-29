import { Asset } from 'expo-asset';
import { useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { engine, type Engine, type Host } from './engine';
import type { PersonProps } from './props';

const FIGURE = Asset.fromModule(require('../../../../../assets/figure/figure.bin')).uri;

export function Person({ move, mode, again = 0, yaw = 0.7, pitch = 0.1, zoom = 1, top = 0, bottom = 0, calm, label }: PersonProps) {
  const box = useRef<View | null>(null), host = useRef<Host | null>(null), body = useRef<Engine | null>(null);
  const options = useMemo(() => ({ move, mode, again, yaw, pitch, zoom, top, bottom, calm }), [move, mode, again, yaw, pitch, zoom, top, bottom, calm]);
  const latest = useRef(options); latest.current = options;
  useEffect(() => {
    let gone = false;
    engine(FIGURE).then((made) => {
      if (gone || !box.current) return;
      body.current = made; host.current = { el: box.current as unknown as HTMLElement, options: latest.current, onLive: () => undefined }; made.attach(host.current);
    }).catch(() => undefined);
    return () => { gone = true; if (host.current) body.current?.detach(host.current); host.current = null; };
  }, []);
  useEffect(() => { if (host.current) body.current?.update(host.current, options); }, [options]);
  return <View ref={box} pointerEvents="none" accessible accessibilityRole="image" accessibilityLabel={label} style={StyleSheet.absoluteFill} />;
}
