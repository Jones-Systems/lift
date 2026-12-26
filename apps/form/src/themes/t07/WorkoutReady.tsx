// Before a workout: a poster. Its first movement's colour, how long it takes, and the figure going once through what is in
// it while the ribbon below comes alive. Every movement is listed under that. Only the person can press Start.
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { dateOf } from '../core/history';
import { keyPoints } from '../core/figure';
import { EXERCISES } from '../core/library';
import { doneOn, itemSummary, readyWorkout, workoutMinutes, workoutSets, type PlanItem, type PlannedWorkout } from '../core/model';
import { useThemeText, type FormApp } from '../core/useFormApp';
import { Page, Pill, Squash, Swing, Txt, useCalm, useShell, useShellLook } from './kit';
import { c, hueOf, radius, share, sp, type Hue } from './tokens';
import { useCurtain } from './WorkoutCurtain';
import { boundsOf, Posed } from './WorkoutFigure';
import { Ribbon } from './WorkoutRibbon';

/** How long the figure spends on each movement as it goes through them, and on getting there. */
const STOP_MS = 620;
const TURN_MS = 360;

export function WorkoutReady({ app, onEdge }: { app: FormApp; onEdge: (y: number) => void }) {
  const { state, act } = app;
  const { top, bottom } = useShell();
  const { width, height } = useWindowDimensions();
  const { large } = useThemeText();
  const workout = readyWorkout(state);
  const { items } = workout;
  const sets = workoutSets(items);
  const tone = hueOf(items[0].exerciseId);
  const across = Math.min(width, 402);
  const roomy = height > 740;
  const trained = doneOn(state, 0).some((entry) => entry.kind === 'workout');
  useShellLook({ status: tone.on, blob: tone });
  const line = workout.day === 0 ? null : `Planned for ${dateOf(workout.day).weekday}. ${trained ? 'You’ve already trained today, so there’s no rush.' : 'Today is fine too.'}`;
  const [tall, setTall] = useState<number>(sp[340]);
  const [picks, setPicks] = useState<number>(top + sp[64]);
  const curtain = useCurtain({ key: tone.base }, picks, (was) => ({ bands: [{ color: was.key, to: tall }] }));
  const notNow = <Pill small wide={large} tone="soft" label="Not now" style={large ? s.after : s.level} onPress={() => act({ type: 'tab', to: 'today' })} />;
  // What the list needs under the poster; the poster takes the rest of the screen.
  const listed = items.length * (roomy ? sp[52] : sp[44]) + sp[52];
  const poster = Math.max(roomy ? sp[320] : sp[200], height - bottom - sp[80] - listed);
  const reached = useWalk(workout);
  return (
    <Page name="workout" field={tall} ground={tone.base} style={{ paddingBottom: bottom + (large ? sp[104] : sp[88]) }} footer={(
      <View style={[s.footer, large && s.footerLarge, { paddingBottom: bottom + sp[6] }]}>
        <View style={large ? null : s.start}><Pill wide icon={width < 350 ? undefined : 'play'} label="Start workout" disabled={!sets} onPress={() => act({ type: 'start', now: Date.now() })} testID="t07-start" /></View>
        {large ? null : notNow}
      </View>
    )}>
      <View style={[s.poster, { backgroundColor: tone.base, minHeight: poster }]} onLayout={(e) => { const h = e.nativeEvent.layout.height; setTall(h); onEdge(h); }}>
        <View style={[s.picks, { paddingTop: top + sp[4] }]} onLayout={(e) => setPicks(e.nativeEvent.layout.height)}>
          <Choices plan={state.plan} chosen={workout.id} tone={tone} onChoose={(id) => act({ type: 'ready', id })} />
        </View>
        {large ? null : <Walker items={items} at={reached} tone={tone} size={Math.min((across - sp[210]) / 0.8, (poster - top - sp[64]) / (1 - Math.min(...items.map((item) => boundsOf(item.exerciseId).top)) / 240))} />}
        <Swing key={workout.id} from="left" style={[s.words, large && s.wordsWide]}>
          <Txt role={roomy || large ? 'title' : 'heading'} color={tone.on} header>{workout.title}</Txt>
          {line ? <Txt role="body" color={tone.on} style={s.line}>{line}</Txt> : null}
        </Swing>
        <View style={s.time} accessible accessibilityLabel={`About ${workoutMinutes(items)} minutes, ${items.length} ${items.length === 1 ? 'movement' : 'movements'}, ${sets} ${sets === 1 ? 'set' : 'sets'}`}>
          <View style={s.minutes}><Txt role={roomy ? 'giant' : 'number'} color={tone.on}>{workoutMinutes(items)}</Txt><Txt role="heading" color={tone.on}>{' minutes'}</Txt></View>
          <Txt role="strong" color={tone.on}>{`${items.length} ${items.length === 1 ? 'movement' : 'movements'}, ${sets} ${sets === 1 ? 'set' : 'sets'}`}</Txt>
        </View>
        {curtain}
      </View>
      <View key={workout.id} style={s.list}>
        <View style={s.ribbon}><Ribbon moves={items.map((item) => ({ key: item.key, id: item.exerciseId, sets: Math.max(1, item.sets.length) }))} width={across - sp[48]} height={sp[28]} reached={reached + 1} /></View>
        {items.map((item) => (
          <View key={item.key} style={[s.row, roomy && s.rowRoomy]} accessible accessibilityLabel={`${EXERCISES[item.exerciseId].name}, ${itemSummary(item)}`}>
            <View style={[s.tick, { backgroundColor: hueOf(item.exerciseId).base }]} />
            <View style={s.fill}>
              <Txt role="strong">{EXERCISES[item.exerciseId].name}</Txt>
              <Txt role={roomy ? 'body' : 'small'} color={c.soft}>{itemSummary(item)}</Txt>
            </View>
          </View>
        ))}
      </View>
      {large ? notNow : null}
    </Page>
  );
}

