import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { useAppActive } from '../../features/onboarding/v3/useAppActive';
import { Icon } from '../../features/shared/icons';
import { figureCycleMs, PaperFigure } from '../../features/shared/illustration';
import { PlannedGrip } from '../athlete/PlannedGrip';
import { Face } from '../groups/art';
import type { Identity } from '../groups/model';
import type { Crew } from './app';
import { laneOf, p, Txt, useTextScale } from './kit';
import { bars, dayName, dayStart, type PaceMove, type PaceSession } from './model';
import { Lane, run, stride, Tap, useSeen, useStill } from './motion';
import { t } from './today.tokens';

type Colour = { color: string; bed: string; share: number };

/**
 * The bend of the track around the athlete, one rounded lane for each exercise. Lanes are bright before a
 * workout. During one, each lane fills with the sets done in its exercise.
 */
export function LapStage({ height, move, moves = [], doneOf, picked = 0, celebrate = false, lanes }: {
  height: number; move?: PaceMove; moves?: readonly PaceMove[]; doneOf?(id: string): number; picked?: number; celebrate?: boolean; lanes?: Colour[];
}) {
  const still = useStill();
  const awake = useAppActive();
  const phase = useSharedValue(0);
  const kind = move?.movement ?? 'stand';
  const demo = !!move && !still && awake && !celebrate;
  useEffect(() => {
    phase.value = 0;
    if (!demo) return;
    // Two easy reps, then the athlete rests until another exercise is chosen.
    phase.value = withDelay(350, withTiming(2, run(figureCycleMs(kind) * 2, Easing.linear)));
    return () => cancelAnimation(phase);
  }, [demo, kind, phase]);
  const list: Colour[] = lanes ?? moves.map((item, i) => {
    const lane = laneOf(i);
    return { color: lane.fill, bed: lane.bed, share: doneOf ? Math.min(1, doneOf(item.id) / item.sets) : 1 };
  });
  const wide = Math.min(15, 52 / Math.max(1, list.length));
  return (
    <View style={[s.stage, { height }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height="100%" viewBox="0 0 226 226" preserveAspectRatio="xMaxYMid meet" style={StyleSheet.absoluteFill}>
        <Circle cx={118} cy={112} r={66} fill={p.color.skyBed} />
        <Circle cx={172} cy={62} r={21} fill={p.color.sun} opacity={0.9} />
        <G transform="rotate(-9 113 113)">
          {list.map(({ color, bed, share }, i) => {
            const r = 104 - i * (wide + 3.5);
            const length = 2 * 150 + Math.PI * r;
            return <Lane key={i} d={`M262 ${113 - r}H112A${r} ${r} 0 0 0 112 ${113 + r}H262`} length={length} width={i === picked && !lanes ? wide + 2.5 : wide}
              color={color} bed={bed} share={share} delay={i * 110} duration={900} />;
          })}
        </G>
        <Path d="M36 214q70-9 164 0q-84 10-164 0Z" fill={p.color.sky} opacity={0.35} />
      </Svg>
      <PlannedGrip move={move}>
        <PaperFigure decorative movement={kind} size={height * 0.86} state={celebrate ? 'celebrate' : demo ? 'demo' : 'still'} progress={demo ? phase : undefined} paused={!awake} />
      </PlannedGrip>
    </View>
  );
}

/** This week as a winding path. The path is walked up to today, and a tick marks each day with a workout. */
export function WeekPath({ now, days, saved, width, onPress }: { now: number; days: readonly number[]; saved: readonly PaceSession[]; width: number; onPress(): void }) {
  const today = (new Date(now).getDay() + 6) % 7;
  const scale = Math.min(1.3, useTextScale());
  const each = width / 7;
  const size = t.day * Math.max(1, scale * 0.94);
  const top = t.letter * scale + size / 2 + 2;
  const y = (i: number) => top + Math.sin(i * 1.05) * 5;
  let d = `M${each / 2} ${y(0)}`;
  let length = 0;
  for (let i = 1; i < 7; i++) {
    d += ` C${each * i} ${y(i - 1)} ${each * i} ${y(i)} ${each * (i + 0.5)} ${y(i)}`;
    length += Math.hypot(each, y(i) - y(i - 1));
  }
  const did = (i: number) => {
    const from = dayStart(now, i - today);
    return saved.some(item => item.savedAt >= from && item.savedAt < from + 86400000);
  };
  const count = Array.from({ length: 7 }, (_, i) => did(i)).filter(Boolean).length;
  return (
    <Tap onPress={onPress} testID="today-week" give={0.985} label={`This week. ${count === 1 ? '1 day' : `${count} days`} with a workout. Today is ${dayName(now, 'long')}`} hint="Opens your plan"
      style={[s.week, { minHeight: top + size / 2 + 6 }]}>
      <Svg width={width} height={top + size / 2 + 6} style={StyleSheet.absoluteFill} pointerEvents="none">
        <Lane d={d} length={length} width={7} color={p.color.mint} bed={p.theme.line} share={today / 6} duration={1100} />
      </Svg>
      {Array.from({ length: 7 }, (_, i) => {
        const at = dayStart(now, i - today);
        const ticked = did(i);
        const isToday = i === today;
        const planned = i > today && days.includes(i);
        return (
          <View key={i} style={[s.day, { width: each, top: y(i) - top }]}>
            <Txt role="small" color={isToday ? p.theme.ink : p.theme.muted} style={isToday && s.bold}>{dayName(at).slice(0, 2)}</Txt>
            <View style={[s.date, { width: size, height: size, borderRadius: size, backgroundColor: isToday ? p.theme.ink : ticked ? p.color.mint : planned ? p.color.sunBed : p.theme.paper }, planned && s.planned, !ticked && !isToday && !planned && s.plain]}>
              {ticked && !isToday ? <Icon name="check" size={18} color={p.theme.ink} />
                : <Txt role={scale > 1.2 ? 'small' : 'detail'} color={isToday ? p.theme.paper : planned ? p.theme.ink : p.theme.muted} style={isToday && s.bold}>{new Date(at).getDate()}</Txt>}
              {ticked && isToday && <View style={s.badge}><Icon name="check" size={11} color={p.theme.ink} /></View>}
            </View>
          </View>
        );
      })}
    </Tap>
  );
}

const faces: Record<string, Identity> = { Acorn: 'Acorn', Sunbeam: 'Sunbeam', 'Red Kite': 'Red Kite', Otter: 'Otter' };

function Runner({ name, you, done, i, x, y, play }: { name: string; you?: boolean; done: boolean; i: number; x: number; y: number; play: boolean }) {
  const still = useStill();
  const back = useSharedValue(still ? 0 : 1);
  useEffect(() => {
    if (still) back.value = 0;
    else if (play) back.value = withDelay(i * 90, withSpring(0, stride));
    return () => cancelAnimation(back);
  }, [back, i, play, still]);
  // Runners jog in along the lane from the left, the leader first.
  const jog = useAnimatedStyle(() => ({ transform: [{ translateX: -12 * back.value }, { translateY: -Math.abs(Math.sin(back.value * Math.PI * 2)) * 5 }] }));
  return (
    <Animated.View style={[s.runner, { left: x, top: y }, jog]}>
      {faces[name] ? <Face who={faces[name]} size={t.face} /> : (
        <View style={s.you}><Txt role="small" style={s.bold}>{you ? 'You' : name.slice(0, 1)}</Txt></View>
      )}
      {done && <View style={s.badge}><Icon name="check" size={11} color={p.theme.ink} /></View>}
    </Animated.View>
  );
}

/** The crew along one lane. Everyone who has checked in is past the ribbon. */
export function CrewLane({ crew }: { crew: Crew }) {
  const { ref, seen } = useSeen();
  // The crew runs a little closer together on a narrow phone, so its name keeps to one line.
  const wide = useWindowDimensions().width < t.narrow ? t.crewLaneSmall : t.crewLane;
  const order = [...crew.members].sort((a, b) => Number(a.done) - Number(b.done));
  const each = (wide - t.face) / Math.max(1, order.length - 1);
  const y = (i: number) => 9 + Math.sin(i * 1.3 + 0.6) * 6;
  const waiting = order.filter(member => !member.done).length;
  const share = crew.members.filter(member => member.done).length / crew.members.length;
  const d = `M4 ${t.crewHigh - 20}Q${wide * 0.3} ${t.crewHigh} ${wide * 0.55} ${t.crewHigh - 16}T${wide - 4} ${t.crewHigh - 18}`;
  return (
    <View ref={ref} collapsable={false} style={[s.crew, { width: wide }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={wide} height={t.crewHigh} style={StyleSheet.absoluteFill}>
        <Lane d={d} length={wide * 1.04} width={9} color={p.color.sky} bed={p.color.skyBed} share={share} play={seen} duration={900} />
      </Svg>
      {order.map((member, i) => <Runner key={member.name} {...member} i={order.length - i} x={i * each} y={y(i) - (i < waiting ? 0 : 1)} play={seen} />)}
    </View>
  );
}

/** Minutes for each day of this week, workouts and snacks together, as small lanes from the ground up. */
export function WeekBars({ now, history }: { now: number; history: readonly PaceSession[] }) {
  const { ref, seen } = useSeen();
  const week = bars(history, 'week', now);
  const most = Math.max(20, ...week.map(day => day.minutes + day.snackMinutes));
  const gap = (t.bars - t.bar) / 6;
  return (
    <View ref={ref} collapsable={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={t.bars} height={t.barHigh + t.bar}>
        {week.map((day, i) => {
          const minutes = day.minutes + day.snackMinutes;
          const tall = Math.max(0.01, minutes / most * t.barHigh);
          const x = t.bar / 2 + i * gap;
          const floor = t.barHigh + t.bar / 2;
          return (
            <G key={i}>
              <Circle cx={x} cy={floor} r={t.bar / 2} fill={p.theme.line} />
              {minutes > 0 && <Lane d={`M${x} ${floor}V${floor - tall}`} length={tall} width={t.bar} color={day.current ? p.color.coral : i % 2 ? p.color.sky : p.color.mint} play={seen} delay={i * 60} duration={600} />}
            </G>
          );
        })}
      </Svg>
    </View>
  );
}


const s = StyleSheet.create({
  bold: { fontFamily: p.theme.bold },
  stage: { alignItems: 'center', justifyContent: 'flex-end' },
  week: { flexDirection: 'row' },
  day: { alignItems: 'center', gap: p.space.xxs },
  date: { alignItems: 'center', justifyContent: 'center' },
  planned: { borderWidth: p.size.ring, borderColor: p.color.sun },
  plain: { borderWidth: p.size.ring, borderColor: p.theme.line },
  badge: { position: 'absolute', right: -p.space.xs, bottom: -p.space.xxs, width: p.size.bead + p.space.xxs, height: p.size.bead + p.space.xxs, borderRadius: p.size.bead, backgroundColor: p.color.mint, alignItems: 'center', justifyContent: 'center', borderWidth: p.size.ring, borderColor: p.theme.paper },
  crew: { height: t.crewHigh },
  runner: { position: 'absolute' },
  you: { width: t.face, height: t.face, borderRadius: t.face, alignItems: 'center', justifyContent: 'center', backgroundColor: p.color.sunBed, borderWidth: p.size.ring, borderColor: p.color.sun, borderStyle: 'dashed' },
});
