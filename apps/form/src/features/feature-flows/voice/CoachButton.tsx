// The coach itself: a small paper character that never leaves its spot. It is warm yellow, and turns green only
// while the microphone is live. It blinks now and then at rest, leans in on every word it hears, sends seeds
// round itself while it thinks, looks up at the page while it works and hops when it is finished. Under Reduce
// Motion the colour and the face still change; nothing travels.
import { useEffect, useLayoutEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { Icon } from '../../shared/icons';
import { fadeTiming, motionEasing, timingConfig } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { T } from '../kit';
import { flow, t, voice } from './tokens';
import type { Mic, Phase } from './useCoach';

/** Two hand-cut rounds, slightly uneven on purpose, in a 100-unit box. */
const CUT_FRONT = 'M49 3 C71 1 91 15 96 39 C100 63 86 91 60 96 C34 101 9 86 4 59 C0 33 22 5 49 3 Z';
const CUT_BACK = 'M54 2 C78 4 98 24 97 50 C96 76 74 99 47 97 C21 95 1 73 3 47 C5 21 29 0 54 2 Z';
const HAPPY_EYES = 'M2 9 C3 2 9 2 10 9 M22 9 C23 2 29 2 30 9';
const SMILE = 'M3 2 C6 9 14 9 17 2';
const GRIN = 'M2 1 C4 12 18 12 20 1 Z';
const HUM = 'M5 5 C8 6 12 6 15 5';

type Face = 'awake' | 'hearing' | 'musing' | 'working' | 'happy' | 'resting';
const FACE: Record<Phase, Face> = {
  rest: 'awake', ready: 'awake', listening: 'hearing', thinking: 'musing', doing: 'working', done: 'happy', answer: 'awake', undone: 'happy', offline: 'resting',
};
const LOOK: Record<Face, readonly [number, number]> = { awake: [0, 0], hearing: [-1, -1], musing: [2, -4], working: [-3, -5], happy: [0, 0], resting: [0, 1] };

const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const, pointerEvents: 'none' as const };

