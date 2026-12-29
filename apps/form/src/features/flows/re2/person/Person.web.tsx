// The live 3D person on web. A picture of the same movement lies under it, for while it loads and where a browser has no WebGL.
import { Asset } from 'expo-asset';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { TONE } from './calm';
import { person, type PersonEngine } from './engine';
import type { PersonProps } from './props';
import { Still } from './Still';

const FIGURE = Asset.fromModule(require('../../../../../assets/figure/figure.bin')).uri;
/** The far end of the movement, which explains it best in one picture. */
const FAR = 0.5;

export function Person({ move, label, showing, still, top = 0, bottom = 0, style, onStopped }: PersonProps) {
  const box = useRef<View | null>(null), engine = useRef<PersonEngine | null>(null), [live, setLive] = useState(false);
  const stopped = useRef(onStopped); stopped.current = onStopped;
  const job = { move, top, bottom }, latest = useRef(job); latest.current = job;
  useEffect(() => {
    let gone = false; const el = box.current as unknown as HTMLElement | null;
    person(FIGURE).then((p) => { if (gone || !el) return; engine.current = p; p.attach(el, latest.current); setLive(true); }).catch(() => undefined);
    return () => { gone = true; if (el) engine.current?.detach(el); };
  }, []);
  useEffect(() => { engine.current?.set({ move, top, bottom }); }, [move, top, bottom]);
  useEffect(() => {
    if (!live) return;
    if (showing > 0) engine.current?.show(() => stopped.current?.()); else if (still) engine.current?.hold(FAR);
  }, [live, showing, still, move]);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={[{ backgroundColor: TONE }, style]}>
      <Still move={move} style={[StyleSheet.absoluteFill, { top, bottom }]} />
      <View ref={box} style={StyleSheet.absoluteFill} />
    </View>
  );
}
