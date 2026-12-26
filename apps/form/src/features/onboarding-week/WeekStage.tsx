// The week on screen: the silk picture with each day's number, set marks, rest and walk marks riding on it, the day
// names along its foot, and the touch layer that lets people tap, pull and slide sessions.
import { memo, useEffect, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { DAY1, DAY3, DAYS, setCount, warmUpFor, type Answers, type PlannedSession } from './model';
import { T, useLook } from './parts';
import { Hands, OnCrest, type SilkState } from './Silk';
import { geo, S, space } from './weektokens';

/** One row for each movement, one dot for each set, a sun-coloured bar for the warm-up. */
const Marks = memo(function Marks({ session, answers, height, width, detail }: { session: PlannedSession; answers: Answers; height: number; width: number; detail: 'plain' | 'sets' | 'kit' }) {
  const { p, still, easier } = useLook();
  const rows = session.moves.length + 1;
  const gap = Math.min(23, (height - 10) / rows);
  const r = Math.min(3.6, gap * 0.24);
  const ink = easier ? p.dot : p.ink;
  const pop = useSharedValue(still ? 1 : 0);
  const signature = `${detail}:${session.moves.map((m) => `${m.move.id}${m.sets.length}`).join()}`;
  useEffect(() => {
    if (still) { pop.value = 1; return; }
    pop.value = 0.6;
    pop.value = withDelay(120, withSpring(1, { stiffness: 210, damping: 10, mass: 0.7 }));
  }, [pop, signature, still]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  const warm = Math.min(26, 8 + warmUpFor(answers) * 2);
  const sets = detail === 'plain' ? 1 : setCount(answers, session.minutes);
  return (
    <Reanimated.View style={style}>
      <Svg width={width} height={height}>
        <Rect x={width / 2 - warm / 2} y={gap * 0.5 - r} width={warm} height={r * 2} rx={r} fill={easier ? p.sun : p.pick} />
        {session.moves.map((planned, row) => {
          const count = detail === 'plain' ? 1 : Math.max(sets, planned.sets.length);
          const y = gap * (row + 1.5);
          return (
            <G key={planned.slot}>
              {Array.from({ length: count }, (_, i) => {
                const x = width / 2 + (i - (count - 1) / 2) * r * 3.3;
                if (detail !== 'kit' || planned.move.load === 'dumbbells' || planned.move.load === 'kettlebell') return <Circle key={i} cx={x} cy={y} r={r} fill={ink} />;
                if (planned.move.load === 'band') return <Rect key={i} x={x - r * 1.25} y={y - r * 0.55} width={r * 2.5} height={r * 1.1} rx={r * 0.5} fill={ink} />;
                return <Circle key={i} cx={x} cy={y} r={r * 0.86} fill="none" stroke={ink} strokeWidth={r * 0.55} />;
              })}
            </G>
          );
        })}
      </Svg>
    </Reanimated.View>
  );
});

function RestMark({ walk, show }: { walk: boolean; show: boolean }) {
  const { p, still } = useLook();
  const pop = useSharedValue(still ? 1 : 0);
  useEffect(() => { pop.value = still ? 1 : 0; if (!still) pop.value = withDelay(260, withSpring(1, { stiffness: 180, damping: 9 })); }, [pop, still, walk, show]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }, { rotate: `${(1 - pop.value) * -50}deg` }] }));
  if (!show) return null;
  return (
    <Reanimated.View style={style}>
      <Svg width={22} height={22} viewBox="0 0 22 22">
        {walk ? (
          <G fill={p.ink}>
            <Path d="M5.2 13.4c-1.7.3-2.6-1.5-2.3-3.7.3-2.300 1.600-3.700 3-3.500 1.400.2 2 1.700 1.700 3.700-.2 1.600-.9 3.200-2.400 3.500Z" /><Path d="M3.700 15.200l2.700-.4c.3 1.600-.1 2.800-1.100 3-1 .1-1.700-1-1.600-2.600Z" />
            <Path d="M16.800 9.400c1.700.3 2.600-1.500 2.300-3.700-.3-2.300-1.600-3.700-3-3.500-1.400.2-2 1.700-1.700 3.700.2 1.600.9 3.200 2.400 3.500Z" /><Path d="M18.300 11.200l-2.700-.4c-.3 1.600.1 2.800 1.100 3 1 .1 1.700-1 1.600-2.600Z" />
          </G>
        ) : <Path d="M17.600 13.600A7.400 7.400 0 0 1 8.200 4.200a7.600 7.600 0 1 0 9.400 9.400Z" fill={p.ink} />}
      </Svg>
    </Reanimated.View>
  );
}

export function WeekStage({ silk, answers, plan, heights, height, base, detail, showRest, showNumbers, selected, onDay, dayRole, hands, today, dayLabel, bell }: {
  silk: SilkState; answers: Answers; plan: readonly (PlannedSession | null)[]; heights: readonly number[]; height: number; base: number;
  detail: 'plain' | 'sets' | 'kit'; showRest: boolean; showNumbers: boolean; selected: number | null;
  onDay?: (day: number) => void; dayRole?: 'checkbox' | 'button'; hands?: Parameters<typeof Hands>[0]['gesture']; today: number;
  dayLabel: (day: number) => string; bell?: ReactNode;
}) {
  const { p, large, easier } = useLook();
  const col = silk.width / 7;
  const columns = (
    <>
      {DAYS.map((name, day) => onDay ? (
        <Pressable key={name} testID={`week-day-${day}`} accessibilityRole={dayRole} accessibilityLabel={dayLabel(day)}
          accessibilityState={dayRole === 'checkbox' ? { checked: answers.sessions[day] > 0 } : { selected: selected === day }}
          onPress={() => onDay(day)} style={[S.dayTouch, { left: day * col, width: col }]} />
      ) : null)}
    </>
  );
  return (
    <View style={[S.stage, { height: base + geo.labels }]} pointerEvents="box-none">
      {plan.map((session, day) => session ? (
        <View key={day} pointerEvents="none" style={S.abs} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <OnCrest state={silk} day={day} offset={10}><Marks session={session} answers={answers} height={Math.max(24, heights[day] - 4)} width={col} detail={detail} /></OnCrest>
          {showNumbers ? <OnCrest state={silk} day={day} offset={-28} lifted wide={space.m}><T role="number" center>{String(session.minutes)}</T></OnCrest> : null}
        </View>
      ) : (
        <View key={day} pointerEvents="none" style={S.abs} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <OnCrest state={silk} day={day} offset={-28} lifted><RestMark walk={answers.walks[day]} show={showRest} /></OnCrest>
        </View>
      ))}
      {bell}
      <View style={[S.labels, { top: base - space.xxs }]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {DAY3.map((name, day) => {
          const on = selected === day;
          return (
            <View key={name} style={[S.label, { width: col }]}>
              <View style={[S.labelPill, on && { backgroundColor: p.action }, !on && day === today && { borderColor: easier ? p.ink : p.edge }]}>
                <T role="day" tone={on ? 'onAction' : answers.sessions[day] ? 'ink' : 'soft'} numberOfLines={1}>{large ? DAY1[day] : name}</T>
              </View>
            </View>
          );
        })}
      </View>
      {hands ? <Hands gesture={hands} style={[S.stageTouch, { height: base + geo.labels - geo.header, top: geo.header }]}>{columns}</Hands>
        : <View style={[S.stageTouch, { height: base + geo.labels - geo.header, top: geo.header }]} pointerEvents="box-none">{columns}</View>}
    </View>
  );
}
