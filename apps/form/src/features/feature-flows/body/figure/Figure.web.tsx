// The live 3D body on web. It borrows the design's one body (`engine.ts`) while it is on top, and shows a picture of the same
// pose instead while it loads, and where the browser cannot draw 3D.
import { Asset } from 'expo-asset';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useReduceMotion } from '../../../shared/motionProvider';
import { figureEngine, figureNow, type FigureEngine, type Host, type Want } from './engine';
import { Stills } from './Stills';
import type { FigureProps } from './types';

const FIGURE = Asset.fromModule(require('../../../../../assets/figure/figure.bin')).uri;
const SHAPE = Asset.fromModule(require('../../../../../assets/figure/everyday.bin')).uri;
/** `3d=0` opens the screen as a browser without WebGL sees it. */
const without = () => { try { return new URLSearchParams(window.location.search).get('3d') === '0'; } catch { return false; } };

export function Figure(props: FigureProps) {
  const { pose, live, bar = false, view, band = null, solids, breathe = false, glideMs = 700, label, onReady, testID, style } = props;
  const calm = useReduceMotion();
  const box = useRef<View | null>(null), host = useRef<Host | null>(null), engine = useRef<FigureEngine | null>(null);
  const [none, setNone] = useState(without);
  const [here, setHere] = useState(() => !none && figureNow() !== null);
  const want = useMemo<Want>(() => ({ pose: pose ?? null, live: live ?? null, bar, view, band, solids: solids ?? [], breathe, glideMs, calm }), [pose, live, bar, view, band, solids, breathe, glideMs, calm]);
  const latest = useRef(want); latest.current = want;
  const ready = useRef(onReady); ready.current = onReady;
  useLayoutEffect(() => {
    if (none) return undefined;
    let gone = false;
    const borrow = (body: FigureEngine) => {
      if (gone || !box.current) return;
      engine.current = body;
      host.current = { el: box.current as unknown as HTMLElement, want: latest.current, onLive: () => { if (!gone) { setHere(true); ready.current?.(); } } };
      body.attach(host.current);
    };
    const now = figureNow();
    if (now) borrow(now); else figureEngine(FIGURE, SHAPE).then(borrow).catch(() => { if (!gone) { setNone(true); } });
    return () => { gone = true; if (host.current) engine.current?.detach(host.current); host.current = null; };
    // The body is borrowed once per mounted figure; later changes go through `update`.
  }, [none]);
  useEffect(() => { if (host.current) engine.current?.update(host.current, want); }, [want]);
  useEffect(() => { if (none) ready.current?.(); }, [none]);
  if (none) return <Stills {...props} />;
  return (
    <View testID={testID} {...(label ? { accessible: true, accessibilityRole: 'image' as const, accessibilityLabel: label } : { 'aria-hidden': true })} pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>
      {/* Until the live body has loaded, its picture stands in the same place, so the screen is never empty. */}
      {here ? null : <Stills {...props} label={undefined} testID={undefined} style={undefined} />}
      <View ref={box} style={[StyleSheet.absoluteFill, { opacity: here ? 1 : 0 }]} />
    </View>
  );
}

