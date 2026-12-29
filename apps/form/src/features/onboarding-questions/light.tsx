// The light. One tone fills the whole screen; when the screen changes, the next tone crosses it like light moving
// over a wall, and a single glow drifts to its new place and rests. Nothing loops except while resting in a workout.
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Reanimated, { Easing, cancelAnimation, runOnJS, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { motion, tones, type Tone, type ToneId } from './tokens';

type Layer = { id: number; tone: Tone; forward: boolean };

export function Light({ tone, forward, still, flat, lean = 0, breathing = false }: {
  tone: ToneId; forward: boolean; still: boolean;
  /** "Easier to see" keeps the tone and quietens the glow. */
  flat: boolean;
  /** -1 to 1: an answer can move the light a little, down or up the screen. */
  lean?: number; breathing?: boolean;
}) {
  const [layers, setLayers] = useState<Layer[]>([{ id: 0, tone: tones[tone], forward: true }]);
  const last = useRef<ToneId>(tone);
  const next = useRef(1);
  useEffect(() => {
    if (last.current === tone) return;
    last.current = tone;
    const layer = { id: next.current, tone: tones[tone], forward };
    next.current += 1;
    setLayers((all) => [...all.slice(-1), layer]);
  }, [tone, forward]);
  const settle = (id: number) => setLayers((all) => all.filter((l) => l.id >= id));
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden aria-hidden>
      {layers.map((layer, i) => (
        <Wash key={layer.id} layer={layer} first={layer.id === 0} still={still} flat={flat} lean={i === layers.length - 1 ? lean : 0} breathing={breathing} onSettled={settle} />
      ))}
    </View>
  );
}

function Wash({ layer, first, still, flat, lean, breathing, onSettled }: {
  layer: Layer; first: boolean; still: boolean; flat: boolean; lean: number; breathing: boolean; onSettled: (id: number) => void;
}) {
  const { width, height } = useWindowDimensions();
  const { tone, forward, id } = layer;
  const edge = height * motion.feather;
  const t = useSharedValue(first ? 1 : 0);
  const glow = useSharedValue(first || still ? 1 : 0);
  const shift = useSharedValue(lean);
  const breath = useSharedValue(0);
  useEffect(() => {
    if (first) return;
    t.value = withTiming(1, { duration: still ? motion.reduced : motion.wash, easing: Easing.out(Easing.cubic) }, (done) => { if (done) runOnJS(onSettled)(id); });
    glow.value = withTiming(1, { duration: still ? 0 : motion.drift, easing: Easing.out(Easing.cubic) });
    // Each layer plays its own arrival once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { shift.value = withTiming(lean, { duration: still ? 0 : motion.drift / 2, easing: Easing.out(Easing.cubic) }); }, [lean, still, shift]);
  useEffect(() => {
    if (!breathing || still) { cancelAnimation(breath); breath.value = withTiming(0, { duration: still ? 0 : motion.wash }); return; }
    breath.value = withRepeat(withTiming(1, { duration: motion.breath, easing: Easing.inOut(Easing.sin) }), -1, true);
    return () => cancelAnimation(breath);
  }, [breathing, still, breath]);

  const wash = useAnimatedStyle(() => (still
    ? { opacity: t.value, transform: [{ translateY: 0 }] }
    : { opacity: 1, transform: [{ translateY: (forward ? -1 : 1) * (1 - t.value) * (height + edge) }] }));
  const size = Math.max(width, height) * 1.5;
  const light = useAnimatedStyle(() => ({
    opacity: (flat ? 0.4 : 1) * (0.35 + 0.65 * glow.value) * (1 - breath.value * 0.35),
    transform: [
      { translateX: (1 - glow.value) * width * (tone.x > 0.5 ? -0.55 : 0.55) },
      { translateY: (1 - glow.value) * height * (forward ? -0.3 : 0.3) + shift.value * height * 0.16 },
      { scale: 1 + breath.value * 0.22 },
    ],
  }));
  const base = { position: 'absolute', left: 0, width, height } as const;
  return (
    <Reanimated.View style={[base, { top: 0 }, wash]}>
      <View style={[base, { top: 0, backgroundColor: tone.base, overflow: 'hidden' }]}>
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
      {still ? null : (
        <View style={[base, { height: edge, top: forward ? height : -edge }]}>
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
  );
}
