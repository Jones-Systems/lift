// Before a workout: the first movement drawn large, the day's list beside it, and what to fetch. Nothing starts until Start.
import { useRef, type RefObject } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { dateOf, longDate } from '../core/history';
import { EXERCISES } from '../core/library';
import { useThemeText } from '../core/useFormApp';
import { doneOn, itemSummary, readyWorkout, workoutMinutes, workoutSets, type PlanItem, type PlannedWorkout } from '../core/model';
import { areaColor, areaPaint, Blot, blot, BrushButton, c, jitter, Page, PageTurn, paint, PencilCircle, Reveal, size, Sketch, sketchHeight, sp, Tap, Txt, useBox, useGrow, useShell, type ScreenProps } from './kit';
import { countWord } from './words';
import { Needs } from './WorkoutKit';
import { LOW, placeOf, useWide, type Lift } from './WorkoutParts';

export default function WorkoutReady({ app, lift }: ScreenProps & { lift: Lift }) {
  const { state, act } = app;
  const workout = readyWorkout(state);
  const days = [...state.plan].sort((a, b) => a.day - b.day);
  const { height } = useWindowDimensions();
  const { large } = useThemeText();
  const { top, bottom } = useShell();
  const [head, onHead] = useBox();
  const compact = height - top - bottom < SHORT;
  const person = useRef<View | null>(null);
  const was = useRef({ id: workout.id, day: workout.day, way: 1 as 1 | -1 });
  if (was.current.id !== workout.id) was.current = { id: workout.id, day: workout.day, way: workout.day >= was.current.day ? 1 : -1 };
  const again = workout.day === 0 && doneOn(state, 0).some((entry) => entry.kind === 'workout' && entry.title === workout.title);
  // At larger text only Start stays pinned, so the words above it keep their room.
  const notNow = <BrushButton variant="quiet" label="Not now" onPress={() => act({ type: 'tab', to: 'today' })} />;
  const start = () => { lift.current = placeOf(person.current); act({ type: 'start', now: Date.now() }); };
  return (
    <Page name="workout" style={styles.page} footer={(
      <View style={styles.footer}>
        <BrushButton label="Start workout" icon={large ? undefined : 'play'} accessibilityHint={`Starts ${workout.title.toLowerCase()}`} onPress={start} style={styles.start} />
        {large ? null : notNow}
      </View>
    )}>
      <View accessibilityRole="radiogroup" accessibilityLabel="Pick a planned workout" style={styles.days}>
        {days.map((other, i) => {
          const here = other.id === workout.id;
          const date = dateOf(other.day);
          return (
            <Tap key={other.id} accessibilityRole="radio" accessibilityLabel={`${other.day === 0 ? 'Today' : longDate(other.day)}, ${other.title}`} accessibilityState={{ selected: here, checked: here }} onPress={() => act({ type: 'ready', id: other.id })} style={styles.day}>
              <PencilCircle on={here} seed={i + 3} spread={1} width={2.2} color={paint.coral.deep}>
                <Txt role="label" color={here ? c.ink : c.pencil} style={styles.dayWords}>{other.day === 0 ? 'Today' : `${date.weekdayShort} ${date.date}`}</Txt>
              </PencilCircle>
            </Tap>
          );
        })}
      </View>
      <PageTurn id={workout.id} direction={was.current.way}>
        <View>
          <View onLayout={onHead}>
            <Txt role="title" heading>{workout.title}</Txt>
            <Txt color={c.inkSoft}>{countWord(workout.items.length, true)} {workout.items.length === 1 ? 'movement' : 'movements'}, {workoutSets(workout.items)} sets, about {workoutMinutes(workout.items)} minutes.</Txt>
            {again ? <Txt role="handSmall" color={c.pencil}>You did this one today. Once is plenty.</Txt> : null}
          </View>
          <Spread workout={workout} person={person} compact={compact} room={height - top - bottom - (head.h || size.nav) - AROUND} />
        </View>
      </PageTurn>
      <BrushButton variant="quiet" icon="pencil" iconSize={20} label="Change this page" accessibilityHint="Opens this day in your plan" onPress={() => { act({ type: 'select-day', day: workout.day }); act({ type: 'tab', to: 'plan' }); }} style={styles.change} />
      {large ? notNow : null}
    </Page>
  );
}

/** Page left between the shell's edges below which everything here is a size smaller. */
const SHORT = 600;
/** The days above the page's title and the buttons under it, with the space between them. */
const AROUND = sp[48] + sp[72] + sp[24];

