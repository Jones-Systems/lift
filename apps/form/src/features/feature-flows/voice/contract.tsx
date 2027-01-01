// What a page and the coach share: page props, the context that says what the coach is looking at, and the
// `Target` wrapper that marks something on a page the coach can look at or change. Pages own how their content
// changes; the coach only needs to know where it is.
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withSpring, withTiming } from 'react-native-reanimated';
import { fadeTiming, motionEasing, timingConfig } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { GradientFill } from '../kit';
import type { AppState, IntentId, PageId, TargetId } from './model';
import { voice } from './tokens';

export type PageProps = Readonly<{
  app: AppState;
  update: (edit: (app: AppState) => AppState) => void;
  go: (page: PageId) => void;
  /** Opens the coach without the microphone, with a line of its own and its own suggested openers. */
  askCoach: (line?: string, openers?: readonly IntentId[]) => void;
}>;

/** A change that can still be put back: what to call it, the page it is on and the things it touched. `back`: it has just been put back, and `mark` says so. */
export type Change = Readonly<{ mark: string; page: PageId; targets: readonly TargetId[]; back?: boolean; /** The change is right there on the page, so the way back needs no words of its own. */ brief?: boolean }>;

export type StageApi = Readonly<{
  register: (id: TargetId, node: View | null) => void;
  /** Targets under the coach's eye while it thinks. */
  looking: readonly TargetId[];
  /** The one it is changing right now. */
  working: TargetId | null;
  /** The last change on the current page that can still be put back, once the coach has closed. */
  changed: Change | null;
  undo: () => void;
  /** Keeps the change and takes its note away. */
  keep: () => void;
  /** Scrolls a target into the part of the page that is free. */
  reveal: (id: TargetId) => void;
  /** Brings the page back to its top. */
  toTop: () => void;
  /** The coach is open over the page. */
  covered: boolean;
}>;

export const StageContext = createContext<StageApi>({
  register: () => undefined, looking: [], working: null, changed: null, undo: () => undefined, keep: () => undefined, reveal: () => undefined, toTop: () => undefined, covered: false,
});
export const useStage = () => useContext(StageContext);

const v = voice.target;

/**
 * Wraps a changeable thing. While the coach thinks about it, an edge of warm light breathes round it. When the coach
 * changes it, the light passes once across it. Under Reduce Motion the edge simply fades in and out.
 */
export function Target({ id, children, style, radius = v.radius }: { id: TargetId; children: ReactNode; style?: StyleProp<ViewStyle>; radius?: number }) {
  const { register, looking, working } = useStage();
  const reduce = useReduceMotion();
  const watched = looking.includes(id);
  const active = working === id;
  const edge = useSharedValue(0);
  const breath = useSharedValue(1);
  const pass = useSharedValue(1);
  const [wide, setWide] = useState(0);
  const node = useRef<View | null>(null);
  const attach = useCallback((view: View | null) => { node.current = view; register(id, view); }, [id, register]);
  useEffect(() => { edge.value = withTiming(watched || active ? 1 : 0, fadeTiming(reduce)); }, [watched, active, reduce, edge]);
  useEffect(() => {
    if (!watched || reduce) { cancelAnimation(breath); breath.value = withTiming(1, fadeTiming(reduce)); return undefined; }
    breath.value = withRepeat(withTiming(v.dim, timingConfig(voice.motion.look, false, motionEasing.inOut)), -1, true);
    return () => cancelAnimation(breath);
  }, [watched, reduce, breath]);
  useEffect(() => {
    if (!active || reduce) return;
    pass.value = 0;
    pass.value = withTiming(1, timingConfig(voice.motion.sweep, false, motionEasing.inOut));
  }, [active, reduce, pass]);
  const lit = useAnimatedStyle(() => ({ opacity: edge.value * breath.value }));
  const sweep = useAnimatedStyle(() => ({ opacity: pass.value >= 1 ? 0 : 1, transform: [{ translateX: -v.sweepWidth + pass.value * (wide + v.sweepWidth) }] }));
  return (
    <View ref={attach} collapsable={false} style={style} onLayout={(event) => setWide(event.nativeEvent.layout.width)}>
      {children}
      <View {...hidden} style={[s.clip, { borderRadius: radius }]}>
        <Animated.View style={[s.sweep, sweep]}><GradientFill stops={v.sweep} horizontal /></Animated.View>
      </View>
      <Animated.View {...hidden} style={[s.edge, { borderRadius: radius + v.reach }, lit]} />
    </View>
  );
}
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const, 'aria-hidden': true as const, pointerEvents: 'none' as const };

/** A small settling press for something that has just landed: goes to 1 from a little below. */
export function useLanding(on: boolean) {
  const reduce = useReduceMotion();
  const p = useSharedValue(1);
  const was = useRef(on);
  useEffect(() => {
    if (on && !was.current && !reduce) { p.value = 0; p.value = withSpring(1, voice.motion.settle); }
    was.current = on;
  }, [on, reduce, p]);
  return useAnimatedStyle(() => ({ transform: [{ scale: 0.92 + p.value * 0.08 }] }));
}

const s = StyleSheet.create({
  edge: { position: 'absolute', top: -v.reach, bottom: -v.reach, left: -v.reach, right: -v.reach, borderWidth: v.line, borderCurve: 'continuous', borderColor: voice.color.action },
  clip: { ...StyleSheet.absoluteFill, overflow: 'hidden', borderCurve: 'continuous' },
  sweep: { position: 'absolute', top: 0, bottom: 0, left: 0, width: v.sweepWidth },
});
