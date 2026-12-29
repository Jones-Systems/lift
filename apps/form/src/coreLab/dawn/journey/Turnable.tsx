import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { fadeTiming } from '../../../features/shared/motion';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import { FRAMES } from '../../athlete3d/frames';
import { BODY_CREDIT, type StageHandle } from '../../athlete3d/stage';
import { Turntable, useAthleteLoaded } from '../../athlete3d/Turntable';
import type { MoveId } from '../../athlete3d/moves';
import { preloadStills, StillInPlace } from './figure/InPlace';
import { Still, turnsOf, type Demo } from './figure/Still';
import { figure } from './figure/tokens';
import { d, IconButton, Txt } from './ui';

export { Still, type Demo };
/** Someone low on the floor has their feet where the Turn button would be, and free space above. */
const lying = (id: MoveId) => FRAMES[id].up < 1;
/** Whether this exercise has a person who shows it. */
export const canTurn = (move: Demo) => turnsOf(move) !== null;

/**
 * Someone showing an exercise, as large as this box allows, feet near its lower edge. Drag sideways to turn; up and down
 * still scrolls the page. A picture of the same pose is there from the first moment and gives way to the live person, so
 * the box is never empty; it stays where 3D is not available. Fills its parent, on a clear ground. One of these at a time, with `<BodyCredit>` on the same screen.
 */
export function Turnable({ move, kg = move.kg, style, ...rest }: Showing & {
  move: Demo; kg?: number; style?: StyleProp<ViewStyle>; /** No longer used: the person fits the box. */ size?: number; children?: ReactNode;
}) {
  const id = turnsOf(move, kg) ?? 'stand';
  useEffect(preloadStills, []);
  return <View style={[StyleSheet.absoluteFill, style]}><Person key={id} id={id} {...rest} /></View>;
}

type Showing = {
  playing: boolean; /** Stops after this many repeats. 0 goes on. */ rounds?: number; onDone?(): void; /** Hears where the repeat is, 0 to 1, about four times a second while it plays in 3D. A repeat begins with a short rest. */ onPhase?(share: number): void; label: string; testID?: string;
  /** Shows the Turn button. */ hint?: boolean; /** Moves the Turn button; without this it is at the lower right, or at the upper right of someone lying down. */ corner?: StyleProp<ViewStyle>;
};
function Person({ id, playing, rounds = 0, onDone, onPhase, label, testID, corner, hint = true }: Showing & { id: MoveId }) {
  const reduced = useReduceMotion();
  const handle = useRef<StageHandle | null>(null);
  const [live, setLive] = useState<boolean | null>(null);
  const shown = live === true;
  const still = useSharedValue(1);
  useEffect(() => {
    still.value = withTiming(shown ? 0 : 1, fadeTiming(reduced));
    return () => cancelAnimation(still);
  }, [reduced, shown, still]);
  const fade = useAnimatedStyle(() => ({ opacity: still.value }));
  // A person who cannot move has shown the exercise once they have stood there for a moment.
  const held = playing && rounds > 0 && (reduced || live === false);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (!held) return undefined;
    const timer = setTimeout(() => done.current?.(), figure.held);
    return () => clearTimeout(timer);
  }, [held]);
  return (
    <>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, s.clip, fade]}
        {...(shown ? { 'aria-hidden': true, accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const } : { accessible: true, accessibilityRole: 'image' as const, accessibilityLabel: label })}>
        <StillInPlace id={id} explains={live === false} />
      </Animated.View>
      <Turntable move={id} playing={playing && !reduced} rounds={rounds} calm={reduced} turnable onLive={setLive} onDone={onDone} onPhase={onPhase} handle={handle} label={`${label}. Drag sideways to turn.`} testID={testID} />
      {shown && hint && <View style={[s.corner, lying(id) && !corner && s.above, corner]}><IconButton label="Turn the figure" icon="rotate-3d" onPress={() => handle.current?.turn()} /></View>}
    </>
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
  above: { top: figure.corner, bottom: 'auto' },
  creditLine: { minHeight: d.type.credit.lineHeight, alignItems: 'center' },
});
