import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation, Easing, useAnimatedStyle, useDerivedValue, useSharedValue, withRepeat, withTiming, type SharedValue,
} from 'react-native-reanimated';
import Svg from 'react-native-svg';
import { RIG_BOX } from '../../../features/shared/figure/rig';
import { FIGURE_FLOOR, FIGURE_METRE } from '../../athlete3d/stage';
import { athleteLoaded, Turntable } from '../../athlete3d/Turntable';
import { p, type laneOf } from '../kit';
import { Lane, run, useStill } from '../motion';
import { Strider, strideLength } from '../recapStrider';
import { FigureCredit } from '../TurnFigure';
import { w } from './workout.tokens';

const t = w.lap;

/** One lap from the top, clockwise. */
function lapOf(width: number, height: number, lane: number) {
  const r = (height - lane) / 2;
  const top = lane / 2;
  const left = height / 2; const right = width - height / 2;
  return {
    d: `M${width / 2} ${top}H${right}A${r} ${r} 0 0 1 ${right} ${height - top}H${left}A${r} ${r} 0 0 1 ${left} ${top}H${width / 2}`,
    length: 2 * Math.max(0, right - left) + 2 * Math.PI * r,
  };
}

/**
 * The athlete between sets. The one people can turn gets their breath back on the spot. The flat one strolls along the
 * lane, which passes slowly under their feet, and stands easy when there is nothing to wait for.
 */
function Athlete({ size, middle, floor, reach, stroll, breath, mark }: {
  size: number; middle: number; /** Height of the ground under the feet. */ floor: number; /** Width of the lane they walk on. */ reach: number;
  stroll: boolean; breath: SharedValue<number>; mark: string;
}) {
  const still = useStill();
  const [turns, setTurns] = useState(false);
  const flat = useSharedValue(athleteLoaded() ? 0 : 1);
  useEffect(() => { flat.value = withTiming(turns ? 0 : 1, run(still ? 0 : 220)); }, [flat, still, turns]);
  const walking = stroll && !turns;
  // With Reduce Motion the athlete is caught mid-step while there is time to stroll.
  const phase = useSharedValue(0.17);
  const pace = useSharedValue(walking ? 1 : 0);
  const down = useSharedValue(0);
  useEffect(() => {
    if (still) { pace.value = walking ? 1 : 0; return; }
    pace.value = withTiming(walking ? 1 : 0, run(700, Easing.inOut(Easing.quad)));
    // Steps carry on from where they were, and the last one is finished before standing.
    phase.value = walking
      ? withRepeat(withTiming(phase.value + 1, { ...run(t.cycle, Easing.linear) }), -1)
      : withTiming(phase.value + 0.14, run(700));
    return () => cancelAnimation(phase);
  }, [pace, phase, still, walking]);
  const drive = useMemo(() => ({ phase, pace, cheer: down, hop: down }), [down, pace, phase]);
  const gap = size * t.every;
  const passed = useDerivedValue(() => -((phase.value * strideLength.stroll * size) % gap));
  const ground = useAnimatedStyle(() => ({ transform: [{ translateX: passed.value }] }));
  const chest = useAnimatedStyle(() => ({ opacity: flat.value, transform: [{ scaleY: 1 + (breath.value - 0.5) * 0.014 }] }));
  const tall = RIG_BOX.ground * size / RIG_BOX.width;
  return (
    <>
      <Animated.View style={[s.marks, { bottom: floor * 0.34 }, ground]} pointerEvents="none">
        {Array.from({ length: Math.ceil(reach / gap) + 2 }, (_, i) => <View key={i} style={[s.dash, { marginRight: gap - t.dash[0], backgroundColor: mark }]} />)}
      </Animated.View>
      <View style={[s.stand, { left: middle - size / 2, bottom: floor - size * FIGURE_FLOOR, width: size, height: size }]} pointerEvents="box-none">
        <Animated.View style={[s.flat, { bottom: size * FIGURE_FLOOR, height: tall }, chest]} pointerEvents="none"><Strider size={size} gait="stroll" drive={drive} /></Animated.View>
        <Turntable move="breathe" edition="pace" playing={!still} calm={still} metre={size * FIGURE_METRE} lift={size * FIGURE_FLOOR} turnable onLive={setTurns} />
      </View>
    </>
  );
}

/**
 * One lap of track that fills by `share`, with the athlete in its infield and words beside them. Without the athlete
 * the words have all the room.
 */
export function Lap({ width, height, lane, share, stroll = false, breath, short, bare, children }: {
  width: number; height: number; lane: ReturnType<typeof laneOf>; share: number; stroll?: boolean; breath: SharedValue<number>; short: boolean; bare?: boolean; children: ReactNode;
}) {
  const wide = short ? t.laneShort : t.lane;
  const lap = useMemo(() => lapOf(width, height, wide), [height, wide, width]);
  const inset = wide + t.gap;
  const [across, tall] = [width - inset * 2, height - inset * 2];
  const floor = tall * t.ground;
  const size = Math.min(across * 0.74, (tall - floor) / 0.94);
  const middle = across - size * 0.38;
  const round = size * 0.86;
  // A pale round of air behind the athlete, which grows and shrinks with the breath.
  const air = useAnimatedStyle(() => ({ transform: [{ scale: 0.84 + breath.value * 0.16 }] }));
  return (
    <View style={s.whole}>
      <View style={{ width, height }} testID="rest-lap">
        <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
          <Lane d={lap.d} length={lap.length} width={wide} color={lane.fill} bed={lane.bed} share={share} duration={900} />
        </Svg>
        <View style={[s.infield, { left: inset, top: inset, width: across, height: tall, borderRadius: tall / 2, backgroundColor: lane.bed }]}>
          {!bare && (
            <>
              <Animated.View style={[s.air, { left: middle - round / 2, bottom: floor * 0.7, width: round, height: round, borderRadius: round }, air]} />
              <View style={[s.ground, { height: floor, backgroundColor: lane.fill }]} />
              <Athlete size={size} middle={middle} floor={floor * 0.62} reach={across} stroll={stroll} breath={breath} mark={lane.bed} />
            </>
          )}
        </View>
        <View style={[s.words, { left: inset + tall * 0.1 + p.space.m, right: bare ? inset + p.space.l : undefined, maxWidth: bare ? undefined : middle - size * 0.2 - tall * 0.1 - p.space.m }]} pointerEvents="none">{children}</View>
      </View>
      {!bare && <FigureCredit />}
    </View>
  );
}

const s = StyleSheet.create({
  whole: { alignSelf: 'center', alignItems: 'center', gap: p.space.xs },
  infield: { position: 'absolute', overflow: 'hidden' },
  air: { position: 'absolute', backgroundColor: p.theme.paper },
  ground: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  marks: { position: 'absolute', left: 0, flexDirection: 'row' },
  dash: { width: t.dash[0], height: t.dash[1], borderRadius: t.dash[1] },
  stand: { position: 'absolute' },
  flat: { position: 'absolute', left: 0, transformOrigin: 'bottom' },
  words: { position: 'absolute', top: 0, bottom: 0, justifyContent: 'center' },
});
