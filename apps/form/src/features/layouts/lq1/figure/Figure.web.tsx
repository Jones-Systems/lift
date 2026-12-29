import { Asset } from 'expo-asset';
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { figureEngine, type FigureEngine } from './engine';
import type { FigureProps } from './figureProps';

const FIGURE = Asset.fromModule(require('../../../../../assets/figure/figure.bin')).uri;

export function Figure(props: FigureProps) {
  const box = useRef<View | null>(null), engine = useRef<FigureEngine | null>(null), latest = useRef(props); latest.current = props;
  useEffect(() => {
    const host = box.current as unknown as HTMLElement | null; let gone = false;
    figureEngine(FIGURE).then((made) => { if (gone || !host) return; engine.current = made; made.attach(host); made.show(latest.current); }).catch(() => undefined);
    return () => { gone = true; if (host) engine.current?.detach(host); };
  }, []);
  useEffect(() => { engine.current?.show(props); });
  return <View ref={box} accessible accessibilityRole="image" accessibilityLabel={props.label} pointerEvents={props.turns ? 'auto' : 'none'} style={StyleSheet.absoluteFill} />;
}
