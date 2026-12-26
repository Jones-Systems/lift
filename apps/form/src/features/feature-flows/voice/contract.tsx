// What a page and the coach share: page props, the context that says what the coach is looking at, and the
// `Target` wrapper that marks something on a page the coach can look at or change. Pages own how their content
// changes; the coach only needs to know where it is.
import { createContext, useCallback, useContext, useEffect, useRef, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { fadeTiming, motionEasing, timingConfig } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import type { AppState, IntentId, PageId, TargetId } from './model';
import { voice } from './tokens';

export type PageProps = Readonly<{
  app: AppState;
  update: (edit: (app: AppState) => AppState) => void;
  go: (page: PageId) => void;
  /** Opens the coach without the microphone, with a line of its own and its own suggested openers. */
  askCoach: (line?: string, openers?: readonly IntentId[]) => void;
}>;

export type StageApi = Readonly<{
  register: (id: TargetId, node: View | null) => void;
  /** Targets under the coach's eye while it thinks. */
  looking: readonly TargetId[];
  /** The one it is changing right now. */
  working: TargetId | null;
  /** The last change on the current page that can still be undone, once the coach has closed. */
  changed: Readonly<{ mark: string; page: PageId }> | null;
  undo: () => void;
  /** Scrolls a target into the part of the page that is free. */
  reveal: (id: TargetId) => void;
}>;

export const StageContext = createContext<StageApi>({ register: () => undefined, looking: [], working: null, changed: null, undo: () => undefined, reveal: () => undefined });
export const useStage = () => useContext(StageContext);

const SWAY_DEG = 1.4;

/**
 * Wraps a changeable thing. While the coach thinks about it, it sways a little inside a gold ring; when the
 * coach's seed lands on it, it dips and springs back. Under Reduce Motion only the ring fades in and out.
 */
export function Target({ id, children, style, radius = voice.target.radius }: { id: TargetId; children: ReactNode; style?: StyleProp<ViewStyle>; radius?: number }) {
  const { register, looking, working } = useStage();
  const reduce = useReduceMotion();
  const order = looking.indexOf(id);
  const watched = order >= 0;
  const active = working === id;
  const halo = useSharedValue(0);
  const sway = useSharedValue(0);
  const dip = useSharedValue(0);
  const node = useRef<View | null>(null);
  const attach = useCallback((view: View | null) => { node.current = view; register(id, view); }, [id, register]);
  useEffect(() => { halo.value = withTiming(watched || active ? 1 : 0, fadeTiming(reduce)); }, [watched, active, reduce, halo]);
  useEffect(() => {
    if (!watched || reduce) { cancelAnimation(sway); sway.value = withTiming(0, timingConfig(voice.motion.turnOut, reduce)); return undefined; }
    const half = timingConfig(voice.motion.sway, false, motionEasing.inOut);
    sway.value = withDelay(order * 110, withRepeat(withSequence(withTiming(1, half), withTiming(-1, half)), -1, true));
    return () => cancelAnimation(sway);
  }, [watched, order, reduce, sway]);
  useEffect(() => {
    if (!active || reduce) return;
    dip.value = withDelay(voice.motion.flight, withSequence(withTiming(1, timingConfig(90, false)), withSpring(0, voice.motion.hop)));
  }, [active, reduce, dip]);
  const moving = useAnimatedStyle(() => ({ transform: [{ rotate: `${sway.value * SWAY_DEG}deg` }, { scale: 1 - dip.value * 0.07 }] }));
  const lit = useAnimatedStyle(() => ({ opacity: halo.value }));
  return (
    <Animated.View ref={attach as never} collapsable={false} style={[style, moving]}>
      <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[s.halo, { borderRadius: radius + voice.target.halo }, lit]} />
      {children}
    </Animated.View>
  );
}

const s = StyleSheet.create({
  halo: {
    ...StyleSheet.absoluteFill, top: -voice.target.halo, bottom: -voice.target.halo, left: -voice.target.halo, right: -voice.target.halo,
    borderWidth: voice.target.ring, borderCurve: 'continuous', borderColor: voice.color.coach,
  },
});
