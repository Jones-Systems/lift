// The live figure on web. Where the browser cannot draw 3D, or before the body has loaded, only the label is there and the
// words of the page stand alone.
import { Asset } from 'expo-asset';
import { useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { hostOf, plateEngine, type Host, type PlateEngine, type PlateOptions } from './body/engine';
import { hasFigure } from './movements';
import type { MovementPlateProps } from './plateProps';

/** The body's mesh: the same bytes as assets/figure/figure.bin, under an ending the bundler already ships as a file. */
const FIGURE = Asset.fromModule(require('./body/figure.db')).uri;

export function MovementPlate({ move, mode, reduceMotion, background, label, testID }: MovementPlateProps) {
  const box = useRef<View | null>(null), host = useRef<Host | null>(null), engine = useRef<PlateEngine | null>(null);
  const options = useMemo<PlateOptions>(() => ({ move, mode, calm: reduceMotion, background }), [move, mode, reduceMotion, background]);
  const latest = useRef(options); latest.current = options;
  const known = hasFigure(move);
  useEffect(() => {
    if (!known) return undefined;
    let gone = false;
    plateEngine(FIGURE).then((body) => {
      if (gone || !box.current) return;
      engine.current = body; host.current = hostOf(box.current as unknown as HTMLElement, latest.current); body.attach(host.current);
    }).catch(() => undefined);
    return () => { gone = true; if (host.current) engine.current?.detach(host.current); host.current = null; };
  }, [known]);
  useEffect(() => { if (host.current) engine.current?.update(host.current, options); }, [options]);
  return (
    <View testID={testID} accessible accessibilityRole="image" accessibilityLabel={label} style={styles.fill}>
      <View ref={box} style={styles.fill} />
    </View>
  );
}
const styles = StyleSheet.create({ fill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 } });