export function CoachButton({ phase, mic, beat, toss, sending, label, caption, busy, onPress }: {
  phase: Phase; mic: Mic;
  /** Goes up with every word heard. */
  beat: number;
  /** Goes up with every seed tossed. */
  toss: number;
  /** There is typed text to send, so the face steps aside for the send arrow. */
  sending: boolean;
  label: string; caption: string; busy: boolean; onPress: () => void;
}) {
  const reduce = useReduceMotion();
  const live = phase === 'listening';
  const face: Face = mic === 'off' && (phase === 'rest' || phase === 'ready') ? 'resting' : FACE[phase];
  const green = useSharedValue(live ? 1 : 0);
  const size = useSharedValue(1);
  const hop = useSharedValue(0);
  const squash = useSharedValue(0);
  const spin = useSharedValue(0);
  const orbit = useSharedValue(0);
  const thinking = phase === 'thinking';

  useEffect(() => { green.value = withTiming(live ? 1 : 0, fadeTiming(reduce)); }, [live, reduce, green]);
  // Hello: one small hop when a page opens.
  useLayoutEffect(() => {
    if (reduce) return;
    size.value = 0.7;
    size.value = withSpring(1, voice.motion.hop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (reduce) return;
    if (live) size.value = withSpring(1.1, voice.motion.hop);
    else size.value = withSpring(1, voice.motion.hop);
  }, [live, reduce, size]);
  useEffect(() => {
    if (reduce || !beat) return;
    squash.value = withSequence(withTiming(1, timingConfig(70, false)), withSpring(0, voice.motion.hop));
  }, [beat, reduce, squash]);
  useEffect(() => {
    if (reduce || !toss) return;
    squash.value = withSequence(withTiming(-1, timingConfig(80, false)), withSpring(0, voice.motion.hop));
    hop.value = withSequence(withTiming(0.55, timingConfig(110, false)), withSpring(0, voice.motion.hop));
  }, [toss, reduce, squash, hop]);
  useEffect(() => {
    if (reduce || (phase !== 'done' && phase !== 'undone')) return;
    hop.value = withSequence(withTiming(1, timingConfig(170, false)), withSpring(0, voice.motion.hop));
  }, [phase, reduce, hop]);
  // The back cut turns slowly while the coach is busy, so its edge is alive; at rest it holds still.
  const moving = !reduce && (live || thinking);
  useEffect(() => {
    if (!moving) { cancelAnimation(spin); return undefined; }
    spin.value = withRepeat(withTiming(spin.value + 1, timingConfig(voice.motion.orbit, false, motionEasing.linear)), -1, false);
    return () => cancelAnimation(spin);
  }, [moving, spin]);
  useEffect(() => {
    if (!thinking || reduce) { cancelAnimation(orbit); orbit.value = 0; return undefined; }
    orbit.value = withRepeat(withTiming(1, timingConfig(voice.motion.orbitFast, false, motionEasing.linear)), -1, false);
    return () => cancelAnimation(orbit);
  }, [thinking, reduce, orbit]);

  const body = useAnimatedStyle(() => ({
    transform: [{ translateY: -hop.value * voice.coach.hop }, { scaleX: size.value * (1 - squash.value * 0.05) }, { scaleY: size.value * (1 + squash.value * 0.08) }],
  }));
  const back = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.value * 360}deg` }, { scale: 1.1 + Math.max(0, squash.value) * 0.16 }] }));
  const yellow = useAnimatedStyle(() => ({ opacity: 1 - green.value }));
  const lit = useAnimatedStyle(() => ({ opacity: green.value }));
  const ring = useAnimatedStyle(() => ({ transform: [{ rotate: `${orbit.value * 360}deg` }] }));

  return (
    <Pressable testID="voice-disc" accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ busy, selected: live }} onPress={onPress} style={s.target}>
      {({ pressed }) => (
        <>
          {live ? <Ripples beat={beat} still={reduce} /> : null}
          <Animated.View style={[s.body, body, pressed && s.pressed]} {...hidden}>
            <Animated.View style={[s.layer, back]}>
              <Animated.View style={[s.layer, yellow]}><Cut path={CUT_BACK} color={voice.color.coachSoft} /></Animated.View>
              <Animated.View style={[s.layer, lit]}><Cut path={CUT_BACK} color={voice.color.liveSoft} soft /></Animated.View>
            </Animated.View>
            <View style={[s.layer, s.lift, live ? s.liftLive : null]} />
            <Animated.View style={[s.layer, yellow]}><Cut path={CUT_FRONT} color={voice.color.coach} /></Animated.View>
            <Animated.View testID={live ? 'voice-disc-glow' : undefined} style={[s.layer, lit]}><Cut path={CUT_FRONT} color={voice.color.live} /></Animated.View>
            {sending
              ? <View style={[s.layer, s.centre]}><Icon name="send" color={voice.color.coachInk} /></View>
              : <FaceParts face={face} beat={squash} />}
          </Animated.View>
          {thinking ? (
            <Animated.View testID="voice-orbit" style={[s.layer, s.orbit, ring]} {...hidden}>
              {[0, 120, 240].map((angle, index) => (
                <View key={angle} style={[s.orbitArm, { transform: [{ rotate: `${angle}deg` }] }]}>
                  <View style={[s.orbitSeed, index === 1 ? s.orbitSeedAlt : null]} />
                </View>
              ))}
            </Animated.View>
          ) : null}
          {mic === 'off' && !sending ? <View style={s.badge} {...hidden}><Icon name="mic-off" size="inline" color={t.color.ink} /></View> : null}
          <View style={s.captionSpot} {...hidden}>
            <T role="caption" fixed numberOfLines={1} testID="voice-disc-caption" style={[s.caption, live ? s.captionLive : null]}>{caption}</T>
          </View>
        </>
      )}
    </Pressable>
  );
}

function Cut({ path, color, soft }: { path: string; color: string; soft?: boolean }) {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 100 100">
      <Path d={path} fill={color} fillOpacity={soft ? 0.35 : 1} />
    </Svg>
  );
}

/** Two eyes and a mouth. Eyes look where the coach is looking and blink now and then; the mouth opens on each word. */
function FaceParts({ face, beat }: { face: Face; beat: SharedValue<number> }) {
  const reduce = useReduceMotion();
  const [lookX, lookY] = LOOK[face];
  const x = useSharedValue(lookX);
  const y = useSharedValue(lookY);
  const lid = useSharedValue(1);
  useEffect(() => {
    const go = reduce ? timingConfig(0, true) : timingConfig(200, false);
    x.value = withTiming(lookX, go);
    y.value = withTiming(lookY, go);
  }, [lookX, lookY, reduce, x, y]);
  useEffect(() => {
    if (reduce || face === 'happy' || face === 'resting') { lid.value = 1; return undefined; }
    let id: ReturnType<typeof setTimeout>;
    const next = (wait: number) => {
      id = setTimeout(() => {
        lid.value = withSequence(withTiming(0.12, timingConfig(70, false)), withDelay(30, withTiming(1, timingConfig(120, false))));
        next(voice.motion.blinkEvery * (0.7 + Math.random() * 0.8));
      }, wait);
    };
    next(voice.motion.blinkEvery * 0.4);
    return () => clearTimeout(id);
  }, [face, reduce, lid]);
  const eyes = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { translateY: y.value }, { scaleY: lid.value }] }));
  const mouth = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * 0.7 }, { translateY: y.value * 0.6 }, { scaleY: 1 + Math.max(0, beat.value) * 0.9 }] }));
  const ink = face === 'hearing' ? voice.color.liveInk : voice.color.coachInk;
  return (
    <>
      <Animated.View style={[s.eyes, eyes]}>
        {face === 'happy' ? (
          <Svg width={voice.coach.eyeW * 2 + voice.coach.eyeGap + 4} height={voice.coach.eyeH} viewBox="0 0 32 11">
            <Path d={HAPPY_EYES} stroke={ink} strokeWidth={3.4} strokeLinecap="round" fill="none" />
          </Svg>
        ) : (
          <>
            <View style={[s.eye, { backgroundColor: ink }, face === 'resting' ? s.eyeShut : null]} />
            <View style={[s.eye, { backgroundColor: ink }, face === 'resting' ? s.eyeShut : null]} />
          </>
        )}
      </Animated.View>
      <Animated.View style={[s.mouth, mouth]}>
        <Svg width={voice.coach.mouthW} height={voice.coach.mouthH} viewBox="0 0 21 12">
          {face === 'happy' || face === 'hearing'
            ? <Path d={GRIN} fill={ink} />
            : <Path d={face === 'awake' || face === 'working' ? SMILE : HUM} stroke={ink} strokeWidth={3} strokeLinecap="round" fill="none" />}
        </Svg>
      </Animated.View>
    </>
  );
}

/** Rings of sound: each word heard sends one out from the coach. Under Reduce Motion one ring simply stays. */
function Ripples({ beat, still }: { beat: number; still: boolean }) {
  return (
    <View testID="voice-disc-halo" style={s.ripples} {...hidden}>
      {still ? <View style={[s.ripple, s.rippleStill]} /> : [0, 1, 2].map((slot) => <Ripple key={slot} on={beat % 3 === slot} beat={beat} />)}
    </View>
  );
}

function Ripple({ on, beat }: { on: boolean; beat: number }) {
  const p = useSharedValue(1);
  useEffect(() => {
    if (!on) return;
    p.value = 0;
    p.value = withTiming(1, timingConfig(voice.motion.ring, false));
  }, [on, beat, p]);
  const style = useAnimatedStyle(() => ({ opacity: (1 - p.value) * 0.55, transform: [{ scale: 1 + p.value * (voice.coach.ringScale - 1) }] }));
  return <Animated.View style={[s.ripple, style]} />;
}

const s = StyleSheet.create({
  target: { width: voice.coach.target, height: voice.coach.target, alignItems: 'center', justifyContent: 'center', marginBottom: voice.coach.raise * 2 },
  body: { width: voice.coach.size, height: voice.coach.size },
  pressed: { opacity: flow.opacity.pressed },
  layer: { ...StyleSheet.absoluteFill },
  centre: { alignItems: 'center', justifyContent: 'center' },
  lift: { borderRadius: voice.coach.size, boxShadow: voice.shadow.coach, margin: voice.frame.hair },
  liftLive: { boxShadow: voice.shadow.live },
  eyes: { position: 'absolute', left: 0, right: 0, top: voice.coach.eyeTop, height: voice.coach.eyeH, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: voice.coach.eyeGap },
  eye: { width: voice.coach.eyeW, height: voice.coach.eyeH, borderRadius: voice.coach.eyeW },
  eyeShut: { height: voice.coach.eyeShut, width: voice.coach.eyeH },
  mouth: { position: 'absolute', left: 0, right: 0, top: voice.coach.mouthTop, alignItems: 'center' },
  orbit: { margin: -voice.coach.orbitOut },
  orbitArm: { ...StyleSheet.absoluteFill, alignItems: 'center' },
  orbitSeed: { width: voice.coach.orbitSeed, height: voice.coach.orbitSeed, borderRadius: voice.coach.orbitSeed, backgroundColor: voice.color.cheek },
  orbitSeedAlt: { backgroundColor: voice.color.coach },
  ripples: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  ripple: { position: 'absolute', width: voice.coach.ring, height: voice.coach.ring, borderRadius: voice.coach.ring, backgroundColor: voice.color.liveSoft },
  rippleStill: { opacity: voice.coach.ringStill, transform: [{ scale: 1.3 }] },
  badge: {
    position: 'absolute', top: 0, right: 0, width: voice.coach.badge, height: voice.coach.badge, borderRadius: voice.coach.badge, alignItems: 'center', justifyContent: 'center',
    backgroundColor: voice.color.surface, boxShadow: voice.shadow.card,
  },
  captionSpot: { position: 'absolute', bottom: voice.coach.label.bottom, left: -voice.coach.label.reach, right: -voice.coach.label.reach, alignItems: 'center' },
  caption: {
    paddingHorizontal: voice.coach.label.paddingX, paddingVertical: voice.coach.label.paddingY, borderRadius: t.radius.capsule, overflow: 'hidden',
    backgroundColor: voice.color.surface, boxShadow: voice.shadow.card, color: t.color.ink,
  },
  captionLive: { backgroundColor: t.color.actionPressed, color: t.color.onAction },
});
