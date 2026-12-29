import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { fadeTiming } from '../../../features/shared/motion';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import { BODY_CREDIT, type StageHandle } from '../../athlete3d/stage';
import { athleteLoaded, Turntable, useAthleteLoaded } from '../../athlete3d/Turntable';
import { Still, StillInPlace, turnsOf, type Demo } from './figure/Still';
import { figure } from './figure/tokens';
import { d, IconButton, Txt } from './ui';

export { Still, type Demo };
/** Whether this exercise has a person who shows it. */
export const canTurn = (move: Demo) => turnsOf(move) !== null;

/**
 * Someone showing an exercise, as large as this box allows, feet near its lower edge. Drag sideways to turn; up and down
 * still scrolls the page. A picture of the same pose stands in until the live person is ready, and stays where 3D is not
 * available. Fills its parent, on a clear ground. One of these at a time, with `<BodyCredit>` on the same screen.
 */
export function Turnable({ move, kg = move.kg, playing, rounds = 0, onDone, label, testID, style, corner, hint = true }: {
  move: Demo; kg?: number; playing: boolean; /** Stops after this many repeats. 0 goes on. */ rounds?: number; onDone?(): void;
  label: string; testID?: string; style?: StyleProp<ViewStyle>; /** Shows the Turn button. */ hint?: boolean;
  /** No longer used: the person fits the box. */ size?: number; children?: ReactNode; /** Moves the Turn button in from the edge. */ corner?: StyleProp<ViewStyle>;
}) {
  const reduced = useReduceMotion();
  const id = turnsOf(move, kg) ?? 'stand';
  const handle = useRef<StageHandle | null>(null);
  const [ready] = useState(athleteLoaded);
  const [live, setLive] = useState<boolean | null>(null);
  const [box, setBox] = useState({ width: 0, height: 0 });
  const shown = live === true;
  const still = useSharedValue(ready ? 0 : 1);
  useEffect(() => {
    still.value = withTiming(shown ? 0 : live === false || !ready ? 1 : 0, fadeTiming(reduced));
    return () => cancelAnimation(still);
  }, [live, ready, reduced, shown, still]);
  const fade = useAnimatedStyle(() => ({ opacity: still.value }));
  // A person who cannot move has shown the exercise once they have stood there for a moment.
  const held = playing && rounds > 0 && (reduced || live === false);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (!held) return undefined;
    const timer = setTimeout(() => done.current?.(), figure.held);
    return () => clearTimeout(timer);
  }, [held, id]);
  const measure = ({ nativeEvent: { layout: { width, height } } }: LayoutChangeEvent) => setBox(was => (was.width === width && was.height === height ? was : { width, height }));
  return (
    <View onLayout={measure} style={[StyleSheet.absoluteFill, style]}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, s.clip, fade]}
        {...(shown ? { 'aria-hidden': true, accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const } : { accessible: true, accessibilityRole: 'image' as const, accessibilityLabel: label })}>
        {box.width > 0 && <StillInPlace id={id} {...box} />}
      </Animated.View>
      <Turntable move={id} playing={playing && !reduced} rounds={rounds} calm={reduced} fromStill={!ready} turnable onLive={setLive} onDone={onDone} handle={handle} label={`${label}. Drag sideways to turn.`} testID={testID} />
      {shown && hint && <View style={[s.corner, corner]}><IconButton label="Turn the figure" icon="rotate-3d" onPress={() => handle.current?.turn()} /></View>}
    </View>
  );
}

/** The licence of the body asks for this line on the same screen. */
export function BodyCredit({ style }: { style?: StyleProp<ViewStyle> }) {
  const loaded = useAthleteLoaded();
  return <View style={[s.creditLine, style]}>{loaded && <Txt role="credit" tone="muted" center>{BODY_CREDIT}</Txt>}</View>;
}

const s = StyleSheet.create({
  clip: { overflow: 'hidden' },
  corner: { position: 'absolute', right: figure.corner, bottom: figure.corner },
  creditLine: { minHeight: d.type.credit.lineHeight, alignItems: 'center' },
});
