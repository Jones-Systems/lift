// The plan: this week told day by day, with next week under it. A workout that moves glides to its new day and the free
// day takes its place. A workout opens where it stands, to its exercises, the moving figure and every set.
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useFlowEnv } from '../../kit';
import { Target, useStage, type PageProps } from '../contract';
import { targets, type DayId, type IntentId, type PlanDay } from '../model';
import { Arrive, Turn } from '../turn';
import { ChangeLine, MainAction, Say } from '../ui';
import { plan } from './plan.tokens';
import { closePlan, listFor, NEXT_WEEK, openEntry, useOwnPlan, usePlanView, type Entry } from './planData';
import { EntryFace, FreeFace } from './planFaces';
import { OpenEntry } from './planOpen';
import { Stack, type StackItem } from './todayParts';
import { workedMinutes } from './workoutRest';

const whenOf = (day: PlanDay) => `${day.long} ${day.date}`;

export function PlanPage({ app, update, askCoach }: PageProps) {
  const { compact } = useFlowEnv();
  useOwnPlan(update);
  const view = usePlanView();
  const finished = app.workout.status === 'finished';
  useEffect(() => closePlan, []);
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

  const face = (entry: Entry) => {
    const list = listFor(app, entry, view);
    return view.open === entry.id && entry.kind === 'strength'
      ? <OpenEntry app={app} entry={entry} list={list} update={update} />
      : <EntryFace entry={entry} list={list} onOpen={() => openEntry(entry.id)} />;
  };
  const today = app.week.findIndex((day) => day.today);
  const busy = app.week.find((day, index) => index > today && day.item?.kind === 'strength');
  let free = 0;
  // A workout keeps its identity when it changes days, and so do the free days, so each one glides to where it now is.
  const days = app.week.map((day, index): StackItem => {
    const { item } = day;
    const past = index < today;
    const ask = () => { setAsked(day.id); askCoach(`${day.long} is free. What would you like to do?`, [`walk:${day.id}`, ...(busy ? [`move:${busy.id}>${day.id}` as IntentId] : [])]); };
    const entry: Entry | null = item && { ...item, day: day.id, when: whenOf(day), today: day.today, done: day.done || (day.today && finished), minutes: day.today ? (finished ? workedMinutes() : app.workout.minutes) : item.minutes };
    return {
      id: item ? item.id : `free-${free++}`,
      before: plan.gap,
      level: item ? (view.open === item.id ? 2 : 1) : 0,
      faint: !item,
      node: (
        <View>
          <Target id={targets.day(day.id)} style={entry?.today && !entry.done || view.open === entry?.id ? null : s.words}>{entry ? face(entry) : <FreeFace when={whenOf(day)} day={day.id} past={past} onAsk={ask} />}</Target>
          <ChangeLine about={(target) => target === targets.day(day.id)} style={s.change} />
        </View>
      ),
    };
  });
  const workouts = app.week.filter((day) => day.item?.kind === 'strength');
  const done = workouts.filter((day) => day.done || (day.today && finished)).length;
  return (
    <Stack items={[
      { id: 'head', node: (
        <View style={s.head}>
          <Say role={compact ? 'exerciseTitle' : 'pageTitle'} accessibilityRole="header">Your week</Say>
          <Turn face={`${done}|${workouts.length}`}><Say role="body" tone="soft">{`${done} of ${workouts.length} workouts done`}</Say></Turn>
        </View>
      ) },
      ...days,
      { id: 'next', before: plan.section, node: <Say role="sectionTitle" accessibilityRole="header">Next week</Say> },
      ...NEXT_WEEK.map((entry, index): StackItem => ({ id: entry.id, before: plan.gap, level: view.open === entry.id ? 2 : 0, node: <Arrive index={index} style={view.open === entry.id ? null : s.words}>{face(entry)}</Arrive> })),
    ]} />
  );
}

/** Goes to today's workout, which lists itself before it starts. */
export function PlanSeat({ app, go }: PageProps) {
  const { compact, large } = useFlowEnv();
  const { status } = app.workout;
  const open = () => go('workout');
  const full = status === 'active' ? 'Back to workout' : status === 'finished' ? 'See how it went' : 'See today’s workout';
  const short = status === 'active' ? 'Continue' : status === 'finished' ? 'How it went' : 'See today';
  const label = large || (compact && status === 'ready') ? short : full;
  return <MainAction testID="plan-seat" label={label} full={full} hint={status === 'ready' ? 'Lists it first. You start it there.' : undefined} onPress={open} />;
}

const s = StyleSheet.create({
  head: { gap: plan.headGap },
  /** Words that stand on the page itself get a little room round them, for a press and for the coach's light. */
  words: { marginHorizontal: -plan.outset },
  change: { marginTop: plan.small },
});
