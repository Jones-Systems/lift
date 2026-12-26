// The week on screen: the silk picture with each day's number, set marks, rest and walk marks riding on it, the day
// names along its foot, and the touch layer that lets people tap, pull and slide sessions.
import { memo, useEffect, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { DAY1, DAY3, DAYS, setCount, warmUpFor, type Answers, type Load, type PlannedSession } from './model';
import { T, useLook } from './parts';
import { dayWidth, dayX, Hands, hill, OnCrest, OnHem, type SilkState } from './Silk';
import { geo, motion as M, S, space } from './weektokens';

const MOON = 'M17.600 13.600A7.400 7.400 0 0 1 8.200 4.200a7.600 7.600 0 1 0 9.400 9.400Z';
const FEET = [
  'M5.2 13.4c-1.7.3-2.6-1.5-2.3-3.7.3-2.300 1.600-3.700 3-3.500 1.400.2 2 1.700 1.700 3.700-.2 1.600-.9 3.200-2.400 3.500Z',
  'M3.700 15.200l2.700-.4c.3 1.600-.1 2.800-1.100 3-1 .1-1.700-1-1.600-2.600Z',
  'M16.800 9.400c1.700.3 2.600-1.500 2.300-3.700-.3-2.300-1.600-3.700-3-3.500-1.400.2-2 1.700-1.700 3.700.2 1.600.9 3.200 2.400 3.500Z',
  'M18.300 11.200l-2.700-.4c-.3 1.600.1 2.800 1.100 3 1 .1 1.700-1 1.600-2.600Z',
];

type Mark = 'dot' | 'weight' | 'band';
const markOf = (load: Load): Mark => (load === 'bodyweight' ? 'dot' : load === 'band' ? 'band' : 'weight');

/** One set. Round for your own weight, an upright bar for weights, a dash for a band. */
function SetMark({ kind, x, y, r, ink }: { kind: Mark; x: number; y: number; r: number; ink: string }) {
  if (kind === 'dot') return <Circle cx={x} cy={y} r={r} fill={ink} />;
  if (kind === 'band') return <Rect x={x - r * 1.35} y={y - r * 0.5} width={r * 2.7} height={r} rx={r * 0.5} fill={ink} />;
  return <Rect x={x - r * 0.62} y={y - r * 1.45} width={r * 1.24} height={r * 2.9} rx={r * 0.62} fill={ink} />;
}

/** What the marks on the hills mean, in the same marks. Only what is in this week is listed. */
export function MarkKey({ answers, plan, full }: { answers: Answers; plan: readonly (PlannedSession | null)[]; full?: boolean }) {
  const { p, scale } = useLook();
  const loads = new Set(plan.flatMap((session) => session?.moves ?? []).map((planned) => markOf(planned.move.load)));
  const size = 26 * Math.min(1.5, scale);
  const items: { id: string; word: string; art: ReactNode }[] = [];
  if (full || !answers.kit.length) items.push({ id: 'row', word: 'Each row is a movement, each mark a set', art: [5, 13, 21].map((x) => <SetMark key={x} kind="dot" x={x} y={13} r={3.4} ink={p.ink} />) });
  if (answers.kit.length) {
    if (loads.has('dot')) items.push({ id: 'dot', word: 'Bodyweight', art: <SetMark kind="dot" x={13} y={13} r={5} ink={p.ink} /> });
    if (loads.has('weight')) items.push({ id: 'weight', word: 'Weights', art: <SetMark kind="weight" x={13} y={13} r={5} ink={p.ink} /> });
    if (loads.has('band')) items.push({ id: 'band', word: 'Band', art: <SetMark kind="band" x={13} y={13} r={6} ink={p.ink} /> });
  }
  if (full) {
    items.push({ id: 'warm', word: 'Warm-up', art: <Rect x={2} y={9} width={22} height={8} rx={4} fill={p.pick} stroke={p.ink} strokeWidth={1.5} /> });
    items.push({ id: 'rest', word: 'Rest', art: <G transform="translate(2 2)"><Path d={MOON} fill={p.ink} /></G> });
    if (answers.walks.some(Boolean)) items.push({ id: 'walk', word: 'Easy walk', art: <G transform="translate(2 2)" fill={p.ink}>{FEET.map((d) => <Path key={d} d={d} />)}</G> });
  }
  return (
    <View style={S.key} testID="week-key">
      {items.map((item) => <View key={item.id} style={S.keyItem}><Svg width={size} height={size} viewBox="0 0 26 26">{item.art}</Svg><T role="note" tone="soft" style={{ flexShrink: 1 }}>{item.word}</T></View>)}
    </View>
  );
}

/** One row for each movement, one dot for each set, a sun-coloured bar for the warm-up. */
const Marks = memo(function Marks({ session, answers, height, width, detail, quiet }: { quiet: boolean; session: PlannedSession; answers: Answers; height: number; width: number; detail: 'plain' | 'sets' | 'kit' }) {
  const { p, still, easier } = useLook();
  const all = session.moves.length + 1;
  const gap = Math.max(6.5, Math.min(23, (height - 4) / all));
  const shown = session.moves;
  const r = Math.min(3.8, gap * 0.29);
  const ink = p.ink;
  const pop = useSharedValue(still ? 1 : 0);
  const signature = `${detail}:${session.moves.map((m) => `${m.move.id}${m.sets.length}`).join()}`;
  useEffect(() => {
    if (still) { pop.value = 1; return; }
    pop.value = 0.8;
    pop.value = withDelay(120, withSpring(1, { stiffness: 210, damping: 15, mass: 0.7 }));
  }, [pop, signature, still]);
  const tone = useSharedValue(quiet ? M.hush : 1);
  useEffect(() => { tone.value = still ? (quiet ? M.hush : 1) : withTiming(quiet ? M.hush : 1, { duration: M.content }); }, [quiet, still, tone]);
  const style = useAnimatedStyle(() => ({ opacity: tone.value, transform: [{ scale: pop.value }] }));
  const warm = Math.min(30, 6 + warmUpFor(answers) * 2.4);
  const sets = detail === 'plain' ? 1 : setCount(answers, session.minutes);
  return (
    <Reanimated.View style={style}>
      <Svg width={width} height={height}>
        <Rect x={width / 2 - warm / 2} y={gap * 0.5 - r} width={warm} height={r * 2} rx={r} fill={p.pick} stroke={easier ? p.ink : 'none'} strokeWidth={easier ? 1 : 0} />
        {shown.map((planned, row) => {
          const count = detail === 'plain' ? 1 : Math.max(sets, planned.sets.length);
          const y = gap * (row + 1.5);
          return (
            <G key={planned.slot}>
              {Array.from({ length: count }, (_, i) => {
                return <SetMark key={i} kind={detail === 'kit' ? markOf(planned.move.load) : 'dot'} x={width / 2 + (i - (count - 1) / 2) * r * 3.2} y={y} r={r} ink={ink} />;
              })}
            </G>
          );
        })}
      </Svg>
    </Reanimated.View>
  );
});

function RestMark({ walk, show, add }: { walk: boolean; show: boolean; add?: boolean }) {
  const { p, still } = useLook();
  const pop = useSharedValue(still ? 1 : 0);
  useEffect(() => { pop.value = still ? 1 : 0; if (!still) pop.value = withDelay(260, withSpring(1, { stiffness: 170, damping: 15 })); }, [pop, still, walk, show, add]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }, { rotate: `${(1 - pop.value) * -24}deg` }] }));
  if (add) return <Reanimated.View style={style}><Svg width={26} height={26} viewBox="0 0 26 26"><Circle cx={13} cy={13} r={12} fill={p.pick} stroke={p.action} strokeWidth={1.5} /><Path d="M13 8v10M8 13h10" stroke={p.action} strokeWidth={2.4} strokeLinecap="round" /></Svg></Reanimated.View>;
  if (!show) return null;
  return (
    <Reanimated.View style={style}>
      <Svg width={22} height={22} viewBox="0 0 22 22">
        {walk ? (
          <G fill={p.ink}>{FEET.map((d) => <Path key={d} d={d} />)}</G>
        ) : <Path d={MOON} fill={p.ink} />}
      </Svg>
    </Reanimated.View>
  );
}

