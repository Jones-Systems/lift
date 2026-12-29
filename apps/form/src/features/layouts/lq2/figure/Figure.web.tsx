import { Asset } from 'expo-asset';
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { figureEngine, type FigureEngine } from './engine';
import type { FigureProps } from './figureProps';

const FIGURE = Asset.fromModule(require('../../../../../assets/figure/figure.bin')).uri;

/** The 3D person, filling the box around it. It never takes a touch. */
export function Figure(props: FigureProps) {
  const box = useRef<View | null>(null), engine = useRef<FigureEngine | null>(null), host = useRef<ReturnType<FigureEngine['attach']> | null>(null), latest = useRef(props);
  latest.current = props;
  useEffect(() => {
    const el = box.current as unknown as HTMLElement | null; if (!el) return undefined;
    let gone = false; const canvas = document.createElement('canvas'); Object.assign(canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', pointerEvents: 'none' }); el.append(canvas);
    const watch = new ResizeObserver(() => { if (host.current) engine.current?.resized(host.current); }); watch.observe(canvas);
    figureEngine(FIGURE).then((made) => { if (gone) return; engine.current = made; host.current = made.attach(canvas, latest.current); }).catch(() => undefined);
    return () => { gone = true; watch.disconnect(); if (host.current) engine.current?.detach(host.current); host.current = null; canvas.remove(); };
  }, []);
  const { move, at, person, plate, again, still, camera } = props, view = JSON.stringify(camera ?? {});
  useEffect(() => { if (host.current) engine.current?.update(host.current, latest.current); }, [move, at, person, plate, again, still, view]);
  return <View ref={box} accessible accessibilityRole="image" accessibilityLabel={props.label} pointerEvents="none" style={StyleSheet.absoluteFill} />;
}
