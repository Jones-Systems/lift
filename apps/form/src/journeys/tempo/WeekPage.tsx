import React, { useRef, useState, type ReactNode } from 'react';
import { View, type ScrollView } from 'react-native';
import type { ScheduleChange } from '../../api/domain';
import { civil, dayText, makeWeek, monday, shift, timeText } from '../dates';
import type { Day, Journey } from '../model';
import type { Calendar, Move, Routine, Session } from '../port';
import { count } from '../progress/records';
import { routineFor } from '../sample/routine';
import { Icon } from './Icon';
import { Arrive, Pull, Squeeze } from './motion';
import { useStage } from './stage';
import { targetsFor, useExtras } from './store';
import { color, s } from './tokens';
import { weekKit as k } from './today.tokens';
import { News } from './todayBand';
import { Quiet } from './todayHero';
import { Action, CircleButton, Page, pending, T } from './ui';
import { dayNumber, headingLevel, loggedText, moveText, spentText, spoken, StateMark, statusOf, WeekLine, weekTitle, WeekTurner, type DayStatus } from './WeekBand';
import { WeekMove } from './WeekMove';
import { WeekShort } from './WeekShort';
import { changeText, fresh, landed, useCarry, useSnackMinutes } from './WeekStrip';

const reach = { back: 14, on: 28 };
/** A change on a day that is not open here. */
const spelled = (change: ScheduleChange) => change.kind === 'move' ? `${dayNumber(change.fromDate)} moved to ${dayNumber(change.toDate)}`
  : change.kind === 'skip' ? `${dayNumber(change.fromDate)} is a rest day` : 'Later workouts moved';

/** What is in the workout, one exercise to a line. */
function Moves({ j, plan }: { j: Journey; plan: Routine }) {
  const extras = useExtras();
  const { sample, prefs } = j.data;
  return <View style={k.moves}>
    {plan.moves.map(move => <View key={move.key} style={k.move} accessible>
      <T kind="label">{move.name}</T>
      <T kind="detail" style={s.muted}>{moveText(move, prefs.unit, sample ? targetsFor(move, extras) : undefined)}</T>
    </View>)}
  </View>;
}
/** What was logged in a finished workout. Exercises that were left out are named in one quiet line. */
function Done({ j, session }: { j: Journey; session: Session }) {
  const { moves } = session.routine;
  const of = (move: Move) => session.sets.filter(set => set.key === move.key).sort((a, b) => a.number - b.number);
  const missed = moves.filter(move => !of(move).length);
  const total = moves.reduce((sum, move) => sum + move.sets, 0), done = session.sets.length;
  return <>
    <T kind="label">{done < total ? `${done} of ${count(total, 'set')}` : count(done, 'set')} · {spentText([session])}</T>
    <View style={k.moves}>
      {moves.filter(move => of(move).length).map(move => <View key={move.key} style={k.move} accessible>
        <T kind="label">{move.name}</T>
        <T kind="detail" style={s.muted}>{loggedText(move, of(move), j.data.prefs.unit)}</T>
      </View>)}
      {!!missed.length && <T kind="detail" style={s.muted}>Not done: {missed.map(move => move.name).join(', ')}</T>}
    </View>
  </>;
}

/** Another workout this week, on one quiet line. Its state carries the same shape as in the week above. */
function OtherDay({ day, status, time, open }: { day: Day; status: DayStatus; time?: string; open(): void }) {
  const name = day.planName ?? day.sessions[0]?.routine.name ?? 'Workout';
  return <Squeeze accessibilityRole="button" accessibilityLabel={`Show ${dayText(day.iso)}. ${name}. ${spoken[status]}`} onPress={open} style={k.other}>
    <View style={k.otherMark}><StateMark status={status} /></View>
    <T kind="label">{dayText(day.iso, { weekday: 'long' })} {Number(day.iso.slice(-2))}</T>
    <T kind="detail" style={[s.muted, s.shrink]}>{name}{time ? ' · ' + time : ''}{status === 'planned' ? '' : ', ' + spoken[status].toLowerCase()}</T>
  </Squeeze>;
}