/** Dotted hills on an empty week, to show what a session looks like before there is one. */
function Ghost({ days, tall, foot, width, height }: { days: readonly number[]; tall: number; foot: number; width: number; height: number }) {
  const { p, still, easier } = useLook();
  const v = useSharedValue(still ? 1 : 0);
  useEffect(() => { v.value = still ? 1 : withDelay(M.ghost, withTiming(1, { duration: M.dye })); }, [still, v]);
  const style = useAnimatedStyle(() => ({ opacity: v.value, transform: [{ translateY: (1 - v.value) * 24 }] }));
  const path = (day: number) => {
    const points = Array.from({ length: 41 }, (_, i) => (i / 40 - 0.5) * 2);
    return points.map((d, i) => `${i ? 'L' : 'M'}${(dayX(day, width) + d * dayWidth(width)).toFixed(1)} ${(height - foot - tall * hill(d)).toFixed(1)}`).join('');
  };
  return (
    <Reanimated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[S.abs, style]}>
      <Svg width={width} height={height}>
        {days.map((day) => <Path key={day} d={path(day)} fill={easier ? 'none' : p.pick} fillOpacity={0.42} stroke={p.edge} strokeWidth={2} strokeDasharray="1 7" strokeLinecap="round" />)}
      </Svg>
    </Reanimated.View>
  );
}

