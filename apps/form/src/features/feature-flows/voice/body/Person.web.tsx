// The live 3D person on web. It borrows the app's one body (engine.ts) while it is the stage on top, and shows a picture of
// the same movement until the body has loaded, or instead of it where the browser cannot draw 3D.
import { Asset } from 'expo-asset';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { useReduceMotion } from '../../../shared/motionProvider';
import { personEngine, type Host, type PersonEngine, type StageOptions } from './engine';
import type { PersonProps } from './personProps';
import { StillStage } from './StillStage';
import { fade, focusRing } from './tokens';

export type { PersonMove } from './moves';
const FIGURE = Asset.fromModule(require('../../../../../assets/figure/figure.bin')).uri;
/** `3d=0` opens the app as a browser without WebGL sees it. */
const asked = (name: string) => { try { return new URLSearchParams(window.location.search).get(name); } catch { return null; } };

export function Person({ move, mode, paused = false, label, testID, style, top = 0, bottom = 0 }: PersonProps) {
  const calm = useReduceMotion(), box = useRef<View | null>(null), host = useRef<Host | null>(null), engine = useRef<PersonEngine | null>(null);
  const [state, setState] = useState<'loading' | 'live' | 'none'>(() => (asked('3d') === '0' ? 'none' : 'loading'));
  const options = useMemo<StageOptions>(() => ({ move, mode, paused, top, bottom, calm }), [move, mode, paused, top, bottom, calm]);
  const latest = useRef(options); latest.current = options;
  useEffect(() => {
    if (state === 'none') return undefined;
    let gone = false;
    personEngine(FIGURE).then((body) => {
      if (gone || !box.current) return;
      engine.current = body;
      host.current = { el: box.current as unknown as HTMLElement, options: latest.current, camera: null, goal: null, shown: false, left: null, onShow: (live) => { if (!gone) setState(live ? 'live' : 'loading'); } };
      body.attach(host.current);
    }).catch(() => { if (!gone) setState('none'); });
    return () => { gone = true; if (host.current) engine.current?.detach(host.current); host.current = null; };
    // The body is borrowed once per mounted stage; later changes go through `update`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { if (host.current) engine.current?.update(host.current, options); }, [options]);
  const keys = {
    tabIndex: state === 'live' ? 0 as const : undefined,
    onKeyDown: (e: { key?: string; preventDefault?: () => void }) => {
      if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || !host.current) return;
      e.preventDefault?.(); engine.current?.turn(host.current, e.key === 'ArrowLeft' ? 1 : -1);
    },
  };
  return (
    <View testID={testID} accessible accessibilityRole="image" accessibilityLabel={label} {...keys} style={[StyleSheet.absoluteFill, focusRing, style]}>
      <View ref={box} style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, { opacity: state === 'live' ? fade.gone : fade.shown }, fade.css as unknown as ViewStyle]} pointerEvents="none"><StillStage move={mode === 'rest' ? 'standing' : move} top={top} bottom={bottom} /></View>
    </View>
  );
}
