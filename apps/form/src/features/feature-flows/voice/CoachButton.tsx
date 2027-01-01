// The coach's button, which never leaves its spot. On the page it is pale green beside the main action; on the
// coach's own sheet it is solid green and becomes the microphone, or Send as soon as there are words. Its five fine bars are the
// coach's voice: they lift with every word heard, travel while it thinks and settle into a tick when it has finished.
// Under Reduce Motion the bars and colours still change; nothing travels.
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation, interpolateColor, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import { Icon } from '../../shared/icons';
import { fadeTiming, motionEasing, timingConfig } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { T, useFlowEnv } from '../kit';
import { voice } from './tokens';
import { Turn } from './turn';
import { faceOf, hidden, stateOf, useCapped } from './ui';
import type { Mic, Phase } from './useCoach';

const c = voice.coach;
type Mood = keyof typeof c.bars.shape;
const MOOD: Record<Phase, Mood> = {
  rest: 'ready', ready: 'ready', listening: 'listening', thinking: 'thinking', doing: 'working', done: 'ready', answer: 'ready', undone: 'ready', offline: 'asleep',
};

export function CoachButton({ phase, mic, beat, nudge, calm, sending, label, caption, busy, onPress }: {
  phase: Phase; mic: Mic;
  /** Goes up with every word heard. */
  beat: number;
  /** Goes up when a tap finds the coach busy: it answers with a small nod instead of doing nothing. */
  nudge: number;
  calm: boolean; sending: boolean; label: string; caption: string; busy: boolean; onPress: () => void;
}) {
  const { compact } = useFlowEnv();
  const reduce = useReduceMotion();
  const open = phase !== 'rest';
  const live = phase === 'listening';
  const size = useCapped('button', compact ? 1 : 1.15);
  const ink = open ? voice.color.onAction : voice.color.onCoach;
  const green = useSharedValue(open ? 1 : 0);
  const nod = useSharedValue(0);
  useEffect(() => { green.value = withTiming(open ? 1 : 0, fadeTiming(reduce)); }, [open, reduce, green]);
  useEffect(() => {
    if (!nudge || reduce) return;
    nod.value = withSequence(withTiming(1, timingConfig(90, false)), withSpring(0, voice.motion.settle));
  }, [nudge, reduce, nod]);
  const body = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(green.value, [0, 1], [voice.color.coach, voice.color.action]), transform: [{ translateY: nod.value * 3 }] }));
  const mood: Mood = mic === 'off' && !sending ? 'asleep' : calm ? 'caring' : MOOD[phase];
  return (
    <Pressable testID="voice-disc" accessibilityRole="button" accessibilityLabel={label} {...stateOf({ busy, pressed: live })} onPress={onPress} style={[s.target, { width: compact ? c.widthCompact : c.width }]}>
      {({ pressed }) => (
        <>
          {live ? <Halo beat={beat} still={reduce} /> : null}
          <Animated.View testID={live ? 'voice-disc-glow' : undefined} style={[s.body, open ? null : s.raised, body, pressed && s.pressed]} {...hidden}>
            {sending ? <Icon name="send" size={c.icon} color={ink} />
                : mic === 'off' && open ? <Icon name="mic-off" size={c.icon} color={ink} />
                  : <Voice mood={mood} beat={beat} color={ink} />}
            <Turn face={caption} roll="start"><T role="button" fixed numberOfLines={1} style={[faceOf('button'), size, { color: ink }]}>{caption}</T></Turn>
          </Animated.View>
        </>
      )}
    </Pressable>
  );
}

/** A soft edge round the button, only while the microphone is live. It widens with every word. */
function Halo({ beat, still }: { beat: number; still: boolean }) {
  const p = useSharedValue(still ? c.haloStill : 0);
  useEffect(() => {
    if (still) return undefined;
    p.value = withRepeat(withTiming(1, timingConfig(voice.motion.halo, false, motionEasing.inOut)), -1, true);
    return () => cancelAnimation(p);
  }, [still, p]);
  const word = useSharedValue(0);
  useEffect(() => { if (beat && !still) word.value = withSequence(withTiming(1, timingConfig(90, false)), withSpring(0, voice.motion.soft)); }, [beat, still, word]);
  const style = useAnimatedStyle(() => { const out = 3 + p.value * (c.halo - 4) * 0.6 + word.value * 5; return { top: -out, bottom: -out, left: -out, right: -out }; });
  return <Animated.View testID="voice-disc-halo" pointerEvents="none" style={[s.halo, style]} {...hidden} />;
}

/** Five fine bars. One slow clock runs them all, so they move as one voice. */
export function Voice({ mood, beat, color }: { mood: Mood; beat: number; color: string }) {
  const reduce = useReduceMotion();
  const clock = useSharedValue(0);
  const word = useSharedValue(0);
  const moves = c.bars.sway[mood] > 0 && !reduce;
  useEffect(() => {
    if (!moves) { cancelAnimation(clock); clock.value = 0; return undefined; }
    clock.value = 0;
    clock.value = withRepeat(withTiming(1, timingConfig(voice.motion.wave, false, motionEasing.linear)), -1, false);
    return () => cancelAnimation(clock);
  }, [moves, clock]);
  useEffect(() => {
    if (!beat || reduce) return;
    word.value = withSequence(withTiming(1, timingConfig(80, false)), withSpring(0, voice.motion.soft));
  }, [beat, reduce, word]);
  return <View style={s.bars}>{c.bars.word.map((_reach, index) => <Bar key={index} index={index} mood={mood} clock={clock} word={word} beat={beat} color={color} />)}</View>;
}

function Bar({ index, mood, clock, word, beat, color }: { index: number; mood: Mood; clock: SharedValue<number>; word: SharedValue<number>; beat: number; color: string }) {
  const reduce = useReduceMotion();
  const k = c.bars;
  const shape = k.shape[mood][index];
  const sway = k.sway[mood];
  // Each word leans on different bars, as real speech does.
  const reach = k.word[(index + beat * 2) % k.word.length];
  const base = useSharedValue<number>(shape);
  useEffect(() => { base.value = reduce ? withTiming(shape, fadeTiming(true)) : withSpring(shape, voice.motion.settle); }, [shape, reduce, base]);
  const style = useAnimatedStyle(() => ({ height: Math.max(k.least, Math.min(k.high, base.value + sway * Math.sin(2 * Math.PI * (clock.value - index * 0.17)) + word.value * reach)) }));
  return <Animated.View style={[s.bar, { backgroundColor: color }, style]} />;
}

const s = StyleSheet.create({
  /** The keyboard's ring follows the shape of the button. */
  target: { borderRadius: c.radius, borderCurve: 'continuous' },
  body: { height: c.height, borderRadius: c.radius, overflow: 'hidden', borderCurve: 'continuous', paddingHorizontal: c.paddingX, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: c.gap },
  raised: { boxShadow: voice.shadow.coach },
  pressed: { transform: [{ scale: c.press }] },
  halo: { position: 'absolute', borderRadius: c.radius + c.halo, backgroundColor: voice.color.liveHalo },
  bars: { height: c.bars.high, flexDirection: 'row', alignItems: 'center', gap: c.bars.gap },
  bar: { width: c.bars.width, borderRadius: c.bars.width },
});
