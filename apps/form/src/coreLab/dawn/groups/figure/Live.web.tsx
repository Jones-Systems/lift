// Asks for the app's one live 3D body once this place comes into view, and hands it back when the place goes away.
import { Asset } from 'expo-asset';
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { bodyEngine, type BodyEngine, type Place } from './body/engine';
import type { LiveProps } from './liveProps';

const FIGURE = Asset.fromModule(require('../../../../../assets/figure/figure.bin')).uri;

export function Live({ move, playing, calm, tone, onLive, turn }: LiveProps) {
  const box = useRef<View | null>(null), place = useRef<Place | null>(null), engine = useRef<BodyEngine | null>(null);
  const { back, floor } = tone;
  useEffect(() => {
    const el = box.current as unknown as HTMLElement | null; if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    let gone = false; const own: Place = { el, move, playing, calm, tone: { back, floor }, onLive: (live) => { if (!gone) onLive(live); } }; place.current = own;
    const watch = new IntersectionObserver((seen) => {
      if (!seen.some((e) => e.isIntersecting)) return; watch.disconnect();
      // Without WebGL, or without the figure's file, the still picture simply stays.
      bodyEngine(FIGURE).then((body) => { if (gone) return; engine.current = body; body.add(own); turn.current = () => body.turn(own); }).catch(() => undefined);
    });
    watch.observe(el);
    return () => { gone = true; watch.disconnect(); engine.current?.remove(own); engine.current = null; place.current = null; turn.current = null; };
    // The place is made once; later changes go through `update` below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { const own = place.current; if (!own) return; Object.assign(own, { move, playing, calm, tone: { back, floor } }); engine.current?.update(own); }, [move, playing, calm, back, floor]);
  return <View ref={box} style={StyleSheet.absoluteFill} />;
}
