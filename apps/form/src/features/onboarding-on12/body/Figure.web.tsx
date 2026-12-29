// The live 3D person on web. It borrows the app's one body (engine.ts) while it is the figure on top, and shows a picture of
// the same movement until the body has loaded, or instead of it where the browser cannot draw 3D.
import { Asset } from 'expo-asset';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { bodyEngine, type BodyEngine, type Host, type HostOptions } from './engine';
import type { FigureProps } from './figureProps';
import { Still } from './Still';

const FIGURE = Asset.fromModule(require('../../../../assets/figure/figure.bin')).uri;

export function Figure({ move, playing, ground = 'light', age = 'older', reduceMotion, label, testID, onLive }: FigureProps) {
  const box = useRef<View | null>(null), host = useRef<Host | null>(null), engine = useRef<BodyEngine | null>(null);
  const [state, setState] = useState<'loading' | 'live' | 'none'>('loading');
  const options = useMemo<HostOptions>(() => ({ move, playing, ground, age, calm: reduceMotion }), [move, playing, ground, age, reduceMotion]);
  const latest = useRef(options); latest.current = options;
  useEffect(() => {
    let gone = false;
    bodyEngine(FIGURE).then((body) => {
      if (gone || !box.current) return;
      engine.current = body;
      host.current = { el: box.current as unknown as HTMLElement, options: latest.current, camera: null, picture: null, onLive: () => { if (!gone) setState('live'); } };
      body.attach(host.current);
    }).catch(() => { if (!gone) setState('none'); });
    return () => { gone = true; if (host.current) engine.current?.detach(host.current); host.current = null; };
  }, []);
  useEffect(() => { if (host.current) engine.current?.update(host.current, options); }, [options]);
  useEffect(() => { if (state !== 'loading') onLive?.(state === 'live'); }, [state, onLive]);
  return (
    <View testID={testID} accessible accessibilityRole="image" accessibilityLabel={label} style={StyleSheet.absoluteFill}>
      {state === 'live' ? null : <Still move={move} age={age} middle={playing && (reduceMotion || state === 'none')} label="" />}
      <View ref={box} style={StyleSheet.absoluteFill} />
    </View>
  );
}
