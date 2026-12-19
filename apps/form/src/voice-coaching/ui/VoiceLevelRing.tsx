// Voice level ring: a calm disc that marks the voice phase. Listening breathes a soft aqua halo; given a real
// measured `level` (0–1) the halo follows it on the `snappy` spring instead. Speaking sends warm ripples outward,
// thinking turns a thin arc, connecting pulses gently. The adapters expose no audio level today (DGR-012), so the
// halo never pretends to be a meter. Reduce Motion: nothing moves; a static ring style and the icon mark the phase.
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import Reanimated, {
  cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withSpring, withTiming,
} from 'react-native-reanimated';
import { Icon, type IconName } from '../../features/shared/icons';
import { fadeTiming, motionDuration, motionEasing, springConfig, timingConfig } from '../../features/shared/motion';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { actionText, L, light, t } from '../../features/shared/tokens';
import { RING_LABEL, type RingPhase } from './presentation';

type Look = { fill: string; ink: string; icon: IconName; halo: string; ring: string; dashed: boolean };

const LOOK: Record<RingPhase, Look> = {
  idle: { fill: t.color.surface, ink: t.color.ink, icon: 'mic', halo: light.color.glowAqua, ring: t.color.controlBorder, dashed: false },
  connecting: { fill: t.color.selection, ink: t.color.ink, icon: 'mic', halo: light.color.glowAqua, ring: t.color.controlBorder, dashed: true },
  listening: { fill: t.color.action, ink: t.color.onAction, icon: 'mic', halo: light.color.glowAqua, ring: actionText, dashed: false },
  processing: { fill: t.color.selection, ink: t.color.ink, icon: 'ellipsis', halo: light.color.glowAqua, ring: actionText, dashed: true },
  speaking: { fill: t.color.surface, ink: actionText, icon: 'volume-2', halo: light.color.glowWarm, ring: actionText, dashed: false },
  paused: { fill: t.color.selection, ink: t.color.ink, icon: 'pause', halo: light.color.glowAqua, ring: t.color.secondary, dashed: false },
  off: { fill: t.color.disabledSurface, ink: t.color.secondary, icon: 'mic-off', halo: light.color.glowAqua, ring: t.color.line, dashed: false },
};

/** Halo reach beyond the disc on each side, and its resting opacity (graphics-only glow colours). */
const REACH = t.space.s16;
const HALO_OPACITY = t.opacity.chromeTrack;
const CYCLE = motionDuration.highlightFade;
const clamp01 = (value: number) => (Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0);

export function VoiceLevelRing({ phase, level = null, size = L.voice.indicator, accessibilityLabel, testID = 'voice-ring' }: {
  phase: RingPhase; level?: number | null; size?: number; accessibilityLabel?: string; testID?: string;
}) {
  const reduce = useReduceMotion();
  const look = LOOK[phase];
  const outer = size + 2 * REACH;
  const grow = outer / size;
  const measured = phase === 'listening' && level !== null;
  const cycle = useSharedValue(0);
  const spin = useSharedValue(0);
  const amount = useSharedValue(0);

  useEffect(() => {
    cancelAnimation(cycle);
    cancelAnimation(spin);
    cycle.value = 0;
    spin.value = 0;
    if (reduce || measured) return undefined;
    if (phase === 'listening' || phase === 'connecting') {
      cycle.value = withRepeat(withTiming(1, timingConfig(CYCLE, false, motionEasing.inOut)), -1, true);
    } else if (phase === 'speaking') {
      cycle.value = withRepeat(withTiming(1, timingConfig(CYCLE, false, motionEasing.out)), -1, false);
    } else if (phase === 'processing') {
      spin.value = withRepeat(withTiming(1, timingConfig(CYCLE, false, motionEasing.linear)), -1, false);
    }
    return () => { cancelAnimation(cycle); cancelAnimation(spin); };
  }, [phase, reduce, measured, cycle, spin]);

  useEffect(() => {
    amount.value = measured && !reduce ? withSpring(clamp01(level ?? 0), springConfig('snappy', reduce)) : withTiming(0, fadeTiming(reduce));
  }, [measured, level, reduce, amount]);

  const breathing = phase === 'listening' || phase === 'connecting';
  const halo = useAnimatedStyle(() => {
    const progress = measured ? amount.value : cycle.value;
    if (phase === 'speaking') return { opacity: HALO_OPACITY * (1 - progress), transform: [{ scale: 1 + (grow - 1) * progress }] };
    if (breathing) return { opacity: HALO_OPACITY * (phase === 'connecting' ? progress : 1), transform: [{ scale: 1 + (grow - 1) * progress }] };
    return { opacity: 0, transform: [{ scale: 1 }] };
  });
  const echo = useAnimatedStyle(() => {
    // The second ripple runs half a cycle behind the first.
    const progress = (cycle.value + 0.5) % 1;
    return phase === 'speaking'
      ? { opacity: HALO_OPACITY * (1 - progress), transform: [{ scale: 1 + (grow - 1) * progress }] }
      : { opacity: 0, transform: [{ scale: 1 }] };
  });
  const arc = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.value * 360}deg` }] }));

  const disc = { width: size, height: size, borderRadius: size / 2, backgroundColor: look.fill };
  const box = { width: outer, height: outer };
  const radius = (size + REACH) / 2;
  const circumference = 2 * Math.PI * radius;
  return (
    <View testID={testID} accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel ?? RING_LABEL[phase]}
      style={[s.box, box]}>
      {reduce ? (
        <View testID={`${testID}-static`} pointerEvents="none"
          style={[s.staticRing, { width: size + REACH, height: size + REACH, borderRadius: (size + REACH) / 2, borderColor: look.ring }, look.dashed && s.dashed]} />
      ) : (
        <View testID={`${testID}-animated`} pointerEvents="none" style={[StyleSheet.absoluteFill, s.center]}>
          <Reanimated.View style={[s.halo, disc, { backgroundColor: look.halo }, halo]} />
          <Reanimated.View style={[s.halo, disc, { backgroundColor: look.halo }, echo]} />
          {phase === 'processing' ? (
            <Reanimated.View testID={`${testID}-arc`} style={[s.halo, { width: size + REACH, height: size + REACH }, arc]}>
              <Svg width={size + REACH} height={size + REACH}>
                <Circle cx={(size + REACH) / 2} cy={(size + REACH) / 2} r={radius - t.stroke.focus} fill="none" stroke={look.ring}
                  strokeWidth={t.stroke.focus} strokeLinecap="round" strokeDasharray={`${circumference / 4} ${circumference}`} />
              </Svg>
            </Reanimated.View>
          ) : null}
        </View>
      )}
      <View testID={`${testID}-disc`} style={[s.center, disc, phase === 'idle' && s.discEdge]}>
        <Icon name={look.icon} size={L.icon.standard} color={look.ink} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center' },
  center: { alignItems: 'center', justifyContent: 'center' },
  halo: { position: 'absolute' },
  staticRing: { position: 'absolute', borderWidth: t.stroke.focus },
  dashed: { borderStyle: 'dashed' },
  discEdge: { borderWidth: t.stroke.control, borderColor: t.color.controlBorder },
});
