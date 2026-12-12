// The step change: the incoming screen travels 24 pt and fades in while the outgoing one travels the other way
// and fades out. Both layers stay mounted for the change, keyed by screen, so neither loses its own state and
// nothing on either remounts. A new step mid-flight retargets: the earlier outgoing layer is dropped at once,
// the current incoming layer becomes outgoing from where it is, and the new one starts. Input is never blocked:
// the incoming screen is live from its first frame, and the outgoing layer is inert and hidden from VoiceOver.
// Each layer owns its ScrollView, so a new screen always starts at the top.
//
// Reduce Motion is read live. When it turns on mid-step, travel stops at once: the incoming layer lands at rest
// and finishes on the short Reduce Motion crossfade, and the outgoing layer (already inert) is dropped.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Reanimated, { cancelAnimation, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { fadeTiming, springConfig } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { STEP_TRAVEL } from './motionLocal';

export type StepDirection = 'forward' | 'back';
type LayerState = { key: string; id: number; phase: 'in' | 'out'; direction: StepDirection; animateIn: boolean };

export function StepTransition({ stepKey, direction, render, bottomInset = 0 }: {
  stepKey: string; direction: StepDirection; render: (key: string) => ReactNode;
  /** Breathing room under the last line of every screen, so it never sits flush against the footer. */
  bottomInset?: number;
}) {
  const next = useRef(1);
  const [layers, setLayers] = useState<LayerState[]>([{ key: stepKey, id: 0, phase: 'in', direction, animateIn: false }]);
  const current = layers.find(layer => layer.phase === 'in');
  useLayoutEffect(() => {
    if (current?.key === stepKey) return;
    setLayers(existing => [
      // The earlier outgoing layer is gone at once; the incoming one leaves from its current values.
      ...existing.filter(layer => layer.phase === 'in').map(layer => ({ ...layer, phase: 'out' as const, direction })),
      { key: stepKey, id: next.current++, phase: 'in', direction, animateIn: true },
    ]);
  }, [stepKey]);
  const drop = (id: number) => setLayers(existing => existing.filter(layer => layer.id !== id));
  return (
    <View style={s.fill}>
      {layers.map(layer => (
        <Layer key={layer.id} layer={layer} bottomInset={bottomInset} onGone={() => drop(layer.id)}>{render(layer.key)}</Layer>
      ))}
    </View>
  );
}

function Layer({ layer, bottomInset, onGone, children }: { layer: LayerState; bottomInset: number; onGone: () => void; children: ReactNode }) {
  const reduce = useReduceMotion();
  const sign = layer.direction === 'forward' ? 1 : -1;
  const x = useSharedValue(layer.animateIn && !reduce ? sign * STEP_TRAVEL : 0);
  const opacity = useSharedValue(layer.animateIn ? 0 : 1);
  const mounted = useRef(true);
  const motionSeen = useRef(reduce);
  useEffect(() => () => { mounted.current = false; }, []);
  useEffect(() => {
    if (layer.phase === 'in') {
      if (!layer.animateIn) return;
      x.value = withSpring(0, springConfig('smooth', reduce));
      opacity.value = withTiming(1, fadeTiming(reduce));
      return;
    }
    // Leaving. Reduce Motion: opacity only.
    const gone = () => { if (mounted.current) onGone(); };
    x.value = reduce ? 0 : withSpring(-sign * STEP_TRAVEL, springConfig('smooth', reduce));
    opacity.value = withTiming(0, fadeTiming(reduce), finished => { if (finished) scheduleOnRN(gone); });
  }, [layer.phase]);
  useEffect(() => {
    if (motionSeen.current === reduce) return;
    motionSeen.current = reduce;
    if (!reduce) return;
    // Reduce Motion came on mid-step: no layer may keep travelling.
    cancelAnimation(x);
    x.value = 0;
    cancelAnimation(opacity);
    if (layer.phase === 'out') {
      opacity.value = 0;
      if (mounted.current) onGone();
      return;
    }
    opacity.value = withTiming(1, fadeTiming(true));
  }, [reduce]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value, transform: [{ translateX: x.value }] }));
  const outgoing = layer.phase === 'out';
  return (
    <Reanimated.View testID={outgoing ? 'a-step-layer-out' : 'a-step-layer-in'} style={[StyleSheet.absoluteFill, style]} pointerEvents={outgoing ? 'none' : 'auto'}
      accessibilityElementsHidden={outgoing} importantForAccessibility={outgoing ? 'no-hide-descendants' : 'auto'}>
      <ScrollView style={s.fill} contentContainerStyle={{ paddingBottom: bottomInset }} keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="never" showsVerticalScrollIndicator={false}>
        {children}
      </ScrollView>
    </Reanimated.View>
  );
}

const s = StyleSheet.create({ fill: { flex: 1 } });
