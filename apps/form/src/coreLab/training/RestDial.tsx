import { tokens as v3 } from '../../features/shared/editions.tokens';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { motionEasing, timingConfig } from '../../features/shared/motion';
import { ProgressRing } from '../../features/shared/motionPrimitives';
import { useReduceMotion } from '../../features/shared/motionProvider';
import type { Theme } from '../contract';

/** The rest clock as the ring sees it: the share left when `epoch` began and how long that share lasts. */
export type Drain = { remaining: number; running: boolean; epoch: number; durationMs: number };
export type DialFrame = { width: number; height: number; stroke: number; inner: number; short: boolean };
type Sets = { count: number; total: number };

const dawn = v3.dawnArt;
const grove = v3.groveArt;
const pace = v3.paceArt;
const petals = [[dawn.ember, dawn.emberDeep], [dawn.gold, dawn.horizon], [dawn.sun, dawn.goldDeep], [dawn.horizon, dawn.emberDeep], [dawn.gold, dawn.goldDeep]];
const foliage = [grove.canopy, grove.leaf, grove.fern];
// The ring sits inside the band that carries one mark for each planned set.
const ringShare = (theme: Theme) => theme.id === 'dawn' ? 0.72 : 0.76;

export function dialFrame(theme: Theme, viewport: { width: number; height: number }, large: boolean): DialFrame {
  const short = viewport.height < 705;
  if (large) return { width: theme.id === 'pace' ? 62 : 40, height: theme.id === 'pace' ? 36 : 40, stroke: 4, inner: 0, short };
  if (theme.id === 'pace') {
    const width = Math.min(viewport.width - 46, short ? 236 : 308);
    const stroke = short ? 13 : 18;
    return { width, height: Math.round(width * (short ? 0.52 : 0.58)), stroke, inner: width - 2 * stroke - (short ? 44 : 64), short };
  }
  const size = Math.min(viewport.width - 46, short ? 168 : 268);
  return { width: size, height: size, stroke: short ? 7 : 9, inner: Math.round(size * ringShare(theme)) - (short ? 24 : 40), short };
}

/** One paper ray for each planned set, fanned over the horizon like first light. Logged sets are lit. */
function Rays({ size, share, count, total }: Sets & { size: number; share: number }) {
  const slots = Math.min(20, Math.max(1, total));
  const lit = total > slots ? Math.floor(count / total * slots) : count;
  const from = size * (share / 2 + 0.028);
  const length = size / 2 - from - 1;
  const sweep = 236;
  const breadth = Math.min(size * 0.04, sweep / 360 * Math.PI * size * 0.9 / slots * 0.3);
  const ray = `M${-breadth * 0.42} 0L${-breadth} ${-length + 4}Q${-breadth * 0.5} ${-length - 1} ${breadth} ${-length}L${breadth * 0.4} 0Z`;
  const fold = `M0 0L0 ${-length + 1}L${breadth} ${-length}L${breadth * 0.4} 0Z`;
  const beam = `M${-breadth * 0.5} 0L${-breadth * 1.9} ${-length - 2}L${breadth * 1.9} ${-length - 2}L${breadth * 0.5} 0Z`;
  const sea = size * 0.9;
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={StyleSheet.absoluteFill}>
      <Circle cx={size / 2} cy={size / 2} r={size * share / 2 + 1} fill={dawn.halo} />
      {Array.from({ length: slots }, (_, i) => {
        const [light, shade] = petals[i % petals.length];
        return (
          <G key={i} transform={`translate(${size / 2} ${size / 2}) rotate(${(i + 0.5) * sweep / slots - sweep / 2}) translate(0 ${-from})`}>
            {i < lit ? (
              <>
                <Path d={beam} fill={dawn.gold} opacity={0.2} />
                <Path d={ray} fill={light} />
                <Path d={fold} fill={shade} />
              </>
            ) : <Path d={ray} fill={dawn.unlit} stroke={dawn.unlitEdge} strokeWidth={1.25} strokeDasharray="3 3" />}
          </G>
        );
      })}
      <Path d={`M0 ${sea}Q${size * 0.07} ${sea - 5} ${size * 0.15} ${sea}M${size * 0.85} ${sea}Q${size * 0.93} ${sea - 5} ${size} ${sea}`}
        fill="none" stroke={dawn.water} strokeWidth={3} strokeLinecap="round" />
      <Path d={`M${size * 0.04} ${sea + 9}H${size * 0.2}M${size * 0.8} ${sea + 9}H${size * 0.96}`}
        fill="none" stroke={dawn.mist} strokeWidth={3} strokeLinecap="round" />
    </Svg>
  );
}

