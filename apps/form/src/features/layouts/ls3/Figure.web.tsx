// The live 3D person on web, standing directly on the screen's own colour. A saved picture shows where 3D is missing.
import { Asset } from 'expo-asset';
import { useEffect, useRef, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { figureEngine, type Engine, type Host, type Options } from './engine';
import type { FigureProps } from './figureProps';
import { pictureOf } from './pictures';

const URL_ = Asset.fromModule(require('../../../../assets/figure/figure.bin')).uri;

export function Figure({ move, bg, bgTo, side, mat = '#d5e0e2', light = 'day', cue = 0, hold = 'far', yaw, zoom, top = 0, bottom = 8, label }: FigureProps) {
  const box = useRef<View | null>(null), host = useRef<Host | null>(null), engine = useRef<Engine | null>(null);
  const [state, setState] = useState<'loading' | 'live' | 'none'>('loading');
  const latest = useRef<Options>(null as unknown as Options);
  latest.current = { move, bg, bgTo, side, mat, light, cue, hold, yaw, zoom, top, bottom };
  useEffect(() => {
    let gone = false;
    figureEngine(URL_).then((e) => {
      if (gone || !box.current) return;
      engine.current = e; host.current = { el: box.current as unknown as HTMLElement, options: latest.current, onLive: () => { if (!gone) setState('live'); } };
      e.attach(host.current);
    }).catch(() => { if (!gone) setState('none'); });
    return () => { gone = true; if (host.current) engine.current?.detach(host.current); host.current = null; };
  }, []);
  useEffect(() => { if (host.current) engine.current?.update(host.current, latest.current); }, [move, bg, bgTo, side, mat, light, cue, hold, yaw, zoom, top, bottom]);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={[StyleSheet.absoluteFill, { backgroundColor: bg }]}>
      {state === 'none' ? <View style={{ flex: 1, paddingTop: top, paddingBottom: bottom, marginLeft: `${(1 - (side ?? 1)) * 100}%` }}><Image source={pictureOf(move, hold, light)} resizeMode="contain" style={{ flex: 1, width: '100%' }} accessible={false} /></View> : null}
      <View ref={box} style={StyleSheet.absoluteFill} />
    </View>
  );
}
