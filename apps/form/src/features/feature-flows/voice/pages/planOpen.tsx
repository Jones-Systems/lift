// A workout opened in place on the Plan page: its exercises as round figure tabs, then one exercise at a time with
// the moving figure, its cue and every set, and a swap that names what you would get. Tapping a set changes its
// reps or weight right there.
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Icon } from '../../../shared/icons';
import { PaperFigure } from '../../../shared/illustration';
import { PressFeedback } from '../../../shared/motionPrimitives';
import { useReduceMotion } from '../../../shared/motionProvider';
import { IconButton, QuietButton, T, useFlowEnv } from '../../kit';
import { MOVES, type AppState, type PlanDay } from '../model';
import { lettering, t } from '../tokens';
import { Turn } from '../turn';
import { plan } from './plan.tokens';
import { changeSet, exercisesFor, firstMove, openDay, showExercise, standIn, swapExercise, usePlanView, type PlanExercise } from './planData';
import { Posed } from './planFaces';
import { today } from './today.tokens';
import { decor, Seal } from './todayParts';

const o = plan.open;
const setWords = (item: { reps: number; kg: number | null }) => `${item.reps} reps${item.kg === null ? '' : `, ${item.kg} kg`}`;

export function OpenDay({ app, day, done, minutes, width, onLayout, update }: {
  app: AppState; day: PlanDay; done: boolean; minutes: number; width: number; onLayout: (height: number) => void; update: (edit: (app: AppState) => AppState) => void;
}) {
  const { compact } = useFlowEnv();
  const reduce = useReduceMotion();
  const view = usePlanView();
  const list = exercisesFor(app, day, view);
  const at = Math.min(view.at, Math.max(0, list.length - 1));
  const exercise = list[at];
  const tab = compact ? o.tabCompact : o.tab;
  const card = useRef<View | null>(null);
  // Brings an opened day that starts low on the page fully into view. Only the web build can ask a view to do this itself.
  useEffect(() => {
    const id = setTimeout(() => (card.current as unknown as { scrollIntoView?: (how: object) => void } | null)?.scrollIntoView?.({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' }), o.settle);
    return () => clearTimeout(id);
  }, [reduce]);
  return (
    <View ref={card} testID={`plan-open-${day.id}`} onLayout={(event) => onLayout(event.nativeEvent.layout.height)} style={[s.card, compact && s.cardCompact, { width }]}>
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
  const [picked, setPicked] = useState<number | null>(null);
  const chosen = picked === null ? undefined : exercise.sets[picked];
  const basis = large ? o.setLarge : compact ? o.setCompact : o.set;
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
          {done ? null : <T role="meta" tone="action">Tap a set to edit it</T>}
        </View>
      </View>
      <View style={s.sets}>
        {exercise.sets.map((item, index) => {
          const ticked = item.done || done;
          return (
            <PressFeedback key={index} testID={`plan-set-${index}`} disabled={ticked} haptic="selection" onPress={() => setPicked(picked === index ? null : index)}
              accessibilityLabel={`Set ${index + 1}: ${setWords(item)}${item.kg === null ? ', bodyweight' : ''}${ticked ? ', done' : ''}`}
              accessibilityHint={ticked ? undefined : 'Changes its reps or weight'} accessibilityState={{ selected: picked === index }} style={[s.setHost, { flexBasis: basis }]}>
              <Turn face={setWords(item)}>
                <View style={[s.set, ticked && s.setDone, picked === index && s.setPicked]}>
                  <T role={compact && !large ? 'meta' : 'bodyStrong'} style={[lettering.strong, s.centred]}>{`${item.reps} reps`}</T>
                  {item.kg === null ? null : <T role="meta" style={s.centred}>{`${item.kg} kg`}</T>}
                  {ticked ? <Icon name="check" size="status" color={today.week.done} /> : null}
                </View>
              </Turn>
            </PressFeedback>
          );
        })}
      </View>
      {done ? null : chosen && picked !== null && !chosen.done ? (
        <View style={s.steppers}>
          <Stepper label={`Set ${picked + 1}`} value={`${chosen.reps} reps`} what="reps" onStep={(by) => changeSet(day, exercise, picked, { reps: by }, update)} />
          {chosen.kg === null ? null : <Stepper label={`Set ${picked + 1}`} value={`${chosen.kg} kg`} what="weight" onStep={(by) => changeSet(day, exercise, picked, { kg: by * 2 }, update)} />}
        </View>
      ) : (
        <QuietButton size="compact" icon="repeat" label={back ? `Back to ${MOVES[to].name.toLowerCase()}` : `Swap for ${MOVES[to].name.toLowerCase()}`} testID="plan-swap"
          onPress={() => swapExercise(day, exercise, to, update)} />
      )}
    </View>
  );
}

/** Less and more for one set, with what it is now in between. */
function Stepper({ label, value, what, onStep }: { label: string; value: string; what: string; onStep: (by: 1 | -1) => void }) {
  return (
    <View style={s.stepper}>
      <IconButton icon="minus" label={`${label}, less ${what}`} testID={`plan-less-${what}`} onPress={() => onStep(-1)} style={s.step} />
      <T role="bodyStrong" accessibilityLiveRegion="polite" style={s.stepValue}>{value}</T>
      <IconButton icon="plus" label={`${label}, more ${what}`} testID={`plan-more-${what}`} onPress={() => onStep(1)} style={s.step} />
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
  setHost: { flexGrow: 1 },
  set: {
    borderWidth: o.setStroke, borderColor: o.setFill, minHeight: o.setMinHeight, borderRadius: o.setRadius, borderCurve: 'continuous', paddingVertical: o.setPadY, alignItems: 'center',
    justifyContent: 'center', backgroundColor: o.setFill,
  },
  setDone: { backgroundColor: o.setDone, borderColor: o.setDone },
  setPicked: { borderColor: t.color.action },
  steppers: { flexDirection: 'row', flexWrap: 'wrap', gap: o.setGap },
  stepper: { flexGrow: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: o.step, backgroundColor: o.closeFill },
  step: { width: o.step, height: o.step, borderRadius: o.step, alignItems: 'center', justifyContent: 'center', backgroundColor: plan.badge.fill, borderWidth: o.setStroke, borderColor: o.closeFill },
  stepValue: { textAlign: 'center', flexShrink: 1 },
  centred: { textAlign: 'center' },
});