/** A laurel of overlapping leaves. Each logged set opens one blossom. */
function Wreath({ size, share, count, total }: Sets & { size: number; share: number }) {
  const leaves = 30;
  const slots = Math.min(16, Math.max(1, total));
  const open = total > slots ? Math.floor(count / total * slots) : count;
  const radius = size * (share / 2 + 0.045);
  const long = size * 0.135;
  const wide = size * 0.042;
  const leaf = `M0 0Q${long * 0.42} ${-wide} ${long} 0Q${long * 0.42} ${wide} 0 0Z`;
  const bloom = size * 0.03;
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={StyleSheet.absoluteFill}>
      <Circle cx={size / 2} cy={size / 2} r={size * share / 2 + 1} fill={v3.studio.grove.card} />
      {Array.from({ length: leaves }, (_, i) => (
        <G key={i} transform={`translate(${size / 2} ${size / 2}) rotate(${i * 360 / leaves}) translate(0 ${-radius}) rotate(${i % 2 ? 24 : -32})`}>
          <Path d={leaf} fill={foliage[i % foliage.length]} />
          <Path d={`M${long * 0.1} 0L${long * 0.88} 0`} stroke={grove.sprout} strokeWidth={1} opacity={0.75} />
        </G>
      ))}
      {Array.from({ length: slots }, (_, i) => {
        const angle = (i + 0.5) * 2 * Math.PI / slots;
        const x = size / 2 + Math.sin(angle) * (radius + size * 0.012);
        const y = size / 2 - Math.cos(angle) * (radius + size * 0.012);
        return i < open ? (
          <G key={i}>
            {[0, 72, 144, 216, 288].map(turn => (
              <Circle key={turn} cx={x + Math.sin(turn * Math.PI / 180) * bloom * 0.82} cy={y - Math.cos(turn * Math.PI / 180) * bloom * 0.82}
                r={bloom * 0.62} fill={grove.blossom} stroke={grove.barkLight} strokeWidth={0.5} />
            ))}
            <Circle cx={x} cy={y} r={bloom * 0.5} fill={grove.berry} />
          </G>
        ) : <Circle key={i} cx={x} cy={y} r={bloom * 0.42} fill={grove.sprout} stroke={grove.canopy} strokeWidth={1} />;
      })}
    </Svg>
  );
}

const Stroke = Animated.createAnimatedComponent(Path);

/** A lap of the track. The red lane shortens toward the line as the rest runs down. */
function Lap({ theme, frame, drain, decorated }: { theme: Theme; frame: DialFrame; drain: Drain; decorated: boolean }) {
  const { width, height, stroke } = frame;
  const reduce = useReduceMotion();
  const left = useSharedValue(drain.remaining);
  useEffect(() => {
    cancelAnimation(left);
    left.value = drain.remaining;
    if (drain.running && drain.durationMs > 0) {
      left.value = withTiming(0, timingConfig(drain.durationMs, reduce, motionEasing.linear, true));
    }
    return () => cancelAnimation(left);
    // The epoch changes on every start, resume and adjustment.
  }, [drain.epoch, drain.running, drain.remaining, drain.durationMs, left, reduce]);
  const r = (height - stroke) / 2;
  const x1 = height / 2;
  const x2 = width - height / 2;
  const top = stroke / 2;
  const lane = `M${width / 2} ${top}H${x2}A${r} ${r} 0 0 1 ${x2} ${height - top}H${x1}A${r} ${r} 0 0 1 ${x1} ${top}H${width / 2}`;
  const length = 2 * (x2 - x1) + 2 * Math.PI * r;
  const animated = useAnimatedProps(() => {
    const share = Math.min(1, Math.max(0, left.value));
    return { strokeDashoffset: length * (1 - share), strokeOpacity: share <= 0.001 ? 0 : 1 };
  });
  const inner = r - stroke / 2 - 5;
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <Path d={lane} fill="none" stroke={theme.soft} strokeWidth={stroke} />
      {decorated && (
        <>
          <Path d={lane} fill="none" stroke={theme.paper} strokeWidth={1.25} strokeDasharray="7 6" />
          {inner > 8 && (
            <Path fill="none" stroke={theme.line} strokeWidth={1.5}
              d={`M${x1} ${height / 2 - inner}H${x2}A${inner} ${inner} 0 0 1 ${x2} ${height / 2 + inner}H${x1}A${inner} ${inner} 0 0 1 ${x1} ${height / 2 - inner}Z`} />
          )}
        </>
      )}
      <Stroke d={lane} fill="none" stroke={theme.action} strokeWidth={decorated ? stroke * 0.56 : stroke} strokeLinecap="butt"
        strokeDasharray={[length, length]} animatedProps={animated} />
      {decorated && (
        <>
          <Path d={`M${width / 2} 0V${stroke}`} stroke={theme.ink} strokeWidth={3} />
          <Path d={`M${width / 2 + 5} ${stroke * 0.24}l5 ${stroke * 0.26}l-5 ${stroke * 0.26}`} fill="none" stroke={pace.mustard} strokeWidth={2} />
        </>
      )}
    </Svg>
  );
}

/** The edition's rest clock. `children` are centred over the art. */
export function RestDial({ theme, frame, drain, sets, compact }: {
  theme: Theme; frame: DialFrame; drain: Drain; sets: Sets; compact: boolean;
}) {
  const { width, height, stroke } = frame;
  if (theme.id === 'pace') return <Lap theme={theme} frame={frame} drain={drain} decorated={!compact} />;
  const isDawn = theme.id === 'dawn';
  const share = ringShare(theme);
  const ring = compact ? width : Math.round(width * share);
  return (
    <View style={[s.center, { width, height }]}>
      {!compact && (isDawn ? <Rays size={width} share={share} {...sets} /> : <Wreath size={width} share={share} {...sets} />)}
      <ProgressRing size={ring} strokeWidth={stroke} color={isDawn ? dawn.emberDeep : theme.action}
        trackColor={isDawn ? dawn.glow : theme.soft}
        progress={drain.running ? 0 : drain.remaining} restartKey={drain.epoch} restartFrom={drain.remaining}
        transition={{ durationMs: drain.running ? drain.durationMs : 0, easing: 'linear' }} />
    </View>
  );
}

const s = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
});
