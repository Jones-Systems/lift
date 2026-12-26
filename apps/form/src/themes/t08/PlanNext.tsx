// The pages still to come, lying loosely over one another and running off the side of the table.
import { ScrollView, StyleSheet, View } from 'react-native';
import { dateOf } from '../core/history';
import { EXERCISES } from '../core/library';
import { workoutMinutes, type PlannedWorkout } from '../core/model';
import { useThemeText } from '../core/useFormApp';
import { areaPaint, Blot, c, PaperCard, Reveal, size, Sketch, sp, Tap, Txt } from './kit';
import { countWord } from './words';

const SHOWN = 4;

export function PlanNext({ workouts, onDay }: { workouts: readonly PlannedWorkout[]; onDay: (day: number) => void }) {
  if (!workouts.length) return null;
  return (
    <View style={styles.next}>
      <Txt role="heading" heading>Pages to come</Txt>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip} contentContainerStyle={styles.pages}>
        {workouts.map((workout, i) => <Reveal key={workout.id} index={i} tilt={3} rise={sp[24]}><NextPage workout={workout} index={i} onDay={onDay} /></Reveal>)}
      </ScrollView>
    </View>
  );
}

function NextPage({ workout, index, onDay }: { workout: PlannedWorkout; index: number; onDay: (day: number) => void }) {
  const { large } = useThemeText();
  const date = dateOf(workout.day);
  const count = workout.items.length;
  const length = `${countWord(count, true)} ${count === 1 ? 'movement' : 'movements'}, about ${workoutMinutes(workout.items)} minutes`;
  return (
    <PaperCard seed={index * 5 + 6} tilt={[-1.1, 1.3, -0.6][index % 3]} style={large ? styles.pageLarge : styles.page}>
      <Tap accessibilityLabel={`${date.weekday}, ${date.month} ${date.date}: ${workout.title}. ${length}`} accessibilityHint="Turns to this page" onPress={() => onDay(workout.day)} style={styles.inside}>
        <Txt role="hand" color={c.pencil}>{date.weekday} {date.date}</Txt>
        <Txt role="heading">{workout.title}</Txt>
        <View style={styles.people}>
          <Blot w={sp[180]} h={sp[60]} tone={areaPaint(workout.items[0].exerciseId)} seed={index + 21} rough={0.2} strength={0.8} style={styles.wash} />
          {workout.items.slice(0, SHOWN).map((item) => <Sketch key={item.key} exerciseId={item.exerciseId} size={sp[52]} square />)}
        </View>
        <Txt role="small" color={c.inkSoft}>{length}{count > SHOWN ? `, ${EXERCISES[workout.items[SHOWN].exerciseId].name.toLowerCase()} too` : ''}</Txt>
      </Tap>
    </PaperCard>
  );
}

const styles = StyleSheet.create({
  next: { marginTop: sp[14] },
  strip: { marginHorizontal: -size.page },
  pages: { paddingHorizontal: size.page, paddingTop: sp[14], paddingBottom: sp[24], gap: sp[8] },
  page: { width: sp[280] },
  pageLarge: { width: sp[300] },
  inside: { padding: sp[16], gap: sp[4] },
  people: { flexDirection: 'row', alignItems: 'flex-end', minHeight: sp[64] },
  wash: { position: 'absolute', bottom: -sp[2], left: sp[4] },
});
