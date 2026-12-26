// Before a workout: its name, everything in it as overlapping bands of colour, and a Start that only the person can press.
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { dateOf } from '../core/history';
import { EXERCISES } from '../core/library';
import { doneOn, itemSummary, readyWorkout, workoutMinutes, workoutSets, type PlanItem, type PlannedWorkout } from '../core/model';
import { useThemeText, type FormApp } from '../core/useFormApp';
import { Mover, Page, Pill, Squash, Swing, Txt, useShell, useShellLook } from './kit';
import { c, hueOf, radius, sp } from './tokens';

export function WorkoutReady({ app }: { app: FormApp }) {
  const { state, act } = app;
  const { bottom } = useShell();
  const { height } = useWindowDimensions();
  const { large } = useThemeText();
  const workout = readyWorkout(state);
  const { items } = workout;
  const sets = workoutSets(items);
  const trained = doneOn(state, 0).some((entry) => entry.kind === 'workout');
  useShellLook({ blob: hueOf(items[0].exerciseId) });
  const line = workout.day === 0 ? workout.note
    : `Planned for ${dateOf(workout.day).weekday}. ${trained ? 'You’ve already trained today, so there’s no rush.' : 'Today is fine too.'}`;
  const notNow = <Pill small wide={large} tone="soft" label="Not now" style={large ? s.after : s.level} onPress={() => act({ type: 'tab', to: 'today' })} />;
  return (
    <Page name="workout" style={{ paddingBottom: bottom + (large ? sp[120] : sp[96]) }} footer={(
      <View style={[s.footer, large && s.footerLarge, { paddingBottom: bottom + sp[6] }]}>
        <View style={large ? null : s.start}><Pill wide icon="play" label="Start workout" disabled={!sets} onPress={() => act({ type: 'start', now: Date.now() })} testID="t07-start" /></View>
        {large ? null : notNow}
      </View>
    )}>
      <Choices plan={state.plan} chosen={workout.id} onChoose={(id) => act({ type: 'ready', id })} />
      <Swing key={workout.id} from="left" style={s.words}>
        <Txt role="title" header>{workout.title}</Txt>
        <Txt role="strong">{`${items.length} ${items.length === 1 ? 'movement' : 'movements'}, ${sets} ${sets === 1 ? 'set' : 'sets'}, about ${workoutMinutes(items)} minutes`}</Txt>
        <Txt role="body" color={c.soft}>{line}</Txt>
      </Swing>
      <View key={`${workout.id}-bands`}>
        {items.map((item, n) => <Band key={item.key} item={item} order={n} last={n === items.length - 1} roomy={height > 740 && items.length < 6} />)}
      </View>
      {large ? notNow : null}
    </Page>
  );
}

/** The planned workouts, sideways. Each carries the colours of its movements, so they are told apart at a glance. */
function Choices({ plan, chosen, onChoose }: { plan: readonly PlannedWorkout[]; chosen: string; onChoose: (id: string) => void }) {
  if (plan.length < 2) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.choices} contentContainerStyle={s.choicesIn} accessibilityRole="tablist" accessibilityLabel="Choose a workout">
      {[...plan].sort((a, b) => a.day - b.day).map((workout) => {
        const on = workout.id === chosen;
        const d = dateOf(workout.day);
        const name = workout.day === 0 ? 'Today' : workout.day >= 7 ? `${d.weekdayShort} ${d.date}` : d.weekday;
        return (
          <Squash key={workout.id} role="tab" state={{ selected: on }} give={0.1} onPress={() => onChoose(workout.id)} label={`${name}, ${workout.title}`} style={[s.choice, on && s.choiceOn]}>
            <Txt role="strong" color={on ? c.white : c.ink}>{name}</Txt>
            <View style={s.beads}>{workout.items.map((item) => <View key={item.key} style={[s.bead, { backgroundColor: hueOf(item.exerciseId).base }]} />)}</View>
          </Squash>
        );
      })}
    </ScrollView>
  );
}

function Band({ item, order, last, roomy }: { item: PlanItem; order: number; last: boolean; roomy: boolean }) {
  const tone = hueOf(item.exerciseId);
  const { large } = useThemeText();
  const { name } = EXERCISES[item.exerciseId];
  return (
    <Swing from="below" order={order} distance={sp[60]} style={order ? s.over : undefined}>
      <View accessible accessibilityLabel={`${name}, ${itemSummary(item)}`} style={[s.band, last && s.bandLast, roomy && s.bandRoomy, roomy && last && s.bandLastRoomy, { backgroundColor: tone.base }]}>
        <Mover id={item.exerciseId} hue={tone} size={roomy ? sp[60] : sp[52]} echoes={false} floor={false} fit />
        <View style={s.bandWords}>
          <Txt role="lead" color={tone.on}>{name}</Txt>
          <Txt role="body" color={tone.on}>{itemSummary(item)}</Txt>
        </View>
        {large ? null : <View style={s.dots}>{item.sets.map((_, n) => <View key={n} style={[s.dot, { backgroundColor: tone.on }]} />)}</View>}
      </View>
    </Swing>
  );
}

/** How far a band tucks under the round shoulders of the next. */
const TUCK = sp[36];
const s = StyleSheet.create({
  choices: { flexGrow: 0 },
  choicesIn: { paddingHorizontal: sp[20], paddingVertical: sp[4], gap: sp[8] },
  choice: { minHeight: sp[48], flexDirection: 'row', alignItems: 'center', gap: sp[8], paddingHorizontal: sp[16], borderRadius: radius.pill, backgroundColor: c.mist },
  choiceOn: { backgroundColor: c.ink },
  beads: { flexDirection: 'row' },
  bead: { width: sp[12], height: sp[12], borderRadius: sp[6], marginRight: -sp[3] },
  words: { paddingHorizontal: sp[24], paddingTop: sp[10], paddingBottom: sp[14] },
  over: { marginTop: -TUCK },
  band: { flexDirection: 'row', alignItems: 'center', gap: sp[14], paddingHorizontal: sp[24], paddingTop: sp[8], paddingBottom: TUCK + sp[8], borderTopLeftRadius: radius.blob, borderTopRightRadius: radius.blob },
  bandLast: { borderBottomLeftRadius: radius.blob, borderBottomRightRadius: radius.blob, paddingBottom: sp[14] },
  bandRoomy: { paddingTop: sp[12], paddingBottom: TUCK + sp[12] },
  bandLastRoomy: { paddingBottom: sp[20] },
  bandWords: { flex: 1 },
  dots: { flexDirection: 'row', gap: sp[5] },
  dot: { width: sp[10], height: sp[10], borderRadius: sp[5] },
  footer: {
    position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', gap: sp[6], paddingHorizontal: sp[12], paddingTop: sp[12],
    backgroundColor: c.paper, borderTopLeftRadius: radius.blob, borderTopRightRadius: radius.blob,
  },
  footerLarge: { flexDirection: 'column', alignItems: 'stretch' },
  start: { flex: 1 },
  level: { alignSelf: 'center' },
  after: { margin: sp[20] },
});
