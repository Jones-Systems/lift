// Further trails: the next workouts sideways, each a small map with its own winding route.
import { ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useDemo, useRoom } from '../t3t4-core/app';
import { smooth, type P } from '../t3t4-core/draw';
import { DAYS, monthOf, plural, workoutOn, type Day, type Workout } from '../t3t4-core/model';
import { Hill, Press, Rise, Txt } from './kit';
import { Landmark } from './land';
import { c, size, sp } from './tokens';

const GROUND = [c.mist, c.lakePale, c.dawn, c.clayPale] as const;

export function PlanAhead({ onOpen }: { onOpen: (day: Day) => void }) {
  const { state } = useDemo();
  const { fontScale } = useRoom();
  const grow = Math.min(fontScale, 1.5);
  const next = DAYS.filter((day) => !day.past && day.kind !== 'today' && day.id !== state.dayId).map((day) => ({ day, workout: workoutOn(state, day.id) })).filter((row): row is { day: Day; workout: Workout } => !!row.workout);
  return (
    <Hill color={c.forest} seed={23} crest={26} flush style={s.section}>
      <Txt role="heading" color={c.onForest} accessibilityRole="header" style={s.title}>Trails coming up</Txt>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.row}>
        {next.map(({ day, workout }, n) => {
          const wide = (n % 2 ? 214 : 246) * grow;
          const cell = (wide - 28) / workout.items.length;
          const path = workout.items.map((_, i): P => [14 + cell * (i + 0.5), 30 + ((i + n) % 2 ? 26 : 0)]);
          const route = smooth([[-10, 44], ...path, [wide + 10, 36]], false);
          return (
            <Rise key={workout.id} order={n} from={30}>
              <Press onPress={() => onOpen(day)} label={`${day.weekday}, ${monthOf(day.ms)} ${day.date}: ${workout.title}, ${workout.minutes} minutes, ${plural(workout.items.length, 'exercise')}`} hint="Shows this workout on the map">
                <Hill color={GROUND[n % 4]} seed={50 + n * 3} crest={24} style={[s.card, { width: wide }]}>
                  <View pointerEvents="none" style={s.map}>
                    <Svg width={wide} height={88} style={StyleSheet.absoluteFill}><Path d={route} stroke={c.day} strokeWidth={9} fill="none" /><Path d={route} stroke={c.ochreDeep} strokeWidth={3} strokeDasharray="1 7" strokeLinecap="round" fill="none" /></Svg>
                    {path.map(([x, y], i) => <View key={i} style={[s.stop, { left: x - 17, top: y - 17 }]}><Landmark index={i} size={34} /></View>)}
                  </View>
                  <View style={s.words}><Txt role="note">{`${day.weekday}, ${monthOf(day.ms).slice(0, 3)} ${day.date}`}</Txt><Txt role="heading">{workout.title}</Txt><Txt role="note">{`${workout.minutes} minutes`}</Txt></View>
                </Hill>
              </Press>
            </Rise>
          );
        })}
      </ScrollView>
    </Hill>
  );
}

const s = StyleSheet.create({
  section: { marginTop: -sp[24], marginBottom: -sp[48], paddingTop: sp[40], paddingBottom: sp[56] }, title: { paddingHorizontal: size.gutter, paddingBottom: sp[8] },
  row: { paddingHorizontal: size.gutter, gap: sp[12], alignItems: 'flex-end' }, card: { paddingTop: sp[16], paddingBottom: sp[16] },
  map: { height: sp[72] + sp[16] }, stop: { position: 'absolute' }, words: { paddingHorizontal: sp[18] },
});
