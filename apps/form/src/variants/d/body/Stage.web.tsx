// The live 3D body on web. It borrows the app's one body (engine.ts) while it is the stage on top, and shows a picture of
// the same movement until the body has loaded, or instead of it where the browser cannot draw 3D.
import { Asset } from 'expo-asset';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { moveInfo } from '../moves';
import { worldPalette } from '../tokens';
import { bodyEngine, type BodyEngine, type Host, type StageOptions } from './engine';
import type { StageProps } from './stageProps';
import { Stills } from './Stills';

const FIGURE = Asset.fromModule(require('../../../../assets/figure/figure.bin')).uri;
/** Reps at an easy pace to follow. There is no speed control: it was clutter. */
const SPEED = 0.6;
/** `3d=0` opens the preview as a browser without WebGL sees it. `muscles=glow` tries another way of marking hard work. */
const asked = (name: string) => { try { return new URLSearchParams(window.location.search).get(name); } catch { return null; } };

export function Stage({ move, world, mode, at = null, marks = true, show = null, top = 0, bottom = 0, sun = null, scene = false, reduceMotion, label, testID, onPhase, onTurn, onLive, handle }: StageProps) {
  const box = useRef<View | null>(null), host = useRef<Host | null>(null), engine = useRef<BodyEngine | null>(null);
  const [state, setState] = useState<'loading' | 'live' | 'none'>(() => (asked('3d') === '0' ? 'none' : 'loading'));
  const place = world ?? moveInfo(move).world;
  const options = useMemo<StageOptions>(() => ({ move, world: place, mode, at, speed: SPEED, marks, show: show ?? asked('muscles'), top, bottom, sun, scene, calm: reduceMotion }), [move, place, mode, at, marks, show, top, bottom, sun, scene, reduceMotion]);
  const latest = useRef(options); latest.current = options;
  const phase = useRef(onPhase); phase.current = onPhase; const turned = useRef(onTurn); turned.current = onTurn;
  useEffect(() => {
    if (state === 'none') return undefined;
    let gone = false;
    bodyEngine(FIGURE).then((body) => {
      if (gone || !box.current) return;
      engine.current = body;
      host.current = { el: box.current as unknown as HTMLElement, options: latest.current, camera: null, goal: null, picture: null, onLive: () => { if (!gone) setState('live'); }, onPhase: (p) => phase.current?.(p), onTurn: () => turned.current?.() };
      body.attach(host.current);
    }).catch(() => { if (!gone) setState('none'); });
    return () => { gone = true; if (host.current) engine.current?.detach(host.current); host.current = null; };
    // The body is borrowed once per mounted stage; later changes go through `update`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { if (host.current) engine.current?.update(host.current, options); }, [options]);
  useEffect(() => { if (state !== 'loading') onLive?.(state === 'live'); }, [state, onLive]);
  useEffect(() => {
    if (!handle) return undefined;
    handle.current = { turn: () => { if (host.current) engine.current?.turn(host.current); } };
    return () => { handle.current = null; };
  }, [handle]);
  if (state === 'none') return <Stills move={move} world={place} top={top} bottom={bottom} label={label} testID={testID} pair />;
  return (
    <View testID={testID} accessible accessibilityRole="image" accessibilityLabel={label} style={[StyleSheet.absoluteFill, { backgroundColor: worldPalette[place].sky[1] }]}>
      {state === 'loading' ? <Stills move={move} world={place} top={top} bottom={bottom} label="" pair={false} /> : null}
      <View ref={box} style={StyleSheet.absoluteFill} />
    </View>
  );
}
