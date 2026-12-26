// Workouts still to come, as leaning cards you leaf through sideways.
import { ScrollView, StyleSheet, View } from 'react-native';
import { useDemo, useRoom } from '../t3t4-core/app';
import { DAYS, dateOf, monthOf, plural, workoutOn } from '../t3t4-core/model';
import { Bouquet } from './flowers';
import { Lay, Paper, Press, Txt } from './kit';
import { c, size, sp } from './tokens';

const LOOKS = [{ paper: c.mint, vase: c.terracotta }, { paper: c.bluePale, vase: c.butter }, { paper: c.butterPale, vase: c.plum }] as const;
export function NextUp({ after, title, onOpen }: { /** Shows planned days later than this one. */ after: number; title: string; onOpen: (dayId: string) => void }) {
  const { state } = useDemo();
  const { fontScale } = useRoom();
  const days = DAYS.filter((day) => day.ms > after && day.kind === 'planned');
  if (!days.length) return null;
  const width = CARD.w * Math.min(1.35, fontScale);
  return (
    <View style={s.block}>
      <Txt role="title" accessibilityRole="header">{title}</Txt>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.scroll} contentContainerStyle={s.row}>
        {days.map((day, i) => {
          const workout = workoutOn(state, day.id);
          if (!workout) return null;
          const look = LOOKS[i % LOOKS.length];
          return (
            <Lay key={day.id} order={i} turn={i % 2 ? 4 : 6} style={i % 2 ? s.low : undefined}>
              <Press onPress={() => onOpen(day.id)} label={`${day.weekday}, ${monthOf(day.ms)} ${dateOf(day.ms)}. ${workout.title}, ${workout.minutes} minutes. Open in Plan`} style={{ width }}>
                <Paper color={look.paper} seed={i + 21} r={30} wander={4} style={s.sheet} />
                <View style={s.bunch}><Bouquet items={workout.items} session={null} width={CARD.art} height={CARD.art * 1.05} full vase={look.vase} /></View>
                <View style={s.words}>
                  <Txt role="aside">{day.weekday}, {monthOf(day.ms).slice(0, 3)} {day.date}</Txt>
                  <Txt role="heading">{workout.title}</Txt>
                  <Txt role="note">{workout.minutes} minutes, {plural(workout.items.length, 'exercise')}</Txt>
                </View>
              </Press>
            </Lay>
          );
        })}
      </ScrollView>
    </View>
  );
}
const CARD = { w: 196, art: 148 } as const;

const s = StyleSheet.create({
  block: { marginTop: sp[32], gap: sp[4] },
  scroll: { marginHorizontal: -size.gutter },
  row: { paddingHorizontal: size.gutter, paddingBottom: sp[24], gap: sp[14] },
  low: { marginTop: sp[16] },
  sheet: { position: 'absolute', left: 0, right: 0, top: sp[56], bottom: 0 },
  bunch: { alignItems: 'center' },
  words: { paddingHorizontal: sp[16], paddingTop: sp[6], paddingBottom: sp[18], gap: sp[2] },
});
