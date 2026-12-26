import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { fadeTiming } from '../../../features/shared/motion';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import { workoutGrip } from '../../athlete/grip';
import { moveFor } from '../../athlete3d/moves';
import { BODY_CREDIT, FIGURE_FLOOR, FIGURE_METRE, type StageHandle } from '../../athlete3d/stage';
import { athleteLoaded, Turntable, useAthleteLoaded } from '../../athlete3d/Turntable';
import type { Move } from '../../contract';
import { d, IconButton, light, theme } from './ui';

const turnsOf = (move: Move, kg: number) =>
  moveFor(move.movement, workoutGrip(move.movement, move.id, move.name, move.weighted ? kg : 0) === 'goblet');
/** Whether this exercise has a figure that can be turned at all. A few only have the flat one. */
export const canTurn = (move: Move) => turnsOf(move, move.kg) !== null;

/**
 * A demonstration people can drag to turn. `children` is the flat paper figure, drawn `size` square: it shows until the
 * turnable one is ready, and stays wherever that one is not available. One of these at a time, with `<BodyCredit>` near it.
 */
export function Turnable({ move, kg = move.kg, size, playing, rounds = 0, onDone, label, corner, testID, children }: {
  move: Move; kg?: number; size: number; playing: boolean; /** Stops after this many repeats. 0 goes on. */ rounds?: number; onDone?(): void;
  label: string; /** Where the Turn button sits. */ corner?: StyleProp<ViewStyle>; testID?: string; children: ReactNode;
}) {
  const reduced = useReduceMotion();
  const turns = turnsOf(move, kg);
  const handle = useRef<StageHandle | null>(null);
  const [live, setLive] = useState(false);
  const shown = live && turns !== null;
  const flat = useSharedValue(turns && athleteLoaded() ? 0 : 1);
  useEffect(() => {
    flat.value = withTiming(shown ? 0 : 1, fadeTiming(reduced));
    return () => cancelAnimation(flat);
  }, [flat, reduced, shown]);
  const fade = useAnimatedStyle(() => ({ opacity: flat.value }));
  return (
    <View style={{ width: size, height: size }}>
      <Animated.View pointerEvents="none" aria-hidden={shown} accessibilityElementsHidden={shown}
        importantForAccessibility={shown ? 'no-hide-descendants' : 'auto'} style={[StyleSheet.absoluteFill, fade]}>{children}</Animated.View>
      {turns && (
        <Turntable move={turns} edition="dawn" playing={playing && !reduced} rounds={rounds} calm={reduced} metre={size * FIGURE_METRE} lift={size * FIGURE_FLOOR}
          turnable onLive={setLive} onDone={onDone} handle={handle} label={`${label}. Drag sideways to turn.`} testID={testID} />
      )}
      {shown && (
        <View style={[s.corner, corner]}><IconButton label="Turn the figure" icon="rotate-3d" fillColor={light.cream} onPress={() => handle.current?.turn()} /></View>
      )}
    </View>
  );
}

/** The licence of the turnable body asks for this line on the same screen. It is absent where only the flat figure shows. */
export function BodyCredit({ style }: { style?: StyleProp<ViewStyle> }) {
  const loaded = useAthleteLoaded();
  return <View style={[s.creditLine, style]}>{loaded && <Text maxFontSizeMultiplier={1.2} style={s.credit}>{BODY_CREDIT}</Text>}</View>;
}

const s = StyleSheet.create({
  corner: { position: 'absolute', right: 0, bottom: 0 },
  creditLine: { minHeight: d.type.credit.lineHeight, alignItems: 'center' },
  credit: { ...d.type.credit, fontFamily: theme.body, color: theme.muted, textAlign: 'center' },
});
