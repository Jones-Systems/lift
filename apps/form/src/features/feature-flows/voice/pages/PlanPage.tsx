// The plan: this week told day by day, with next week under it. A workout that moves glides to its new day and the free
// day takes its place. A workout opens where it stands, to its exercises, the moving figure and every set.
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useFlowEnv } from '../../kit';
import { Target, useStage, type PageProps } from '../contract';
import { targets, TODAYS, type DayId, type IntentId, type PlanDay } from '../model';
import { Arrive, Turn } from '../turn';
import { ChangeLine, MainAction, Say } from '../ui';
import { plan } from './plan.tokens';
import { carryNote, closePlan, dayOpened, entryOf, forgetPassed, listFor, minutesOf, NEXT_WEEK, nextWorkout, openEntry, openLabel, openPlanDay, useOwnPlan, usePlanView, type Entry } from './planData';
import { EntryFace, FreeFace } from './planFaces';
import { NoteLine, OpenEntry } from './planOpen';
import { Stack, type StackItem } from './todayParts';
import { hold } from './workoutRest';

const whenOf = (day: PlanDay) => `${day.long} ${day.date}`;

export function PlanPage({ app, update, askCoach }: PageProps) {
  const { compact } = useFlowEnv();
  useOwnPlan(update);
  const view = usePlanView();
  useEffect(() => { carryNote(false); return closePlan; }, []);
  /* A change made since then, by the coach or in the workout itself, is the last one now. */
  useEffect(() => { forgetPassed(app); }, [app]);
  /* A finished workout's clock stands still here too. */
  const { status } = app.workout;
  useEffect(() => { if (status === 'finished') hold(); }, [status]);
  /* The free day someone asks about stays in view above the coach. */
  const { reveal, covered } = useStage();
  const show = useRef(reveal);
  show.current = reveal;
  const [asked, setAsked] = useState<DayId | null>(null);
  useEffect(() => {
    if (!asked) return undefined;
    if (!covered) { setAsked(null); return undefined; }
    const id = setTimeout(() => show.current(targets.day(asked)), plan.askSettle);
    return () => clearTimeout(id);
  }, [asked, covered]);

  /* A day someone asked to open: a workout opens in place and shows itself, anything else is only brought into view. */
  const { wanted } = view;
  const { week } = app;
  useEffect(() => {
    if (!wanted) return undefined;
    const item = week.find((day) => day.id === wanted)?.item;
    if (item?.kind === 'strength' && view.open !== item.id) openEntry(item.id);
    const id = setTimeout(() => { show.current(targets.day(wanted)); dayOpened(); }, plan.askSettle);
    return () => clearTimeout(id);
    // Runs once for each day asked for.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wanted]);

  const face = (entry: Entry) => {
    const list = listFor(app, entry, view);
    if (view.open === entry.id && entry.kind === 'strength') return <OpenEntry app={app} entry={entry} list={list} update={update} />;
    const { note } = view;
    return (
      <>
        <EntryFace entry={entry} list={list} onOpen={() => openEntry(entry.id)} />
        {note?.entry === entry.id ? <View style={s.byHand}><NoteLine words={note.away} settle={null} app={app} /></View> : null}
      </>
    );
  };
  const today = app.week.findIndex((day) => day.today);
  const busy = nextWorkout(app);
  let free = 0;
  // A workout keeps its identity when it changes days, and so do the free days, so each one glides to where it now is.
  const days = app.week.map((day, index): StackItem => {
    const { item } = day;
    const past = index < today;
    const ask = () => { setAsked(day.id); askCoach(`${day.long} is free. What would you like to do?`, [`walk:${day.id}`, ...(busy ? [`move:${day.today ? app.week.find((one) => one.item?.id === TODAYS)?.id ?? busy.id : busy.id}>${day.id}` as IntentId] : [])]); };
    const entry = entryOf(app, day, view);
    return {
      id: item ? item.id : `free-${free++}`,
      before: plan.gap,
      level: item ? (view.open === item.id ? 2 : 1) : 0,
      faint: !item,
      node: (
        <View>
          <Target id={targets.day(day.id)} style={entry?.today && !entry.done || view.open === entry?.id ? null : s.words}>{entry ? <Turn face={`${entry.id}|${entry.today}`}>{face(entry)}</Turn> : <FreeFace when={whenOf(day)} day={day.id} today={day.today} past={past} onAsk={ask} />}</Target>
          <ChangeLine about={(target) => target === targets.day(day.id)} style={s.change} />
        </View>
      ),
    };
  });
  const workouts = app.week.map((day) => entryOf(app, day, view)).filter((entry) => entry?.kind === 'strength');
  const done = workouts.filter((entry) => entry?.done && !entry.part).length;
  const part = workouts.some((entry) => entry?.part);
  return (
    <Stack items={[
      { id: 'head', node: (
        <View style={s.head}>
          <Say role={compact ? 'exerciseTitle' : 'pageTitle'} accessibilityRole="header">Your week</Say>
          <Turn face={`${done}|${workouts.length}|${part}`}><Say role="body" tone="soft">{`${done} of ${workouts.length} workouts done${part ? ', one part done' : ''}`}</Say></Turn>
        </View>
      ) },
      ...days,
      { id: 'next', before: plan.section, node: <Say role="sectionTitle" accessibilityRole="header">Next week</Say> },
      ...NEXT_WEEK.map((entry, index): StackItem => ({ id: entry.id, before: plan.gap, level: view.open === entry.id ? 2 : 0, node: <Arrive index={index} style={view.open === entry.id ? null : s.words}>{face({ ...entry, minutes: minutesOf(entry.id, entry.minutes, view) })}</Arrive> })),
    ]} />
  );
}

/** Goes to today's workout, which lists itself before it starts. On a rest day it opens the next one right here. */
export function PlanSeat({ app, update, go }: PageProps) {
  const { compact, large } = useFlowEnv();
  useOwnPlan(update);
  const view = usePlanView();
  const { status } = app.workout;
  const day = app.week.find((item) => item.today);
  const here = day ? entryOf(app, day, view) : null;
  if (!here?.own) {
    const next = here?.kind === 'strength' ? day : nextWorkout(app);
    return next && view.open !== next.item?.id
      ? <MainAction testID="plan-seat" label={openLabel(next, compact, large)} full={`Open ${next.long}, ${next.item?.title}`} onPress={() => openPlanDay(next.id)} />
      : <MainAction testID="plan-seat" label="Back to today" onPress={() => go('today')} />;
  }
  const full = status === 'active' ? 'Back to workout' : status === 'finished' ? 'See how it went' : 'See today’s workout';
  const label = status === 'ready' ? compact || large ? 'See today' : 'Today’s workout' : status === 'active' ? (compact || large ? 'Continue' : full) : large ? 'How it went' : full;
  return <MainAction testID="plan-seat" label={label} full={full} hint={status === 'ready' ? 'Lists it first. You start it there.' : undefined} onPress={() => { carryNote(true); go('workout'); }} />;
}

const s = StyleSheet.create({
  head: { gap: plan.headGap },
  /** Words that stand on the page itself get a little room round them, for a press and for the coach's light. */
  words: { marginHorizontal: -plan.outset },
  change: { marginTop: plan.small },
  byHand: { marginTop: plan.small },
});
