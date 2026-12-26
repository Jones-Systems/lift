// Changes of colour in a workout. The new screen is there from the first frame, words and all; what was there lies over
// it as a flat sheet and slides away with a wave on its edge. So no word is ever seen on the wrong colour, and what is
// under the finger works at once.
import { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Reanimated, { Easing, ReduceMotion, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useCalm } from './kit';
import { sp } from './tokens';
import { CREST, surface } from './WorkoutLiquid';

/** Flat colours from the top down, each ending `to` points below where the sheet starts. `up` lifts them away instead of letting them fall. */
export type Cover = { bands: readonly { color: string; to: number }[]; up?: boolean; from?: number };

const FALL = 440;
const LIFT = 320;
/** How far the wave runs sideways while it goes. */
const RUN = sp[80];

function Sheet({ bands, up = false, from = 0, top, onGone }: Cover & { top: number; onGone: () => void }) {
  const { width } = useWindowDimensions();
  const at = useSharedValue(0);
  useEffect(() => {
    at.value = withTiming(1, { duration: up ? LIFT : FALL, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.Never }, (end) => { if (end) runOnJS(onGone)(); });
    // Goes once; a new change of colour mounts a new sheet.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const deep = bands[bands.length - 1].to;
  // Never below 0: a first frame that is early would move the sheet the wrong way.
  const slide = useAnimatedStyle(() => ({ transform: [{ translateY: (deep + CREST) * Math.max(0, at.value) * (up ? -1 : 1) }] }));
  const run = useAnimatedStyle(() => ({ transform: [{ translateX: -RUN * Math.max(0, at.value) }, { scaleY: up ? -1 : 1 }] }));
  const long = Math.min(width, 402) * 0.9;
  const waves = Math.ceil((width + RUN) / long) + 1;
  return (
    <View pointerEvents="none" aria-hidden style={[s.window, { top: top + from }]}>
      <Reanimated.View style={[s.sheet, slide]}>
        <Reanimated.View style={[s.crest, up ? { top: deep - 1 } : { top: 1 - CREST }, run]}>
          <Svg width={long * waves} height={CREST}><Path d={surface(long, waves)} fill={bands[up ? bands.length - 1 : 0].color} /></Svg>
        </Reanimated.View>
        {bands.map(({ color, to }, n) => <View key={color} style={{ height: Math.max(0, to - (bands[n - 1]?.to ?? 0)), backgroundColor: color }} />)}
      </Reanimated.View>
    </View>
  );
}

/**
 * The sheet for the latest change of `scene`, or nothing. `coverOf` says what lay there, given the scene that is leaving;
 * `first` is what lies over the screen as it arrives. Render it after the words and before anything that must stay on top.
 */
export function useCurtain<T extends { key: string }>(scene: T, top: number, coverOf: (was: T) => Cover | null, first: Cover | null = null) {
  const calm = useCalm();
  const [now, setNow] = useState({ scene, cover: calm ? null : first, turn: 0 });
  // During render, so the very first frame of the new scene already has its sheet.
  if (now.scene.key !== scene.key) setNow({ scene, cover: calm ? null : coverOf(now.scene), turn: now.turn + 1 });
  return now.cover ? <Sheet key={now.turn} {...now.cover} top={top} onGone={() => setNow((was) => (was.turn === now.turn ? { ...was, cover: null } : was))} /> : null;
}

const s = StyleSheet.create({
  window: { position: 'absolute', left: 0, right: 0, bottom: 0, overflow: 'hidden', zIndex: 1 },
  sheet: { position: 'absolute', top: 0, left: 0, right: 0 },
  crest: { position: 'absolute', left: 0, height: CREST },
});