function WeekDays({ j, calendar }: { j: Journey; calendar: Calendar }) {
  const stage = useStage();
  const { data } = j;
  const { sample, prefs, history } = data;
  const schedule = calendar.value;
  const today = schedule?.today ?? civil();
  const [selected, select] = useState(() => fresh(j)?.day ?? j.route.date ?? today);
  const [way, travel] = useState(0);
  const week = makeWeek(data, selected);
  const first = week.days[0].iso, anchor = monday(today);
  const at = Math.max(0, week.days.findIndex(day => day.iso === selected));
  const day = week.days[at], status = statusOf(day, today);
  const planned = schedule?.days.find(row => row.date === selected);
  const snack = useSnackMinutes(week.days);
  const reason = pending(data);
  const free = !data.paused && !data.active;
  // A shortened workout belongs to today alone. Every other day follows the weekly plan.
  const plan = selected === today ? data.paused?.routine ?? data.plan : sample ? routineFor(sample.setup, prefs.restSeconds, history, selected) : null;
  const turn = (weeks: number) => {
    const next = shift(first, weeks * 7);
    const { days } = makeWeek(data, next);
    travel(weeks);
    select((days.find(item => item.today) ?? days.find(item => item.planned) ?? days[0]).iso);
  };
  const show = (index: number) => { travel(Math.sign(index - at)); select(week.days[index].iso); };
  const { carry, words, clear } = useCarry(j, week.days, show);
  const waiting = status === 'planned' || status === 'missed';
  const last = schedule?.changes[schedule.changes.length - 1];
  const latest = landed(j), here = latest?.day === selected;
  const sets = week.days.flatMap(item => item.sessions).reduce((sum, session) => sum + session.sets.length, 0);
  const left = week.days.filter(item => statusOf(item, today) === 'planned').length;
  const extra = snack?.(selected) ?? 0;
  const scroll = useRef<ScrollView>(null);
  const others = week.days.filter(item => item.iso !== selected && (item.planned || item.done));
  const timeOf = (iso: string) => {
    const when = schedule?.days.find(row => row.date === iso)?.time;
    return when && when.kind !== 'any' ? timeText(when) : undefined;
  };
  const line = selected < today ? 'Nothing was planned.' : status === 'skipped' ? 'Your other days stay as they are.' : 'Nothing planned.';
  const saved = (session: Session) => () => sample ? stage.history(session.id) : j.go('detail', { session });
  const undo = !!calendar.undo && !!last && <View style={[k.undo, !here && k.undoLoose]}>
    <News text={here ? changeText(j, latest) : spelled(last)} />
    <Squeeze accessibilityRole="button" accessibilityLabel="Undo last schedule change" accessibilityState={{ disabled: calendar.busy }} aria-disabled={calendar.busy}
      onPress={() => { if (calendar.busy) return; calendar.undo?.(); travel(0); if (here && last.kind === 'move') select(last.fromDate); }} style={[s.button, s.chip]}>
      <Icon name="replay" size={18} tint={color.action} /><T kind="small" style={s.accent}>Undo</T>
    </Squeeze>
  </View>;
  const facts = [sets > 0 && count(sets, 'set'), sets > 0 && week.minutes + ' min', left > 0 && week.completed + left === week.target && `${left} still to come`].filter(Boolean).join(' · ');
  return <Page id="tempo-week" flush scrollRef={scroll}>
    <View style={k.bar}>
      <CircleButton icon="back" label="Back" onPress={j.back} />
      <T kind="title" testID="heading" {...headingLevel(1)} style={s.shrink}>Your week</T>
    </View>
    <WeekTurner title={weekTitle(first, today)} label={week.label} earlier={first > shift(anchor, -reach.back)} later={first < shift(anchor, reach.on)} turn={turn} />
    <Pull key={first} direction={way}><WeekLine days={week.days} today={today} held={at} select={index => { clear(); show(index); }} snack={snack} carry={carry} /></Pull>
    <View style={k.sum} accessibilityLiveRegion="polite">
      <T kind="label">{words || (week.completed || !left ? `${week.completed} of ${Math.max(week.target, week.completed)} done` : count(left, 'workout') + ' planned')}</T>
      {!words && !!week.completed && !!facts && <T kind="detail" style={s.muted}>{facts}</T>}
    </View>

    <View style={k.body}>
      {!here && undo}
      <Pull key={selected + status} direction={way}><View style={[s.card, k.panel]} accessibilityLiveRegion="polite">
        <View style={k.words}>
          <T kind="label" style={s.muted}>{dayText(selected)}{timeOf(selected) ? ' · ' + timeOf(selected) : ''}</T>
          <T kind="page" {...headingLevel(2)}>{status === 'done' ? day.sessions[0]?.routine.name ?? 'Done' : waiting ? day.planName : 'Rest day'}</T>
          {waiting && plan && <T kind="label">{plan.minutes} min · {count(plan.moves.length, 'exercise')}</T>}
          {!!planned?.movedFrom && !here && <T kind="detail" style={s.muted}>Moved from {dayText(planned.movedFrom, { weekday: 'long', month: 'short', day: 'numeric' })}</T>}
          {status === 'missed' && <T>Do it today, or let it go. Either is fine.</T>}
          {!waiting && status !== 'done' && <T>{line}</T>}
          {extra > 0 && <T kind="detail" style={s.muted}>{extra} min of exercise snacks</T>}
        </View>
        {here && undo}
        {waiting && plan && <Moves j={j} plan={plan} />}
        {status === 'done' && !day.sessions.length && <T>This workout is saved.</T>}
        {day.sessions.map(session => <View key={session.id} style={k.saved}>
          <Done j={j} session={session} />
          <Action kind="secondary" label="View workout" onPress={saved(session)} />
        </View>)}
        {selected === today && !day.done && (data.paused || data.plan && status === 'planned') && <Action testID="primary" icon="play"
          label={data.paused ? 'Resume workout' : 'Start workout'} reason={reason} onPress={data.paused ? j.begin : stage.start} />}
        {status === 'missed' && free && !!data.plan && <Action icon="play" label="Do it today" reason={reason} onPress={stage.start} />}
        {status === 'planned' && <View style={k.buttons}>
          <Action kind={selected === today ? 'secondary' : 'primary'} label="Move" reason={reason} onPress={() => j.go('reschedule', { date: selected })} style={k.button} />
          <Action kind="secondary" label="Rest day" reason={reason} onPress={() => { travel(0); calendar.change({ kind: 'skip', fromDate: selected }); }} style={k.button} />
        </View>}
        {selected === today && (status === 'open' || status === 'skipped') && !!sample && <Action kind="secondary" label="Try a 5-minute snack" onPress={stage.snack} />}
      </View></Pull>

      {!!others.length && <>
        <T kind="sub" accessibilityRole="header" style={k.also}>Also this week</T>
        <View>{others.map((item, i) => <Arrive key={item.iso} index={i + 1}>
          <OtherDay day={item} status={statusOf(item, today)} time={timeOf(item.iso)} open={() => { show(week.days.indexOf(item)); scroll.current?.scrollTo({ y: 0, animated: !j.quiet }); }} />
        </Arrive>)}</View>
      </>}
      {!!sample && free && <View style={k.foot}>
        <Quiet label="Weekly plan" icon="edit" ink={color.action} onPress={() => j.go('setup')} />
      </View>}
    </View>
  </Page>;
}

/** The week, moving a workout and shortening today's. The shared page is used only when there is no calendar or plan to show. */
export function WeekPage({ j, children }: { j: Journey; children: ReactNode }) {
  const { schedule, plan } = j.data;
  const { page } = j.route;
  if (page === 'shorten') return plan ? <WeekShort j={j} original={plan} /> : children;
  if (!schedule?.value) return children;
  return page === 'reschedule' ? <WeekMove j={j} calendar={schedule} /> : <WeekDays j={j} calendar={schedule} />;
}
