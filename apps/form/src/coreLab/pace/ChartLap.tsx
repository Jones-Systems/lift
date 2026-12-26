import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { interpolate, useAnimatedProps, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { Counter, Lane, run, useSeen, useStill } from './motion';
import { p, Txt, useLarge } from './kit';
import { longMinutes } from './model';
import { lapMinutes, lapWord } from './progressData';
import { g } from './progress.tokens';

const l = g.lap;
const Dot = Animated.createAnimatedComponent(Circle);
/** Workouts and snacks keep these two colours on Progress and in History. */
export const timeInk = { workouts: p.color.denim, snacks: p.color.sun, workoutsBed: p.theme.soft, snacksBed: p.color.sunBed };

/** A stadium lane that starts on the lower straight and runs the way a race does. */
function oval(width: number, inset: number) {
  const r = l.high / 2 - inset;
  const left = l.high / 2;
  const right = width - l.high / 2;
  const straight = right - left;
  const length = straight * 2 + Math.PI * r * 2;
  const top = l.high / 2 - r; const bottom = l.high / 2 + r;
  const d = `M${left} ${bottom}H${right}A${r} ${r} 0 0 0 ${right} ${top}H${left}A${r} ${r} 0 0 0 ${left} ${bottom}`;
  const at = (share: number) => {
    const gone = share * length;
    if (gone <= straight) return [left + gone, bottom];
    const bend = Math.PI * r;
    if (gone <= straight + bend) { const a = (gone - straight) / r; return [right + Math.sin(a) * r, l.high / 2 + Math.cos(a) * r]; }
    if (gone <= straight * 2 + bend) return [right - (gone - straight - bend), top];
    const a = (gone - straight * 2 - bend) / r;
    return [left - Math.sin(a) * r, l.high / 2 - Math.cos(a) * r];
  };
  const steps = Array.from({ length: 49 }, (_, i) => i / 48);
  const points = steps.map(at);
  return { d, length, steps, xs: points.map(point => point[0]), ys: points.map(point => point[1]) };
}

/** The runner at the front of a lane. */
function Front({ track, share, play, delay, color }: { track: ReturnType<typeof oval>; share: number; play: boolean; delay: number; color: string }) {
  const still = useStill();
  const gone = useSharedValue(still ? share : 0);
  // The same timing as Lane, so the runner stays at the front of it.
  useEffect(() => { if (still) gone.value = share; else if (play) gone.value = withDelay(delay, withTiming(share, run(1100))); }, [delay, gone, play, share, still]);
  const { steps, xs, ys } = track;
  const spot = useAnimatedProps(() => ({ cx: interpolate(gone.value, steps, xs), cy: interpolate(gone.value, steps, ys) }));
  return <Dot r={l.runner} fill={color} animatedProps={spot} />;
}

/**
 * Time spent moving as one lap. The outer lane is workouts and the inner lane is snacks. Both use the same
 * scale, which is written under the total.
 */
export function ChartLap({ workouts, snacks, caption }: { workouts: number; snacks: number; caption: string }) {
  const { ref, seen } = useSeen();
  const large = useLarge();
  const [width, setWidth] = useState(0);
  const lap = lapMinutes(Math.max(workouts, snacks));
  const [outer, inner] = useMemo(() => [oval(width, l.outer / 2), oval(width, l.outer + l.gap + l.inner / 2)], [width]);
  const total = workouts + snacks;
  const text = (
    <View style={large ? undefined : s.infield} pointerEvents="none">
      <Counter value={longMinutes(total)} size={l.total} align={large ? 'left' : 'center'} label={`${longMinutes(total)} moving, ${caption}`} />
      <Txt role="small" color={p.theme.muted} center={!large}>One full lap is {lapWord(lap)}</Txt>
    </View>
  );
  const both = width > 0 ? [
    { track: outer, share: workouts / lap, wide: l.outer, ink: timeInk.workouts, bed: timeInk.workoutsBed, dot: p.theme.paper },
    { track: inner, share: snacks / lap, wide: l.inner, ink: timeInk.snacks, bed: timeInk.snacksBed, dot: p.theme.ink },
  ] : [];
  return (
    <View onLayout={event => setWidth(Math.round(event.nativeEvent.layout.width))}>
      {large && text}
      <View style={s.track} accessible accessibilityRole="image" accessibilityLabel={`Workouts ${longMinutes(workouts)}. Snacks ${longMinutes(snacks)}. One full lap is ${lapWord(lap)}.`}>
        {/* The lane waits until the middle of the picture is on screen. */}
        <View ref={ref} collapsable={false} pointerEvents="none" style={s.middle} />
        {width > 0 && <Svg width={width} height={l.high}>
          {both.map(({ track, share, wide, ink, bed, dot }, i) => [
            <Lane key={`lane-${i}`} d={track.d} length={track.length} width={wide} color={ink} bed={bed} share={share} play={seen} delay={i * 160} duration={1100} />,
            share > 0 && <Front key={`front-${i}`} track={track} share={share} play={seen} delay={i * 160} color={dot} />,
          ])}
          {/* The start line, across both lanes. */}
          <Path d={`M${l.high / 2 - 1} ${l.high - 1}V${l.high - l.outer - l.gap - l.inner - 4}`} stroke={p.theme.ink} strokeWidth={2.5} strokeLinecap="round" />
        </Svg>}
        {!large && text}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  middle: { position: 'absolute', top: g.seenAt, width: '100%', height: p.size.hair },
  track: { height: l.high },
  infield: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
});
