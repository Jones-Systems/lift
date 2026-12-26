import { useCallback, useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation, Easing, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withSequence, withSpring, withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { laneOf } from './kit';
import { Lane, run, stride, Tap, useBreath, useStill } from './motion';
import { p } from './pace.tokens';
import { Strider, strideLength } from './recapStrider';
import { w } from './welcome.tokens';

const tau = Math.PI * 2;

/** Small things to pass on the way round, standing on the outer lane like a tiny planet. */
function Trackside({ radius, size }: { radius: number; size: number }) {
  const all = Array.from({ length: 10 }, (_, i) => i);
  const u = size / 100;
  return (
    <>
      {all.map(i => (
        <G key={i} rotation={i * 36 + 14} origin={`${radius}, ${radius}`}>
          {i % 3 === 0 && (
            <>
              <Path d={`M${radius} ${2 * u}V${-15 * u}`} stroke={p.color.denim} strokeWidth={1.6 * u} strokeLinecap="round" />
              <Path d={`M${radius} ${-15 * u}q${6 * u} ${-3 * u} ${11 * u} ${1.5 * u}q${-3 * u} ${3 * u} ${-11 * u} ${6 * u}Z`} fill={[p.theme.action, p.color.lilac, p.color.coral, p.color.sky][i / 3]} />
            </>
          )}
          {i % 3 === 1 && [-5, 0, 5].map(x => (
            <Path key={x} d={`M${radius + x * u} ${2 * u}q${x * 0.3 * u} ${-5 * u} ${x * 0.8 * u} ${(x ? -7 : -10) * u}`} fill="none" stroke={p.color.mint} strokeWidth={2.6 * u} strokeLinecap="round" />
          ))}
          {i % 3 === 2 && (
            <>
              <Path d={`M${radius} ${2 * u}V${-7 * u}`} stroke={p.color.mintDeep} strokeWidth={1.4 * u} strokeLinecap="round" />
              {[0, 1, 2, 3, 4].map(k => <Circle key={k} cx={radius + Math.cos(k * tau / 5) * 2.8 * u} cy={-8 * u + Math.sin(k * tau / 5) * 2.8 * u} r={2 * u} fill={p.color.lilac} />)}
              <Circle cx={radius} cy={-8 * u} r={1.8 * u} fill={p.color.sun} />
            </>
          )}
        </G>
      ))}
    </>
  );
}

/**
 * The athlete out for a stroll on a rounded lap while the sun comes up. The lanes turn at the speed of the feet. After
 * a while they stop and wave their arms, and a tap sends them round again.
 */
export function SunriseLap({ width, height, figure, reduced }: { width: number; height: number; figure: number; reduced: boolean }) {
  const quiet = useStill();
  const still = quiet || reduced;
  const breath = useBreath(!still, 5200);
  const radius = width * w.hill.curve;
  const lane = width * w.hill.lane;
  const pitch = lane * (1 + w.hill.gap);
  const thick = pitch * w.hill.lanes;
  // Every lane leaves by the side of the page, never through the bottom of the picture.
  const inner = radius - thick;
  const top = height - (radius - Math.sqrt(inner * inner - width * width / 4)) - lane * 0.3;
  const phase = useSharedValue(still ? 0.02 : 0);
  const pace = useSharedValue(1);
  const cheer = useSharedValue(0);
  const hop = useSharedValue(0);
  const sun = useSharedValue(still ? 1 : 0);

  const walk = useCallback((laps: number) => {
    const from = phase.value;
    cheer.value = withTiming(0, run(240));
    pace.value = withSequence(withTiming(1, run(260)), withDelay(laps * w.step - 460, withTiming(0, run(420))));
    phase.value = withTiming(Math.round(from) + laps, run(laps * w.step, Easing.bezierFn(0.05, 0.05, 0.7, 1)));
    cheer.value = withDelay(laps * w.step + 60, withSpring(1, stride));
    hop.value = withDelay(laps * w.step + 60, withSequence(withTiming(0.7, run(170)), withTiming(0, run(190, Easing.in(Easing.quad)))));
  }, [cheer, hop, pace, phase]);

  useEffect(() => {
    if (still) { phase.value = 0.02; pace.value = 1; sun.value = 1; cheer.value = 0; return; }
    sun.value = withDelay(120, withSpring(1, { ...stride, stiffness: 26, damping: 9 }));
    walk(Math.round(w.walk / w.step));
    return () => { [phase, pace, cheer, hop, sun].forEach(cancelAnimation); };
  }, [cheer, hop, pace, phase, still, sun, walk]);

  // One step cycle covers a set stretch of ground, which turns the hill by the matching angle.
  const turn = useDerivedValue(() => -(phase.value * figure * strideLength.stroll / radius) * 360 / tau);
  const turning = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }] }));
  const rising = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - sun.value) * figure * 0.8 }] }));
  const glowing = useAnimatedStyle(() => ({ transform: [{ scale: 0.95 + breath.value * 0.1 }] }));
  const drifting = useAnimatedStyle(() => ({ transform: [{ translateX: (breath.value - 0.5) * 26 }] }));
  const drive = useMemo(() => ({ phase, pace, cheer, hop }), [phase, pace, cheer, hop]);

  const half = Math.asin(Math.min(1, (width / 2 + lane) / (radius - thick)));
  const disc = figure * w.sun.share * 2;
  const sunX = width * w.sun.x;
  const sunY = top - figure * 0.46;
  const arcs = Array.from({ length: w.hill.lanes }, (_, i) => {
    const at = radius - pitch * (i + 0.5);
    const x = Math.sin(half) * at; const y = Math.cos(half) * at;
    return { d: `M${width / 2 - x} ${top + radius - y}A${at} ${at} 0 0 1 ${width / 2 + x} ${top + radius - y}`, length: at * half * 2, tone: laneOf([1, 0, 2, 4][i % 4]) };
  });
  // Clouds keep clear of the name and the way in at the top of the page.
  const clouds = ([[0.08, 0.72, 0.2], [0.02, 0.6, 0.16], [0.86, 0.95, 0.12]] as const).filter(([, up]) => top - figure * up > w.scene.topBar + w.cloud.height)
    .map(([from, up, long]) => `M${width * from} ${top - figure * up}h${width * long}`).join('');
  const dashes = [1.5, 3.5].map(k => {
    const at = radius - pitch * (k - 0.5);
    const n = 34;
    return Array.from({ length: n }, (_, i) => {
      const a = i / n * tau; const b = a + 0.045;
      return `M${radius + Math.sin(a) * at} ${radius - Math.cos(a) * at}A${at} ${at} 0 0 1 ${radius + Math.sin(b) * at} ${radius - Math.cos(b) * at}`;
    }).join('');
  }).join('');

  return (
    <Tap role={still ? 'none' : 'button'} label={still ? undefined : 'Send the athlete round again'} give={1} style={[s.scene, { width, height }]}
      onPress={still ? undefined : () => walk(3)}>
      <Animated.View style={[s.absolute, { left: sunX - disc * w.sun.halo / 2, top: sunY - disc * w.sun.halo / 2 }, rising]}>
        <Animated.View style={glowing}>
          <Svg width={disc * w.sun.halo} height={disc * w.sun.halo} viewBox="0 0 150 150">
            <Circle cx={75} cy={75} r={75} fill={p.color.sunBed} />
          </Svg>
        </Animated.View>
      </Animated.View>
      <Animated.View style={[s.absolute, { left: sunX - disc / 2, top: sunY - disc / 2 }, rising]}>
        <Svg width={disc} height={disc} viewBox="0 0 100 100"><Circle cx={50} cy={50} r={50} fill={p.color.sun} /></Svg>
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, drifting]}>
        <Svg width={width} height={height} style={s.spill}>
          <Path d={clouds}
            stroke={p.color.skyBed} strokeWidth={w.cloud.height} strokeLinecap="round" />
        </Svg>
      </Animated.View>
      <View style={StyleSheet.absoluteFill}>
        <Svg width={width} height={height}>
          <Circle cx={width / 2} cy={top + radius} r={radius - 1} fill={p.theme.paper} />
          {arcs.map((arc, i) => (
            <Lane key={i} d={arc.d} length={arc.length} width={lane} color={arc.tone.fill} bed={arc.tone.bed} delay={120 + i * 150} duration={1100} />
          ))}
        </Svg>
      </View>
      <Animated.View style={[s.absolute, { left: width / 2 - radius, top, width: radius * 2, height: radius * 2 }, turning]}>
        <Svg width={radius * 2} height={radius * 2} viewBox={`0 0 ${radius * 2} ${radius * 2}`} style={s.spill}>
          <Path d={dashes} fill="none" stroke={p.color.chalk} strokeOpacity={0.9} strokeWidth={lane * 0.16} strokeLinecap="round" />
          <Trackside radius={radius} size={figure} />
        </Svg>
      </Animated.View>
      <View style={[s.absolute, { left: width * 0.44 - figure / 2, top: top + lane * 0.5 - figure * 226 / 240 }]}>
        <Strider size={figure} gait="stroll" drive={drive} />
      </View>
    </Tap>
  );
}

const s = StyleSheet.create({
  scene: { overflow: 'hidden' },
  absolute: { position: 'absolute' },
  spill: { overflow: 'visible' },
});
