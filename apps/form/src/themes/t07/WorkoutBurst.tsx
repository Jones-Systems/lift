// The celebration: the workout's colours swing out as circles behind the figure as its arms go up, and round each circle
// runs the ribbon of that movement: the real path of the body, one wave for every set done. The waves sweep out from the
// figure's feet and quieten into the edge of their circle. Tap to see it again.
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { Easing, ReduceMotion, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { Cheer, springOf, Squash, useCalm } from './kit';
import { hueOf, sp, type Hue } from './tokens';
import { beatOf, type Move } from './WorkoutRibbon';

const APath = Reanimated.createAnimatedComponent(Path);
const never = { reduceMotion: ReduceMotion.Never } as const;
const SHOW_S = 2.4;
/** The ribbon starts and ends below the ground on either side of the figure. */
const FROM = Math.PI - 0.7;
const TO = Math.PI * 2 + 0.7;
/** How much of its wave a ribbon keeps once it has settled. */
const KEPT = 0.42;

export function Burst({ hues, moves, width, height }: { hues: readonly Hue[]; moves: readonly Move[]; width: number; height: number }) {
  const calm = useCalm();
  const [again, setAgain] = useState(0);
  const t = useSharedValue(calm ? SHOW_S : 0);
  const jump = useSharedValue(0);
  useEffect(() => {
    if (calm) { t.value = SHOW_S; return; }
    t.value = 0;
    t.value = withTiming(SHOW_S, { duration: SHOW_S * 1000, easing: Easing.linear, ...never });
    jump.value = withDelay(120, withSequence(withTiming(1, { duration: 230, easing: Easing.out(Easing.quad), ...never }), withTiming(0, { duration: 210, easing: Easing.in(Easing.quad), ...never })));
  }, [again, calm, t, jump]);
  const figure = Math.min(height * 0.78, sp[210]);
  const leap = useAnimatedStyle(() => ({ transform: [{ translateY: -jump.value * figure * 0.08 }] }));
  const ground = height - sp[14];
  // The innermost circle holds the figure; the others share what is left out to past the corners.
  const inner = figure * 0.62;
  // Both upper corners stay in the first colour, where the status bar's text is.
  const outer = Math.hypot(width / 2 - sp[88], ground - sp[36]);
  const rings = hues.length - 1;
  /** Each colour sweeps further up and to the right than the last, like a trail behind the figure, not an arch over it. */
  const sweep = (n: number) => {
    const k = (rings - 1 - n) / Math.max(1, rings - 1);
    const r = inner + (outer - inner) * k;
    return { x: width / 2 + (r - inner) * 0.62, y: ground - inner * 0.62 + (r - inner) * 0.42, r };
  };
  const tall = Math.min(sp[26], ((outer - inner) / Math.max(1, rings - 1)) * 0.8);
  return (
    <View style={[s.art, { height, backgroundColor: hues[0].base }]}>
      {hues.slice(1).map((tone, n) => <Disc key={`${tone.name}-${again}`} order={n} color={tone.base} {...sweep(n)} />)}
      <Svg width={width} height={height} style={s.over} aria-hidden>
        {hues.slice(1).map((tone, n) => {
          const move = moves.find((one) => hueOf(one.id).name === tone.name);
          return move ? <Trace key={tone.name} move={move} t={t} order={n} tall={tall} color={tone.tint} {...sweep(n)} /> : null;
        })}
      </Svg>
      <Reanimated.View pointerEvents="none" style={[s.figure, { left: (width - figure) / 2, top: ground - figure * 0.945 }, leap]}><Cheer key={again} size={figure} hue={hues[rings]} /></Reanimated.View>
      <Squash label="Celebrate again" onPress={() => setAgain((n) => n + 1)} give={0} style={{ width, height }} />
    </View>
  );
}

function Disc({ order, color, x, y, r }: { order: number; color: string; x: number; y: number; r: number }) {
  const calm = useCalm();
  const at = useSharedValue(calm ? 1 : 0.1);
  useEffect(() => { at.value = calm ? 1 : withDelay(order * 90, withSpring(1, springOf('heavy'))); }, [at, calm, order]);
  const grow = useAnimatedStyle(() => ({ transform: [{ scale: at.value }] }));
  return <Reanimated.View style={[s.disc, { left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: r, backgroundColor: color }, grow]} />;
}

/** One movement's ribbon, drawn round its circle. */
function Trace({ move, t, order, tall, color, x, y, r }: { move: Move; t: SharedValue<number>; order: number; tall: number; color: string; x: number; y: number; r: number }) {
  const beat = useMemo(() => beatOf(move.id), [move.id]);
  const steps = Math.min(120, move.sets * beat.length);
  const props = useAnimatedProps(() => {
    const at = Math.max(0, t.value - 0.12 - order * 0.12);
    const drawn = 1 - (1 - Math.min(1, at / 1.15)) ** 3;
    const wild = KEPT + (1.5 - KEPT) * Math.max(0, 1 - at / 1.9) ** 2;
    // Follows its circle out, so the two arrive together.
    const reach = r * (0.55 + 0.45 * Math.min(1, drawn * 1.05));
    const count = Math.max(1, Math.round(steps * drawn));
    let d = '';
    for (let i = 0; i <= count; i += 1) {
      const angle = FROM + ((TO - FROM) * i) / steps;
      const far = reach + (beat[i % beat.length] - 0.45) * tall * wild;
      d += `${i ? 'L' : 'M'}${(x + Math.cos(angle) * far).toFixed(1)} ${(y + Math.sin(angle) * far).toFixed(1)}`;
    }
    return { d };
  });
  return <APath animatedProps={props} d="" stroke={color} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" fill="none" />;
}

const s = StyleSheet.create({
  art: { overflow: 'hidden' },
  disc: { position: 'absolute' },
  over: { position: 'absolute' },
  figure: { position: 'absolute' },
});
