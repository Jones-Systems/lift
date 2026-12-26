// What is coming up: the planks of one signpost, each pointing on to a day in the plan.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useDemo } from '../t3t4-core/app';
import { DAYS, monthOf, plural, workoutOn, type Day, type Workout } from '../t3t4-core/model';
import { Hill, Press, Rise, signPath, SignButton, Txt } from './kit';
import { c, size, sp } from './tokens';

function Plank({ day, workout, order, onPress }: { day: Day; workout: Workout; order: number; onPress: () => void }) {
  const [box, setBox] = useState({ w: 0, h: 0 });
  const left = order % 2 === 1;
  const away = Math.round((day.ms - DAYS[2].ms) / 86_400_000);
  const when = away < 7 ? day.weekday : `${day.weekday}, ${monthOf(day.ms)} ${day.date}`;
  return (
    <Rise order={order} from={26} style={left ? s.plankLeft : s.plankRight}>
      <Press onPress={onPress} label={`${when}: ${workout.title}, ${workout.minutes} minutes. Opens the plan`}>
        <View onLayout={(event) => setBox({ w: event.nativeEvent.layout.width, h: event.nativeEvent.layout.height })} style={[s.plank, left ? s.textLeft : s.textRight]}>
          {box.w ? <View pointerEvents="none" style={StyleSheet.absoluteFill}><Svg width={box.w} height={box.h}><Path d={signPath(box.w, box.h, 26)} fill={c.bark} transform={left ? `translate(${box.w} 0) scale(-1 1)` : undefined} /><Path d={`M22 ${box.h * 0.3} L${box.w - 60} ${box.h * 0.26} M40 ${box.h * 0.76} L${box.w - 44} ${box.h * 0.8}`} stroke={c.shade} strokeWidth={2} /></Svg></View> : null}
          <Txt role="strong" color={c.onForest}>{workout.title}</Txt>
          <Txt role="note" color={c.onForestSoft}>{`${when}, ${plural(workout.minutes, 'minute')}`}</Txt>
        </View>
      </Press>
    </Rise>
  );
}

export function TodayAhead() {
  const { state, act, go } = useDemo();
  const next = DAYS.slice(3).map((day) => ({ day, workout: workoutOn(state, day.id) })).filter((row): row is { day: Day; workout: Workout } => !!row.workout).slice(0, 3);
  const open = (id: string) => { act({ type: 'day', id }); go('plan'); };
  return (
    <Hill color={c.dayDeep} seed={26} crest={22} flush style={s.section}>
      <Txt role="heading" accessibilityRole="header" style={s.title}>Coming up</Txt>
      <View style={s.post}>
        <View style={s.pole} />
        {next.map(({ day, workout }, i) => <Plank key={workout.id} day={day} workout={workout} order={i} onPress={() => open(day.id)} />)}
      </View>
      <SignButton label="See the whole plan" tone="quiet" small onPress={() => go('plan')} style={s.all} />
    </Hill>
  );
}

const s = StyleSheet.create({
  section: { marginTop: -sp[20], marginBottom: -sp[48], paddingTop: sp[40], paddingBottom: sp[56], paddingHorizontal: size.gutter },
  title: { paddingBottom: sp[12] },
  post: { gap: sp[12], paddingBottom: sp[24], paddingTop: sp[10] }, pole: { position: 'absolute', left: size.scene / 2, top: 0, bottom: 0, width: sp[14], backgroundColor: c.boot, borderTopLeftRadius: sp[6], borderTopRightRadius: sp[6] },
  plank: { minHeight: size.button, justifyContent: 'center', paddingVertical: sp[10] }, plankRight: { marginRight: sp[24] }, plankLeft: { marginLeft: sp[24] },
  textRight: { paddingLeft: sp[20], paddingRight: sp[40] }, textLeft: { paddingLeft: sp[40], paddingRight: sp[20] },
  all: { alignSelf: 'flex-start' },
});
