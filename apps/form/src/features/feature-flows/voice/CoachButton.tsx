// The coach's button, which never leaves its spot: a round of warm paper carrying a small voice, five soft bars.
// It is yellow, and turns green only while the microphone is live. The bars reach up on every word it hears, roll
// while it thinks, climb while it works and settle into a tick when it has finished. Under Reduce Motion the
// colour and the bars still change; nothing travels.
import { useEffect, useLayoutEffect, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { Icon } from '../../shared/icons';
import { fadeTiming, motionEasing, timingConfig } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { T } from '../kit';
import { useSaidStyle } from './CoachPanel';
import { flow, t, voice } from './tokens';
import type { Mic, Phase } from './useCoach';

/** Two hand-cut rounds, slightly uneven on purpose, in a 100-unit box. */
const CUT_FRONT = 'M49 3 C71 1 91 15 96 39 C100 63 86 91 60 96 C34 101 9 86 4 59 C0 33 22 5 49 3 Z';
const CUT_BACK = 'M54 2 C78 4 98 24 97 50 C96 76 74 99 47 97 C21 95 1 73 3 47 C5 21 29 0 54 2 Z';
type Mood = 'ready' | 'listening' | 'thinking' | 'working' | 'caring' | 'asleep';
const MOOD: Record<Phase, Mood> = {
  rest: 'ready', ready: 'ready', listening: 'listening', thinking: 'thinking', doing: 'working', done: 'ready', answer: 'ready', undone: 'ready', offline: 'asleep',
};

const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const, pointerEvents: 'none' as const };