export function WeekStage({ silk, answers, plan, heights, height, base, detail, showRest, kept = [], adding, showNumbers, selected, focus = null, onDay, dayRole, hands, today, dayLabel, ghost }: {
  silk: SilkState; answers: Answers; plan: readonly (PlannedSession | null)[]; heights: readonly number[]; height: number; base: number;
  detail: 'plain' | 'sets' | 'kit'; showRest: boolean; kept?: readonly number[]; adding: boolean; showNumbers: boolean; selected: number | null;
  /** The day being talked about: its marks stay strong while the others soften. */
  focus?: number | null;
  onDay?: (day: number) => void; dayRole?: 'checkbox' | 'button'; hands?: Parameters<typeof Hands>[0]['gesture']; today: number;
  dayLabel: (day: number) => string;
  /** A suggestion for an empty week: these days, this tall. */
  ghost?: { days: readonly number[]; tall: number; foot: number } | null;
}) {
  const { p, large, easier } = useLook();
  const col = dayWidth(silk.width);
  const columns = (
    <>
      {DAYS.map((name, day) => onDay ? (
        <Pressable key={name} testID={`week-day-${day}`} accessibilityRole={dayRole} accessibilityLabel={dayLabel(day)}
          accessibilityState={dayRole === 'checkbox' ? { checked: answers.sessions[day] > 0 } : { selected: selected === day }}
          onPress={() => onDay(day)} style={[S.dayTouch, { left: geo.weekInset + day * col, width: col }]} />
      ) : null)}
    </>
  );
  return (
    <View style={[S.stage, { height: base + geo.labels }]} pointerEvents="box-none">
      {ghost ? <Ghost {...ghost} width={silk.width} height={base} /> : null}
      {plan.map((session, day) => session ? (
        <View key={day} pointerEvents="none" style={S.abs} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <OnCrest state={silk} day={day} offset={10} full={heights[day]}><Marks session={session} answers={answers} height={Math.max(24, heights[day] - 4)} width={col} detail={detail} quiet={focus !== null && focus !== day} /></OnCrest>
          {showNumbers ? <OnCrest state={silk} day={day} offset={-28} lifted wide={space.m}><T role="number" center>{String(session.minutes)}</T></OnCrest> : null}
        </View>
      ) : (
        <View key={day} pointerEvents="none" style={S.abs} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <OnCrest state={silk} day={day} offset={-28} lifted resting><RestMark walk={answers.walks[day]} show={showRest && !kept.includes(day)} add={adding} /></OnCrest>
        </View>
      ))}
      <OnHem state={silk} base={base} style={S.abs}>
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
      </OnHem>
      {hands ? <Hands gesture={hands} style={[S.stageTouch, { height: base + geo.labels - geo.header, top: geo.header }]}>{columns}</Hands>
        : <View style={[S.stageTouch, { height: base + geo.labels - geo.header, top: geo.header }]} pointerEvents="box-none">{columns}</View>}
    </View>
  );
}
