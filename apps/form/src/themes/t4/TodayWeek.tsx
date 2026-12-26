// The week as a path over the meadow. Days are stops: ticked once done, open while planned, and the walker stands at today.
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import Reanimated, { Easing, interpolate, runOnJS, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useDemo, useRoom, type DemoApp } from '../t3t4-core/app';
import { smooth, type P } from '../t3t4-core/draw';
import { DAYS, weekdayOf, type Day } from '../t3t4-core/model';
import { logOf } from './HistoryDay';
import { Hill, Press, Txt } from './kit';
import { DrawnPath } from './land';
import { Leaf, Walker } from './TodayMarks';
import { c, size, sp } from './tokens';
import { walkClip } from './WorkoutPoses';

const WEEK = DAYS.slice(0, 7);
const TODAY_AT = WEEK.findIndex((day) => day.kind === 'today');
const WAVE = [64, 57, 66, 60, 54, 62, 56];
const WALKER = 56;
/** Apps that have already shown the walk from Monday to today. It plays once, not on every visit. */
const shown = new WeakSet<DemoApp['act']>();

export function TodayWeek({ chosen, onChoose }: { chosen: string; onChoose: (day: Day) => void }) {
  const { state, act, reduceMotion } = useDemo();
  const { width, fontScale } = useRoom();
  const large = fontScale > 1.4;
  const cell = width / 7;
  const stops = useMemo(() => WEEK.map((_, i): P => [cell * (i + 0.5), WAVE[i]]), [cell]);
  const path = useMemo<P[]>(() => [[-12, 70], ...stops, [width + 12, 64]], [stops, width]);
  const covered = path.slice(0, TODAY_AT + 2);
  const logs = WEEK.map((day) => { const { workout, entry, snack, moved } = logOf(state, day); return { planned: !!workout, done: moved || (!!entry && !day.past), early: !moved && !!entry, snack: !!snack }; });
  const [walking, setWalking] = useState(() => !reduceMotion && !shown.has(act));
  const [firstTime] = useState(walking);
  const at = useSharedValue(walking ? 0 : TODAY_AT);
  useEffect(() => {
    shown.add(act);
    if (!walking) { at.value = TODAY_AT; return; }
    // Three whole strides at the walker's own pace, so the boots do not slide and the last step ends as it stands.
    at.value = withDelay(220, withTiming(TODAY_AT, { duration: walkClip.cycleMs * 3 - 220, easing: Easing.bezier(0.3, 0.2, 0.7, 0.8) }, (over) => { 'worklet'; if (over) runOnJS(setWalking)(false); }));
  }, [at, act, walking]);
  const places = WEEK.map((_, i) => i);
  const aside = logs[TODAY_AT].done ? sp[20] : 0;
  const walk = useAnimatedStyle(() => ({ transform: [{ translateX: cell * (at.value + 0.5) + aside }, { translateY: interpolate(at.value, places, WAVE) }] }), [cell, aside]);
  const word = (day: Day, { done, early, snack, planned }: (typeof logs)[number]) => `${weekdayOf(day.ms)} ${day.date}, ${day.kind === 'today' ? 'today, ' : ''}${done ? `workout done${early ? ' early' : ''}` : snack ? 'exercise snack done' : planned ? 'workout planned' : 'rest day'}`;
  return (
    <Hill color={c.sage} seed={5} crest={20} flush>
      <View pointerEvents="none" style={s.path}>
        <Svg width={width} height={90}>
          <Path d={smooth(path, false)} stroke={c.day} strokeWidth={15} fill="none" strokeLinecap="round" />
          {firstTime ? <DrawnPath points={covered} color={c.ochre} width={6} delay={250} /> : <Path d={smooth(covered, false)} stroke={c.ochre} strokeWidth={6} fill="none" strokeLinecap="round" />}
          {stops.map(([x, y], i) => {
            const day = WEEK[i];
            if (logs[i].done) return <Path key={day.id} d={`M${x - 11} ${y} a11 11 0 1 0 22 0 a11 11 0 1 0 -22 0 Z`} fill={c.forest} stroke={c.day} strokeWidth={2} />;
            if (day.kind === 'today') return <Circle key={day.id} cx={x} cy={y} r={11} fill={c.sun} stroke={c.forest} strokeWidth={3} />;
            if (logs[i].planned) return <Circle key={day.id} cx={x} cy={y} r={9} fill={c.day} stroke={c.forest} strokeWidth={3} />;
            return logs[i].snack ? null : <Circle key={day.id} cx={x} cy={y} r={4} fill={c.moss} />;
          })}
          {stops.map(([x, y], i) => (logs[i].done ? <Path key={i} d={`M${x - 5} ${y + 0.5} L${x - 1.4} ${y + 4} L${x + 5} ${y - 3.6}`} stroke={c.day} strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" fill="none" /> : null))}
        </Svg>
        {stops.map(([x, y], i) => (!logs[i].done && logs[i].snack ? <View key={i} style={[s.leaf, { left: x - 12, top: y - 14 }]}><Leaf size={24} /></View> : null))}
        <Reanimated.View style={[s.walker, walk]}><Walker height={WALKER} walking={walking} /></Reanimated.View>
      </View>
      <View style={s.days}>
        {WEEK.map((day, i) => {
          const on = day.id === chosen;
          return (
            <Press key={day.id} label={word(day, logs[i])} hint="Shows what is on this day" selected={on} onPress={() => onChoose(day)} style={s.day}>
              <View style={s.stop}>
                <Txt role={on || day.kind === 'today' ? 'noteStrong' : 'note'} center>{large ? day.letter : weekdayOf(day.ms).slice(0, 3)}</Txt>
                <Txt role={large ? 'noteStrong' : 'strong'} center>{day.date}</Txt>
                <View style={[s.blaze, on && s.blazeOn]} />
              </View>
            </Press>
          );
        })}
      </View>
    </Hill>
  );
}

const s = StyleSheet.create({
  path: { position: 'absolute', left: 0, right: 0, top: 0 }, walker: { position: 'absolute', left: 0, top: 0 }, leaf: { position: 'absolute' },
  days: { flexDirection: 'row' }, day: { flex: 1 }, stop: { alignItems: 'center', paddingTop: sp[72] + sp[6], paddingBottom: sp[28] },
  blaze: { width: sp[28], height: sp[6], borderRadius: size.round, backgroundColor: c.clear }, blazeOn: { backgroundColor: c.clay },
});