export function CoachButton({ phase, mic, beat, toss, nudge, calm, sending, label, caption, busy, onPress }: {
  phase: Phase; mic: Mic;
  /** Goes up with every word heard. */
  beat: number;
  /** Goes up with every seed tossed. */
  toss: number;
  /** Goes up when a tap finds the coach busy: it dips to say it noticed. */
  nudge: number;
  /** Someone is unwell or sore: a low, quiet voice and no tick. */
  calm: boolean;
  /** There is typed text to send, so the voice steps aside for the send arrow. */
  sending: boolean;
  label: string; caption: string; busy: boolean; onPress: () => void;
}) {
  const reduce = useReduceMotion();
  const captionSize = useSaidStyle('caption', voice.coach.label.cap);
  const live = phase === 'listening';
  const mood: Mood = mic === 'off' && (phase === 'rest' || phase === 'ready') ? 'asleep' : calm && phase !== 'listening' ? 'caring' : MOOD[phase];
  const word = useSharedValue(0);
  const reachUp = useSharedValue(0);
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
    squash.value = withSequence(withTiming(1, timingConfig(70, false)), withSpring(0, voice.motion.soft));
    word.value = withSequence(withTiming(1, timingConfig(80, false)), withSpring(0, voice.motion.soft));
  }, [beat, reduce, squash, word]);
  useEffect(() => {
    if (reduce || !toss) return;
    reachUp.value = withSequence(withTiming(1, timingConfig(110, false)), withSpring(0, voice.motion.soft));
    hop.value = withSequence(withTiming(0.6, timingConfig(110, false)), withSpring(0, voice.motion.soft));
  }, [toss, reduce, reachUp, hop]);
  useEffect(() => {
    if (reduce || !nudge) return;
    squash.value = withSequence(withTiming(-1, timingConfig(90, false)), withSpring(0, voice.motion.hop));
  }, [nudge, reduce, squash]);
  useEffect(() => {
    if (reduce || (phase !== 'done' && phase !== 'undone')) return;
    hop.value = withSequence(withTiming(1, timingConfig(170, false)), withSpring(0, voice.motion.soft));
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
              : phase === 'done' && !calm
                ? <Settled><Icon name="check" size={voice.coach.check} color={voice.color.coachInk} /></Settled>
                : <Voice mood={mood} word={word} toss={reachUp} />}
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
            <T role="caption" fixed numberOfLines={1} testID="voice-disc-caption" style={[captionSize, s.caption, live ? s.captionLive : null]}>{caption}</T>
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

/**
 * The coach's voice, as five soft bars. At rest a ripple passes through them now and then; they reach up on every
 * word heard, draw in to a rolling row of dots while the coach thinks, and climb while it works.
 */
function Voice({ mood, word, toss }: { mood: Mood; word: SharedValue<number>; toss: SharedValue<number> }) {
  const reduce = useReduceMotion();
  const roll = useSharedValue(0);
  const ripple = useSharedValue(0);
  useEffect(() => {
    if (mood !== 'thinking' || reduce) { cancelAnimation(roll); roll.value = 0; return undefined; }
    roll.value = withRepeat(withTiming(1, timingConfig(voice.motion.roll, false, motionEasing.linear)), -1, false);
    return () => cancelAnimation(roll);
  }, [mood, reduce, roll]);
  useEffect(() => {
    if (reduce || mood !== 'ready') { ripple.value = 0; return undefined; }
    let id: ReturnType<typeof setTimeout>;
    const next = (wait: number) => {
      id = setTimeout(() => {
        ripple.value = 0;
        ripple.value = withTiming(1, timingConfig(voice.motion.ripple, false, motionEasing.linear));
        next(voice.motion.rippleEvery * (0.8 + Math.random() * 0.5));
      }, wait);
    };
    next(voice.motion.rippleEvery * 0.4);
    return () => clearTimeout(id);
  }, [mood, reduce, ripple]);
  return (
    <View style={s.voice}>
      {[0, 1, 2, 3, 4].map((index) => <Bar key={index} index={index} mood={mood} word={word} toss={toss} roll={roll} ripple={ripple} />)}
    </View>
  );
}

function Bar({ index, mood, word, toss, roll, ripple }: { index: number; mood: Mood; word: SharedValue<number>; toss: SharedValue<number>; roll: SharedValue<number>; ripple: SharedValue<number> }) {
  const reduce = useReduceMotion();
  const b = voice.coach.bars;
  const tall = useSharedValue<number>(b.shapes[mood][index]);
  useEffect(() => { tall.value = reduce ? withTiming(b.shapes[mood][index], fadeTiming(true)) : withDelay(index * voice.motion.barStep, withSpring(b.shapes[mood][index], voice.motion.soft)); }, [mood, index, reduce, tall, b]);
  // Two caps slide apart to make the bar longer, so its round ends never stretch.
  const reach = useDerivedValue(() => {
    const passing = Math.max(0, 1 - Math.abs(ripple.value * 7 - 1 - index) / 1.4);
    return Math.min(b.most, tall.value + word.value * b.word[index] + toss.value * b.toss + (ripple.value > 0 && ripple.value < 1 ? passing * b.ripple : 0));
  });
  const lift = useDerivedValue(() => (roll.value > 0 ? -Math.max(0, Math.sin((roll.value - index * 0.12) * Math.PI * 2)) * b.roll : 0));
  const top = useAnimatedStyle(() => ({ transform: [{ translateY: lift.value - (reach.value - b.width) / 2 }] }));
  const bottom = useAnimatedStyle(() => ({ transform: [{ translateY: lift.value + (reach.value - b.width) / 2 }] }));
  const middle = useAnimatedStyle(() => ({ transform: [{ translateY: lift.value }, { scaleY: Math.max(0, reach.value - b.width) }] }));
  const ink = { backgroundColor: mood === 'listening' ? voice.color.liveInk : voice.color.coachInk };
  return (
    <View style={s.bar}>
      <Animated.View style={[s.cap, ink, top]} />
      <Animated.View style={[s.stem, ink, middle]} />
      <Animated.View style={[s.cap, ink, bottom]} />
    </View>
  );
}

/** The finished tick, set down once. */
function Settled({ children }: { children: ReactNode }) {
  const reduce = useReduceMotion();
  const size = useSharedValue(reduce ? 1 : 0.4);
  useEffect(() => { size.value = reduce ? 1 : withSpring(1, voice.motion.hop); }, [reduce, size]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: size.value }] }));
  return <Animated.View style={[s.layer, s.centre, s.settled, style]}>{children}</Animated.View>;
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
  settled: { bottom: voice.coach.bars.low },
  voice: { position: 'absolute', left: 0, right: 0, top: 0, bottom: voice.coach.bars.low, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: voice.coach.bars.gap },
  bar: { width: voice.coach.bars.width, height: voice.coach.bars.width },
  cap: { ...StyleSheet.absoluteFill, borderRadius: voice.coach.bars.width },
  stem: { position: 'absolute', left: 0, right: 0, top: (voice.coach.bars.width - voice.coach.bars.unit) / 2, height: voice.coach.bars.unit },
  orbit: { margin: -voice.coach.orbitOut },
  orbitArm: { ...StyleSheet.absoluteFill, alignItems: 'center' },
  orbitSeed: { width: voice.coach.orbitSeed, height: voice.coach.orbitSeed, borderRadius: voice.coach.orbitSeed, backgroundColor: voice.color.seedAlt },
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
