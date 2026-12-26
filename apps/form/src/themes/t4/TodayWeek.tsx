// The week as a path over the meadow. Days are stops: a flag where you have been, the hiker where you are.
import { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import Reanimated, { Easing, interpolate, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useDemo, useRoom } from '../t3t4-core/app';
import { smooth, type P } from '../t3t4-core/draw';
import { DAYS, isSaved, weekdayOf, type Day } from '../t3t4-core/model';
import { Hill, Press, Txt } from './kit';
import { DrawnPath } from './land';
import { Hiker } from './TodayHiker';
import { c, size, sp } from './tokens';

const WEEK = DAYS.slice(0, 7);
const TODAY_AT = WEEK.findIndex((day) => day.kind === 'today');
const WAVE = [64, 57, 66, 60, 54, 62, 56];
const HIKER = 54;

export function TodayWeek({ chosen, onChoose }: { chosen: string; onChoose: (day: Day) => void }) {
  const { state, reduceMotion } = useDemo();
  const { width, fontScale } = useRoom();
  const large = fontScale > 1.4;
  const saved = isSaved(state);
  const cell = width / 7;
  const stops = useMemo(() => WEEK.map((_, i): P => [cell * (i + 0.5), WAVE[i]]), [cell]);
  const path = useMemo<P[]>(() => [[-12, 70], ...stops, [width + 12, 64]], [stops, width]);
  const walked = path.slice(0, TODAY_AT + 2);
  const at = useSharedValue(reduceMotion ? TODAY_AT : 0);
  useEffect(() => { at.value = reduceMotion ? TODAY_AT : withDelay(350, withTiming(TODAY_AT, { duration: 1900, easing: Easing.inOut(Easing.sin) })); }, [at, reduceMotion]);
  // Three whole steps between stops, so both boots are down when the walk ends.
  const stride = useDerivedValue(() => Math.sin(at.value * Math.PI * 2 * 3));
  const places = WEEK.map((_, i) => i);
  const walk = useAnimatedStyle(() => ({ transform: [{ translateX: cell * (at.value + 0.5) - HIKER / 3 }, { translateY: interpolate(at.value, places, WAVE) - HIKER + 2 - Math.abs(stride.value) * 1.5 }] }), [cell]);
  const word = (day: Day, planned: boolean, done: boolean) => `${weekdayOf(day.ms)} ${day.date}, ${day.kind === 'today' ? 'today, ' : ''}${done ? 'workout done' : planned || day.kind === 'today' ? 'workout planned' : snackOn(day) ? 'exercise snack' : 'rest day'}`;
  const snackOn = (day: Day) => state.history.some((entry) => entry.ms === day.ms && entry.kind === 'snack');
  return (
    <Hill color={c.sage} seed={5} crest={20} flush>
      <View pointerEvents="none" style={s.path}>
        <Svg width={width} height={90}>
          <Path d={smooth(path, false)} stroke={c.day} strokeWidth={15} fill="none" strokeLinecap="round" />
          <DrawnPath points={walked} color={c.ochre} width={6} delay={250} />
          {stops.map(([x, y], i) => {
            const day = WEEK[i];
            const done = day.kind === 'done' || (day.kind === 'today' && saved);
            // Today's flag stands behind the hiker, not under them.
            const pole = i === TODAY_AT ? x - 21 : x;
            if (done) return <Path key={day.id} d={`M${pole} ${y + 2} L${pole} ${y - 36} M${pole} ${y - 36} L${pole + 19} ${y - 29} L${pole} ${y - 21} Z`} stroke={c.pine} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill={c.clay} />;
            if (day.kind === 'planned') return <Circle key={day.id} cx={x} cy={y} r={9} fill={c.day} stroke={c.forest} strokeWidth={3} />;
            return <Circle key={day.id} cx={x} cy={y} r={snackOn(day) ? 6 : 4} fill={snackOn(day) ? c.ochreDeep : c.moss} />;
          })}
        </Svg>
        <Reanimated.View style={[s.walker, walk]}><Hiker height={HIKER} stride={stride} /></Reanimated.View>
      </View>
      <View style={s.days}>
        {WEEK.map((day) => {
          const on = day.id === chosen;
          const role = on || day.kind === 'today' ? 'noteStrong' : 'note';
          return (
            <Press key={day.id} label={word(day, day.kind === 'planned', day.kind === 'done' || (day.kind === 'today' && saved))} hint="Shows what is on this day" selected={on} onPress={() => onChoose(day)} style={s.day}>
              <View style={s.stop}>
                <Txt role={role} center>{large ? day.letter : weekdayOf(day.ms).slice(0, 3)}</Txt>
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
  path: { position: 'absolute', left: 0, right: 0, top: 0 }, walker: { position: 'absolute', left: 0, top: 0 },
  days: { flexDirection: 'row' }, day: { flex: 1 }, stop: { alignItems: 'center', paddingTop: sp[72] + sp[6], paddingBottom: sp[28] },
  blaze: { width: sp[28], height: sp[6], borderRadius: size.round, backgroundColor: c.clear }, blazeOn: { backgroundColor: c.clay },
});
