// The light. One tone fills the whole screen; when the screen changes, the next tone crosses it like light moving
// over a wall, and a single glow drifts to its new place and rests. Nothing loops except while resting in a workout.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Reanimated, { Easing, cancelAnimation, runOnJS, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { motion, tones, type Tone, type ToneId } from './tokens';

type Layer = { id: number; tone: Tone; forward: boolean; /** Dark follows light, or light follows dark. */ flips: boolean };

export function Light({ tone, forward, still, flat, lean = 0, breathing = 0 }: {
  tone: ToneId; forward: boolean; still: boolean;
  /** "Easier to see" keeps the tone and quietens the glow. */
  flat: boolean;
  /** -1 to 1: an answer can move the light a little, down or up the screen. */
  lean?: number;
  /** Seconds of rest: the light rises through the whole rest and is brightest as it ends. */
  breathing?: number;
}) {
  const [layers, setLayers] = useState<Layer[]>([{ id: 0, tone: tones[tone], forward: true, flips: false }]);
  const last = useRef<ToneId>(tone);
  const next = useRef(1);
  useLayoutEffect(() => {
    if (last.current === tone) return;
    const flips = tones[last.current].deep !== tones[tone].deep;
    last.current = tone;
    const layer = { id: next.current, tone: tones[tone], forward, flips };
    next.current += 1;
    setLayers((all) => [...all.slice(-1), layer]);
  }, [tone, forward]);
  const settle = (id: number) => setLayers((all) => all.filter((l) => l.id >= id));
  return (
    <View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]} pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden aria-hidden>
      {layers.map((layer, i) => (
        <Wash key={layer.id} layer={layer} first={layer.id === 0} still={still} flat={flat} lean={i === layers.length - 1 ? lean : 0} breathing={breathing} onSettled={settle} />
      ))}
    </View>
  );
}

function Wash({ layer, first, still, flat, lean, breathing, onSettled }: {
  layer: Layer; first: boolean; still: boolean; flat: boolean; lean: number; breathing: number; onSettled: (id: number) => void;
}) {
  const { width, height } = useWindowDimensions();
  const { tone, forward, id, flips } = layer;
  const edge = height * motion.feather;
  // It starts part of the way across, so the first words land on their own light and not on the last screen's.
  const t = useSharedValue(first ? 1 : still ? 0 : flips ? motion.flipFrom : forward ? motion.washFrom : motion.washFromBack);
  const glow = useSharedValue(first || still ? 1 : 0);
  const veil = useSharedValue(0);
  const shift = useSharedValue(lean);
  const breath = useSharedValue(0);
  const dawn = useSharedValue(0);
  useEffect(() => {
    if (first) return;
    t.value = withTiming(1, { duration: still ? motion.reduced : flips ? motion.flip : forward ? motion.wash : motion.washBack, easing: Easing.out(Easing.cubic) }, (done) => { if (done) runOnJS(onSettled)(id); });
    // When dark follows light, the whole room dims at once under the sweep, so words are never lost on the old light.
    if (flips && !still) veil.value = withTiming(motion.veil, { duration: motion.veilIn, easing: Easing.out(Easing.quad) });
    glow.value = still ? 1 : withDelay(motion.wash * 0.3, withTiming(1, { duration: motion.drift, easing: Easing.out(Easing.cubic) }));
    // Each layer plays its own arrival once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { shift.value = withTiming(lean, { duration: still ? 0 : motion.drift / 2, easing: Easing.out(Easing.cubic) }); }, [lean, still, shift]);
  useEffect(() => {
    if (!breathing || still) { cancelAnimation(breath); breath.value = withTiming(0, { duration: still ? 0 : motion.wash }); return; }
    breath.value = withRepeat(withTiming(1, { duration: motion.breath, easing: Easing.inOut(Easing.sin) }), -1, true);
    return () => cancelAnimation(breath);
  }, [breathing, still, breath]);

  useEffect(() => {
    if (!breathing || still) { cancelAnimation(dawn); dawn.value = 0; return; }
    dawn.value = 0;
    dawn.value = withTiming(1, { duration: breathing * 1000, easing: Easing.linear });
    return () => cancelAnimation(dawn);
  }, [breathing, still, dawn]);

  const wash = useAnimatedStyle(() => (still
    ? { opacity: t.value, transform: [{ translateY: 0 }] }
    : { opacity: 1, transform: [{ translateY: (forward ? -1 : 1) * (1 - t.value) * (height + edge) }] }));
  const size = Math.max(width, height) * 1.5;
  const light = useAnimatedStyle(() => ({
    opacity: (flat ? 0.4 : 1) * glow.value * (1 - breath.value * 0.4) * (breathing ? 0.55 + 0.45 * dawn.value : 1),
    transform: [
      { translateX: (1 - glow.value) * width * (tone.x > 0.5 ? -0.55 : 0.55) },
      { translateY: (1 - glow.value) * height * (forward ? -0.3 : 0.3) + shift.value * height * 0.16 + (breathing ? 0.5 - dawn.value : 0) * height },
      { scale: 1 + breath.value * 0.32 },
    ],
  }));
  const dim = useAnimatedStyle(() => ({ opacity: veil.value }));
  const base = { position: 'absolute', left: 0, width, height } as const;
  return (
    <View style={StyleSheet.absoluteFill}>
    {flips && !still ? <Reanimated.View style={[base, { top: 0, backgroundColor: tone.base }, dim]} /> : null}
    <Reanimated.View style={[base, { top: 0 }, wash]}>
      <View style={[base, { top: 0, backgroundColor: tone.base }]} />
      {still ? null : (
        <View style={[base, { height: edge, top: forward ? height - 2 : 2 - edge }]}>
          <Svg width="100%" height="100%" viewBox="0 0 10 100" preserveAspectRatio="none">
            <Defs>
              <LinearGradient id={`edge${id}`} x1="0" y1={forward ? '0' : '1'} x2="0" y2={forward ? '1' : '0'}>
                <Stop offset="0" stopColor={tone.base} stopOpacity={1} />
                <Stop offset="0.4" stopColor={tone.base} stopOpacity={0.6} />
                <Stop offset="0.75" stopColor={tone.base} stopOpacity={0.16} />
                <Stop offset="1" stopColor={tone.base} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="10" height="100" fill={`url(#edge${id})`} />
          </Svg>
        </View>
      )}
    </Reanimated.View>
    {/* The glow sits over the wash, not in it, so the crossing edge stays soft. */}
        <Reanimated.View style={[{ position: 'absolute', width: size, height: size, left: tone.x * width - size / 2, top: tone.y * height - size / 2 }, light]}>
          <Svg width="100%" height="100%" viewBox="0 0 100 100">
            <Defs>
              <RadialGradient id={`glow${id}`} cx="50" cy="50" r="50" gradientUnits="userSpaceOnUse">
                <Stop offset="0" stopColor={tone.glow} stopOpacity={tone.strength} />
                <Stop offset="0.35" stopColor={tone.glow} stopOpacity={tone.strength * 0.62} />
                <Stop offset="0.7" stopColor={tone.glow} stopOpacity={tone.strength * 0.16} />
                <Stop offset="1" stopColor={tone.glow} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Rect x="0" y="0" width="100" height="100" fill={`url(#glow${id})`} />
          </Svg>
        </Reanimated.View>
    </View>
  );
}
