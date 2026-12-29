// The live 3D person on web. A picture of the same moment lies under it while it loads, and stays where a browser has no WebGL.
import { Asset } from 'expo-asset';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { person, type PersonEngine } from './engine';
import type { PersonProps } from './props';
import { Still } from './Still';

const FIGURE = Asset.fromModule(require('../../../../../assets/figure/figure.bin')).uri;
/** `3d=0` opens the preview as a browser without WebGL, or a phone without the figure, sees it. */
const refused = () => { try { return new URLSearchParams(window.location.search).get('3d') === '0'; } catch { return false; } };

export function Person({ at, go = 0, onRep, bar = true, turn = 0, still, label, style, testID, onLive }: PersonProps) {
  const box = useRef<View | null>(null), engine = useRef<PersonEngine | null>(null), [live, setLive] = useState(false);
  const latest = useRef({ at, turn, onRep, onLive }); latest.current = { at, turn, onRep, onLive };
  useEffect(() => {
    let gone = false; const el = box.current as unknown as HTMLElement | null;
    if (refused()) { latest.current.onLive?.(false); return undefined; }
    person(FIGURE).then((p) => { if (gone || !el) return; engine.current = p; p.attach(el, latest.current.at, latest.current.turn); setLive(true); latest.current.onLive?.(true); }).catch(() => { if (!gone) latest.current.onLive?.(false); });
    return () => { gone = true; if (el) engine.current?.detach(el); };
  }, []);
  useEffect(() => { if (live && !go) engine.current?.to(at, still); }, [live, at, go, still]);
  useEffect(() => { if (live) engine.current?.turn(turn, still); }, [live, turn, still]);
  useEffect(() => { if (live) engine.current?.hold(bar); }, [live, bar]);
  useEffect(() => { if (live && go) engine.current?.reps((n) => latest.current.onRep?.(n)); }, [live, go]);
  return (
    <View testID={testID} accessible accessibilityRole="image" accessibilityLabel={label} style={style}>
      <Still at={at} />
      <View ref={box} style={StyleSheet.absoluteFill} />
    </View>
  );
}
