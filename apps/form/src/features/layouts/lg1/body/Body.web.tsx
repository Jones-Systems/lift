// The live 3D body on web. It borrows the one body of these versions, and shows a picture where a browser cannot draw 3D.
import { Asset } from 'expo-asset';
import { useEffect, useRef, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { poseArt } from '../../../../variants/d/body/stillAssets';
import { bodyEngine, type BodyEngine, type Host } from './engine';
import type { BodyProps } from './props';

const FIGURE = Asset.fromModule(require('../../../../../assets/figure/figure.bin')).uri;

export function Body(props: BodyProps) {
  const box = useRef<View | null>(null), host = useRef<Host | null>(null), engine = useRef<BodyEngine | null>(null), latest = useRef(props), [none, setNone] = useState(false);
  latest.current = props;
  useEffect(() => {
    let gone = false;
    bodyEngine(FIGURE).then((body) => { if (gone || !box.current) return; engine.current = body; host.current = { el: box.current as unknown as HTMLElement, props: latest.current }; body.attach(host.current); }).catch(() => { if (!gone) setNone(true); });
    return () => { gone = true; if (host.current) engine.current?.detach(host.current); host.current = null; };
  }, []);
  const { move, mode, again, mat, shade, muscles, tint, view, top = 0, bottom = 0, left = 0, right = 0, calm } = props;
  useEffect(() => { if (host.current) engine.current?.update(host.current, latest.current); }, [move, mode, again, mat, shade, muscles, tint, view, top, bottom, left, right, calm]);
  if (none) return <View style={[StyleSheet.absoluteFill, { paddingTop: top, paddingBottom: bottom }]}><Image source={poseArt[move][mode === 'stand' || mode === 'once' ? 0 : 1]} resizeMode="contain" style={s.art} /></View>;
  return <View ref={box} style={StyleSheet.absoluteFill} />;
}
const s = StyleSheet.create({ art: { flex: 1, width: '100%' } });
