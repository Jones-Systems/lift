import { tokens as v3 } from '../../features/shared/editions.tokens';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { PaperFigure, type FigureMovement } from '../../features/shared/illustration';
import { fadeTiming } from '../../features/shared/motion';
import { MotionProvider, useReduceMotion } from '../../features/shared/motionProvider';
import { AthleteMat } from '../athlete/grip';
import type { Theme } from '../contract';
import type { MoveId } from './moves';
import { BODY_CREDIT, FIGURE_FLOOR, FIGURE_METRE } from './stage';
import { athleteLoaded, Turntable, useAthleteLoaded } from './Turntable';

/**
 * The athlete standing somewhere in a scene, about nine tenths of `size` tall. Turnable where the browser can draw it,
 * otherwise the flat paper figure in the nearest pose. Show `<BodyCredit>` on the same screen.
 */
export function Athlete({ theme, move, size, width = size, playing, rounds = 0, facing, flat = 'stand', label, testID }: {
  theme: Theme; move: MoveId; size: number; width?: number; playing: boolean; rounds?: number; facing?: number; flat?: FigureMovement; label?: string; testID?: string;
}) {
  const calm = useReduceMotion();
  const [live, setLive] = useState<boolean | null>(null);
  const paper = useSharedValue(athleteLoaded() ? 0 : 1);
  useEffect(() => { if (live !== null || !athleteLoaded()) paper.value = withTiming(live ? 0 : 1, fadeTiming(calm)); }, [calm, live, paper]);
  // The flat athlete knows one celebration of its own.
  const party = move === 'cheer' && !calm && live !== true;
  const fade = useAnimatedStyle(() => ({ opacity: paper.value }));
  return (
    <View style={{ width, height: size }} testID={testID}>
      <Animated.View style={[StyleSheet.absoluteFill, s.center, fade]} pointerEvents="none" aria-hidden={live === true}>
        <MotionProvider reduceMotion={!party}>
          <AthleteMat.Provider value={false}><PaperFigure movement={flat} size={size} state={party ? 'celebrate' : 'still'} decorative={!label} label={label} /></AthleteMat.Provider>
        </MotionProvider>
      </Animated.View>
      {/* Raised arms reach well above the head. */}
      <View style={[StyleSheet.absoluteFill, move === 'cheer' && { top: -size * 0.22 }]} pointerEvents="box-none">
        <Turntable move={move} edition={theme.id} playing={playing && !calm} rounds={rounds} calm={calm} metre={size * FIGURE_METRE} lift={size * FIGURE_FLOOR}
          turnable facing={facing} onLive={setLive} label={label} />
      </View>
    </View>
  );
}

/** The model's licence asks for this wherever the turnable body shows. It is not drawn where there is no such body. */
export function BodyCredit({ theme }: { theme: Theme }) {
  // Its line is kept free from the start, so nothing moves when the body arrives.
  return (
    <View style={s.creditLine}>
      {useAthleteLoaded() && <Text style={[s.credit, { color: theme.muted, fontFamily: theme.body }]} maxFontSizeMultiplier={1.2}>{BODY_CREDIT}</Text>}
    </View>
  );
}

const s = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'flex-end' },
  creditLine: { minHeight: v3.size.pt12 },
  credit: { textAlign: 'center', fontSize: v3.size.pt10, lineHeight: v3.size.pt12 },
});
