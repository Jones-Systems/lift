import { Asset } from 'expo-asset';
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { referenceEngine, type ReferenceEngine, type Shown } from './engine';
import type { ReferenceProps } from './referenceProps';

const FIGURE = Asset.fromModule(require('../../../../../assets/figure/figure.bin')).uri;

/** Starts the download before the first set, so the person is there when the cue is. */
export const preloadReference = (): void => { referenceEngine(FIGURE).catch(() => undefined); };

export function Reference({ move, step, turn, still, label }: ReferenceProps) {
  const box = useRef<View | null>(null), engine = useRef<ReferenceEngine | null>(null), latest = useRef<Shown>({ move, step, turn, still });
  latest.current = { move, step, turn, still };
  useEffect(() => {
    const host = box.current as unknown as HTMLElement | null; let gone = false;
    referenceEngine(FIGURE).then((made) => { if (gone || !host) return; engine.current = made; made.attach(host); made.show(latest.current); }).catch(() => undefined);
    return () => { gone = true; if (host) engine.current?.detach(host); };
  }, []);
  useEffect(() => { engine.current?.show({ move, step, turn, still }); }, [move, step, turn, still]);
  return <View ref={box} accessible accessibilityRole="image" accessibilityLabel={label} pointerEvents="none" style={StyleSheet.absoluteFill} />;
}
