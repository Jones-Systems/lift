// A workout opened in place on the Plan page: its exercises as round figure tabs, then one exercise at a time with
// the moving figure, its cue and every set, and a swap that names what you would get.
import { ScrollView, StyleSheet, View } from 'react-native';
import { Icon } from '../../../shared/icons';
import { PaperFigure } from '../../../shared/illustration';
import { PressFeedback } from '../../../shared/motionPrimitives';
import { IconButton, QuietButton, T, useFlowEnv } from '../../kit';
import { MOVES, type AppState, type PlanDay } from '../model';
import { lettering } from '../tokens';
import { Turn } from '../turn';
import { plan } from './plan.tokens';
import { exercisesFor, firstMove, openDay, showExercise, standIn, swapExercise, usePlanView, type PlanExercise } from './planData';
import { Posed } from './planFaces';
import { today } from './today.tokens';
import { decor, Seal } from './todayParts';

const o = plan.open;
const setWords = (item: { reps: number; kg: number | null }) => `${item.reps} reps${item.kg === null ? '' : `, ${item.kg} kg`}`;

export function OpenDay({ app, day, done, minutes, width, onLayout, update }: {
  app: AppState; day: PlanDay; done: boolean; minutes: number; width: number; onLayout: (height: number) => void; update: (edit: (app: AppState) => AppState) => void;
}) {
  const { compact } = useFlowEnv();
  const view = usePlanView();
  const list = exercisesFor(app, day, view);
  const at = Math.min(view.at, Math.max(0, list.length - 1));
  const exercise = list[at];
  const tab = compact ? o.tabCompact : o.tab;
  return (
    <View testID={`plan-open-${day.id}`} onLayout={(event) => onLayout(event.nativeEvent.layout.height)} style={[s.card, compact && s.cardCompact, { width }]}>
      <View style={s.head}>
        <View style={s.headText}>
          <T role="meta" tone="secondary">{`${day.today ? 'Today' : day.long}, ${done ? 'done' : `${minutes} min`}`}</T>
          <T role="bodyStrong" accessibilityRole="header">{day.item?.title ?? ''}</T>
        </View>
        <IconButton icon="chevron-up" label={`Close ${day.long}`} onPress={() => openDay(null)} style={s.close} />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="tablist" style={s.tabsScroll} contentContainerStyle={s.tabs}>
        {list.map((item, index) => {
          const on = index === at;
          const move = MOVES[item.move];
          return (
            <PressFeedback key={item.id} haptic="selection" accessibilityRole="tab" accessibilityLabel={`${move.name}, ${index + 1} of ${list.length}`} accessibilityState={{ selected: on }}
              testID={`plan-exercise-${index}`} onPress={() => showExercise(index)} style={[s.tab, { width: tab, height: tab }]}>
              {on ? <Seal size={tab} color={o.tabOn} bumps={12} /> : <View style={s.tabDisc} />}
              <Turn face={item.move}><Posed movement={move.movement} size={o.tabFigure} /></Turn>
            </PressFeedback>
          );
        })}
      </ScrollView>
      {exercise ? (
        <Turn face={`${exercise.id}|${exercise.move}`}><Exercise exercise={exercise} day={day} done={done} update={update} /></Turn>
      ) : null}
    </View>
  );
}

function Exercise({ exercise, day, done, update }: { exercise: PlanExercise; day: PlanDay; done: boolean; update: (edit: (app: AppState) => AppState) => void }) {
  const { compact, large } = useFlowEnv();
  const move = MOVES[exercise.move];
  const figure = compact ? o.figureCompact : o.figure;
  const bodyweight = exercise.sets.every((item) => item.kg === null);
  const to = standIn(exercise, firstMove(exercise.id));
  const back = firstMove(exercise.id) === to && exercise.move !== to;
  return (
    <View style={s.exercise}>
      <View style={[s.how, large && s.howLarge]}>
        <View style={{ width: figure, height: figure, alignItems: 'center', justifyContent: 'center' }} {...decor}>
          <View style={[s.disc, compact && s.discCompact]} />
          <PaperFigure movement={move.movement} state="demo" size={figure} />
        </View>
        <View style={s.words}>
          <T role="bodyStrong" accessibilityRole="header">{move.name}</T>
          <T role="meta" tone="secondary">{move.cue}</T>
          {bodyweight ? <T role="meta" style={lettering.strong}>Bodyweight</T> : null}
        </View>
      </View>
      <View style={s.sets}>
        {exercise.sets.map((item, index) => {
          const ticked = item.done || done;
          return (
            <View key={index} accessible accessibilityLabel={`Set ${index + 1}: ${setWords(item)}${item.kg === null ? ', bodyweight' : ''}${ticked ? ', done' : ''}`}
              style={[s.set, ticked && s.setDone]}>
              <T role="bodyStrong" style={s.centred}>{`${item.reps} reps`}</T>
              {item.kg === null ? null : <T role="meta" style={s.centred}>{`${item.kg} kg`}</T>}
              {ticked ? <Icon name="check" size="status" color={today.week.done} /> : null}
            </View>
          );
        })}
      </View>
      {done ? null : (
        <QuietButton size="compact" icon="repeat" label={back ? `Back to ${MOVES[to].name.toLowerCase()}` : `Swap for ${MOVES[to].name.toLowerCase()}`} testID="plan-swap"
          onPress={() => swapExercise(day, exercise, to, update)} />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  card: { borderRadius: plan.ticket.radius, borderCurve: 'continuous', padding: o.padding, gap: o.gap, backgroundColor: o.fill, boxShadow: o.shadow },
  cardCompact: { padding: o.paddingCompact },
  head: { flexDirection: 'row', alignItems: 'center', gap: o.headGap },
  headText: { flex: 1, minWidth: 0 },
  close: { width: o.close, height: o.close, borderRadius: o.close, alignItems: 'center', justifyContent: 'center', backgroundColor: o.closeFill },
  tabsScroll: { flexGrow: 0 },
  tabs: { gap: o.tabGap },
  tab: { alignItems: 'center', justifyContent: 'center' },
  tabDisc: { position: 'absolute', width: o.tabDisc, height: o.tabDisc, borderRadius: o.tabDisc, backgroundColor: o.tabFill },
  exercise: { gap: o.gap },
  how: { flexDirection: 'row', alignItems: 'center', gap: o.gap },
  howLarge: { flexDirection: 'column', alignItems: 'flex-start' },
  disc: { position: 'absolute', width: o.disc, height: o.disc, borderRadius: o.disc, backgroundColor: o.discFill },
  discCompact: { width: o.discCompact, height: o.discCompact },
  words: { flex: 1, minWidth: 0, gap: plan.headGap },
  sets: { flexDirection: 'row', flexWrap: 'wrap', gap: o.setGap },
  set: {
    flexGrow: 1, flexBasis: o.set, minHeight: o.setMinHeight, borderRadius: o.setRadius, borderCurve: 'continuous', paddingVertical: o.setPadY, alignItems: 'center',
    justifyContent: 'center', backgroundColor: o.setFill,
  },
  setDone: { backgroundColor: o.setDone },
  centred: { textAlign: 'center' },
});
