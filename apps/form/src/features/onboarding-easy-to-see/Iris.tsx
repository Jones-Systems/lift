// Pages change the way an iris opens: the next page's colour grows out of the round behind the last picture until it
// is the page. Going back closes it again. It runs behind the words, so nothing is hidden and no tap waits.
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useLook } from './look';
import { focus } from './tokens';

export type IrisOrigin = Readonly<{ x: number; y: number; r: number }>;

/** `page` names the page: when only the light changes on it, the words change at once, so the colour follows them fast. */
export function Iris({ color, page, origin, closing }: { color: string; page: string; origin: IrisOrigin; closing?: boolean }) {
  const { width, height, still } = useLook();
  const [layer, setLayer] = useState({ base: color, top: color, page, origin, closing: false, quick: false, run: 0 });
  // Colour changes are picked up while rendering, so the new page never shows one frame of the old layers.
  if (layer.closing ? layer.base !== color : layer.top !== color) {
    const current = layer.closing ? layer.base : layer.top;
    const quick = layer.page === page;
    setLayer(closing && !quick
      ? { base: color, top: current, page, origin, closing: true, quick, run: layer.run + 1 }
      : { base: current, top: color, page, origin, closing: false, quick, run: layer.run + 1 });
  }
  const reach = Math.hypot(Math.max(layer.origin.x, width - layer.origin.x), Math.max(layer.origin.y, height - layer.origin.y)) + 24;
  const grow = useSharedValue(1);
  useEffect(() => {
    if (layer.run === 0 || still) { grow.value = layer.closing ? 0 : 1; return; }
    grow.value = layer.closing ? 1 : 0;
    grow.value = withTiming(layer.closing ? 0 : 1, { duration: layer.quick ? focus.lightMs : focus.irisMs, easing: Easing.bezier(0.3, 0.9, 0.25, 1) });
  }, [grow, layer, still]);
  const min = layer.quick ? focus.lightFrom : layer.origin.r / reach;
  const motion = useAnimatedStyle(() => ({ transform: [{ scale: min + (1 - min) * grow.value }], opacity: layer.closing && grow.value === 0 ? 0 : 1 }));
  return (
    <View style={[StyleSheet.absoluteFill, styles.clip, { backgroundColor: layer.base }]} pointerEvents="none">
      <Reanimated.View key={layer.run} style={[styles.round, {
        left: layer.origin.x - reach, top: layer.origin.y - reach, width: reach * 2, height: reach * 2, borderRadius: reach, backgroundColor: layer.top,
      }, motion]} />
    </View>
  );
}

const styles = StyleSheet.create({ clip: { overflow: 'hidden' }, round: { position: 'absolute' } });