/** The first movement drawn large with the day's list written beside it, and the things to fetch along the bottom. */
function Spread({ workout, person, compact, room }: { workout: PlannedWorkout; person: RefObject<View | null>; compact: boolean; /** Height left above the buttons. */ room: number }) {
  const { items } = workout;
  const wide = useWide();
  const { large } = useThemeText();
  const [needs, onNeeds] = useBox();
  const first = items.find((item) => item.sets.length > 0) ?? items[0];
  const { exerciseId } = first;
  const low = sketchHeight(exerciseId, wide) < wide * LOW;
  const tall = Math.max(compact ? sp[180] : sp[220], Math.min(sp[360], room - (needs.h || sp[96]) - sp[16]));
  const across = Math.round(large || low ? wide * 0.6 : Math.min(wide * 0.5, tall * 0.56));
  const most = low || large ? sp[200] : tall;
  const beside = !low && !large;
  const drawing = (
    <View style={[beside ? styles.beside : styles.under, { width: across }]}>
      <Blot w={across * 1.12} h={Math.min(sketchHeight(exerciseId, across, false, most) * 0.94, across * 1.7)} tone={areaPaint(exerciseId)} seed={7} rough={0.13} style={styles.wash} />
      <View ref={person} collapsable={false}><Sketch exerciseId={exerciseId} size={across} maxHeight={most} playing /></View>
    </View>
  );
  return (
    <View style={styles.spread}>
      <View style={beside ? { minHeight: tall } : null}>
        {beside ? drawing : null}
        <View accessibilityRole="list" style={[styles.list, beside ? { minHeight: tall, paddingRight: across * 0.72 } : null]}>
          {items.map((item, i) => <Entry key={item.key} item={item} index={i} compact={compact} first={item === first} />)}
        </View>
        {beside ? null : drawing}
      </View>
      <View onLayout={onNeeds}><Needs items={items} compact={compact} /></View>
    </View>
  );
}

/** One movement in the day's list: its name by hand, a ring to fill for every set, and what to lift. */
function Entry({ item, index, compact, first }: { item: PlanItem; index: number; compact: boolean; /** The one drawn large beside the list. */ first: boolean }) {
  const { large } = useThemeText();
  const grow = useGrow(1.5);
  const { exerciseId, sets } = item;
  const color = areaColor(exerciseId);
  const step = 15 * grow;
  const load = itemSummary(item).split(', ')[1];
  return (
    <View accessible accessibilityLabel={`${EXERCISES[exerciseId].name}, ${itemSummary(item)}`} style={{ marginLeft: large ? 0 : Math.max(0, jitter(8, index)) * sp[14] }}>
      {first ? <Txt role="smallStrong" color={color.deep}>First</Txt> : null}
      <Txt role={compact ? 'handSmall' : 'hand'}>{EXERCISES[exerciseId].name}</Txt>
      <View style={styles.sets}>
        {sets.length ? (
          <Svg width={step * sets.length} height={13 * grow} viewBox={`0 0 ${15 * sets.length} 13`}>
            {sets.map((_, n) => <Path key={n} d={blot(11, 11, index * 5 + n, 0.1, 9)} transform={`translate(${1 + n * 15} 1)`} fill={color.wash} stroke={color.deep} strokeWidth={1.4} />)}
          </Svg>
        ) : null}
        <Txt role="small" color={c.inkSoft}>{load ?? 'No sets yet'}</Txt>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { gap: sp[6] },
  footer: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: sp[8], paddingHorizontal: size.page, paddingTop: sp[6], paddingBottom: sp[10], backgroundColor: c.paper },
  start: { flexGrow: 1 },
  days: { flexDirection: 'row', flexWrap: 'wrap', marginLeft: -sp[10], columnGap: sp[4] },
  day: { alignItems: 'center', justifyContent: 'center' },
  dayWords: { paddingHorizontal: sp[12], paddingVertical: sp[6] },
  spread: { gap: sp[12], marginTop: sp[4] },
  beside: { position: 'absolute', right: -sp[8], bottom: 0, alignItems: 'center', justifyContent: 'flex-end' },
  under: { alignSelf: 'flex-end', alignItems: 'center', justifyContent: 'flex-end' },
  wash: { position: 'absolute' },
  list: { justifyContent: 'space-evenly', gap: sp[4] },
  sets: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: sp[6] },
  change: { alignSelf: 'flex-start', marginLeft: -sp[8], marginTop: sp[24] },
});