/** Counts through the movements once, each time a workout is put on the poster. Ends past the last one. */
function useWalk(workout: PlannedWorkout): number {
  const calm = useCalm();
  const { id, items: { length } } = workout;
  const [walk, setWalk] = useState({ id, at: calm ? length : 0 });
  if (walk.id !== id) setWalk({ id, at: calm ? length : 0 });
  useEffect(() => {
    if (walk.at >= length) return undefined;
    const timer = setTimeout(() => setWalk((was) => (was.id === id ? { id, at: was.at + 1 } : was)), STOP_MS);
    return () => clearTimeout(timer);
  }, [walk, id, length]);
  return walk.at;
}

/** Rests in the first movement, ready for it, once it has been through them all. */
function Walker({ items, at, tone, size }: { items: readonly PlanItem[]; at: number; tone: Hue; size: number }) {
  const { exerciseId } = items[at] ?? items[0];
  const pose = useMemo(() => keyPoints(exerciseId), [exerciseId]);
  const light = tone.on === c.white;
  return (
    <View style={[s.walker, { width: size, height: size, right: -size * 0.14 }]}>
      <Svg width={size} height={size} viewBox="0 0 240 240" style={s.behind} aria-hidden>
        <Path d="M12 233A108 108 0 0 1 228 233Z" fill={c.white} fillOpacity={0.14} /><Path d="M48 233A72 72 0 0 1 192 233Z" fill={c.white} fillOpacity={0.16} />
      </Svg>
      <Posed pose={pose} load={EXERCISES[exerciseId].held} size={size} ms={TURN_MS} look={{ body: tone.on, shirt: light ? tone.tint : c.white, behind: tone.base, plate: light ? c.ink : c.white, echo: c.white }} />
    </View>
  );
}

/** The planned workouts by day, to put another one on the poster. */
function Choices({ plan, chosen, tone, onChoose }: { plan: readonly PlannedWorkout[]; chosen: string; tone: Hue; onChoose: (id: string) => void }) {
  if (plan.length < 2) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.choices} accessibilityRole="tablist" accessibilityLabel="Choose a workout">
      {[...plan].sort((a, b) => a.day - b.day).map((workout) => {
        const on = workout.id === chosen;
        const d = dateOf(workout.day);
        const name = workout.day === 0 ? 'Today' : workout.day >= 7 ? `${d.weekdayShort} ${d.date}` : d.weekday;
        return (
          <Squash key={workout.id} role="tab" state={{ selected: on }} give={0.1} onPress={() => onChoose(workout.id)} label={`${name}, ${workout.title}`} style={[s.choice, { backgroundColor: on ? tone.on : tone.tint }]}>
            <Txt role="strong" color={on && tone.on === c.ink ? c.white : c.ink}>{name}</Txt>
          </Squash>
        );
      })}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  poster: { overflow: 'hidden', paddingBottom: sp[14] },
  picks: { zIndex: 2 },
  choices: { paddingHorizontal: sp[20], paddingBottom: sp[8], gap: sp[8] },
  choice: { minHeight: sp[48], justifyContent: 'center', paddingHorizontal: sp[18], borderRadius: radius.pill },
  /** The figure has the rest of the width, whichever way it lies or stands. */
  words: { flexGrow: 1, maxWidth: sp[220], marginLeft: sp[24] },
  wordsWide: { maxWidth: share.full, marginRight: sp[24] },
  line: { marginTop: sp[4] },
  time: { paddingHorizontal: sp[24] },
  minutes: { flexDirection: 'row', alignItems: 'baseline' },
  walker: { position: 'absolute', bottom: 0 },
  behind: { position: 'absolute' },
  list: { paddingHorizontal: sp[24] },
  ribbon: { paddingTop: sp[12], paddingBottom: sp[6] },
  row: { flexDirection: 'row', alignItems: 'center', gap: sp[12], minHeight: sp[44] },
  rowRoomy: { minHeight: sp[52] },
  tick: { width: sp[5], alignSelf: 'stretch', marginVertical: sp[6], borderRadius: sp[3] },
  footer: {
    position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', gap: sp[6], paddingHorizontal: sp[12], paddingTop: sp[8], backgroundColor: c.paper,
  },
  footerLarge: { flexDirection: 'column', alignItems: 'stretch' },
  start: { flex: 1 },
  level: { alignSelf: 'center' },
  after: { margin: sp[20] },
});
