// The 3D person on web. One body is shared by every place that shows it; the tone fills the space until it has loaded,
// and stays on its own where the browser cannot draw 3D.
import { Asset } from 'expo-asset';
import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { personEngine, type Host, type PersonEngine, type Wish } from './engine';
import type { FigureProps } from './figureProps';

const url = (): string => Asset.fromModule(require('../../../../../assets/figure/figure.bin')).uri;
export const preloadFigure = (): void => { personEngine(url()).catch(() => undefined); };

export function Figure({ move, free = false, tone, reps, take = 0, turn, label, onRest, top = 0, bottom = 0, style }: FigureProps) {
  const box = useRef<View | null>(null), host = useRef<Host | null>(null), engine = useRef<PersonEngine | null>(null);
  const wish: Wish = { move, free, tone, reps, take, turn, top, bottom, onRest }, latest = useRef(wish); latest.current = wish;
  useEffect(() => {
    let gone = false;
    personEngine(url()).then((e) => {
      if (gone || !box.current) return;
      engine.current = e; host.current = { el: box.current as unknown as HTMLElement, wish: latest.current }; e.attach(host.current);
    }).catch(() => undefined);
    return () => { gone = true; if (host.current) engine.current?.detach(host.current); host.current = null; };
  }, []);
  useEffect(() => { if (host.current) engine.current?.update(host.current, latest.current); }, [move, free, tone, reps, take, turn, top, bottom]);
  return <View ref={box} pointerEvents="none" accessible accessibilityRole="image" accessibilityLabel={label} style={[{ backgroundColor: tone.sky[1], overflow: 'hidden' }, style]} />;
}
