import React, { useEffect, useRef, useState, type ReactNode } from 'react';
import { Image, View, type ScrollView } from 'react-native';
import { useAnimatedProps, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg from 'react-native-svg';
import { useReduceMotion } from '../../features/shared/motionProvider';
import type { ScheduleChange } from '../../api/domain';
import { civil, dayText, makeWeek, minutes, monday, shift, timeText } from '../dates';
import type { Day, Journey } from '../model';
import type { Calendar, Routine, Session } from '../port';
import { portraits } from '../portraits';
import { count } from '../progress/records';
import { routineFor } from '../sample/routine';
import { Bands } from './Bands';
import { Icon, type SymbolName } from './Icon';
import { Arrive, Pull, Squeeze } from './motion';
import { useStage } from './stage';
import { color, s, spring } from './tokens';
import { weekKit as k, weekMove } from './today.tokens';
import { Snap, Strand } from './todayBand';
import { Quiet } from './todayHero';
import { Action, CircleButton, Page, pending, T, useLayout } from './ui';
import { dayNumber, spoken, statusOf, WeekBand, weekTitle, WeekTurner, type DayStatus } from './WeekBand';
import { WeekMove } from './WeekMove';
import { WeekShort } from './WeekShort';

const reach = { back: 14, on: 28 };
const spelled = (change: ScheduleChange) => change.kind === 'move' ? `${dayNumber(change.fromDate)} moved to ${dayNumber(change.toDate)}`
  : change.kind === 'skip' ? `${dayNumber(change.fromDate)} is a rest day` : 'Later workouts moved';

/** The exercises of one workout, threaded on a band. */
function Beads({ plan }: { plan: Routine }) {
  return <View style={k.beads} accessible accessibilityRole="image" accessibilityLabel={plan.moves.map(move => move.name).join(', ')}>
    {plan.moves.map((move, i) => <View key={move.key} style={k.beadBox}>
      {i + 1 < plan.moves.length && <View style={k.string} />}
      <Snap index={i / 2} style={[k.bead, i % 2 === 0 && k.beadSun]}>
        {move.movement ? <Image accessible={false} source={portraits[move.movement]} resizeMode="contain" style={k.beadPicture} /> : <Icon name="bell" size={24} />}
      </Snap>
    </View>)}
  </View>;
}

/** Another workout this week, marked the same way as on the band. */
function OtherDay({ day, status, time, open }: { day: Day; status: DayStatus; time?: string; open(): void }) {
  const done = status === 'done';
  return <Squeeze accessibilityRole="button" accessibilityLabel={`Show ${dayText(day.iso)}. ${day.planName ?? day.sessions[0]?.routine.name ?? ''}. ${spoken[status]}`} onPress={open} style={k.other}>
    <View style={[k.otherMark, done ? k.otherDone : status === 'planned' && k.otherPlanned]}>{done ? <Icon name="check" size={20} /> : <T kind="digit" style={status === 'planned' ? s.accent : s.muted}>{day.day}</T>}</View>
    <View style={s.fill}>
      <T kind="label">{dayText(day.iso, { weekday: 'long' })}</T>
      <T kind="detail" style={s.muted}>{day.planName ?? day.sessions[0]?.routine.name}{time ? ' · ' + time : ''}</T>
    </View>
    <T kind="small" style={s.muted}>{spoken[status]}</T>
  </Squeeze>;
}

function loose(y: number, from: number, to: number, sag: number) {
  'worklet';
  const at = (part: number, drop: number) => `${(from + (to - from) * part).toFixed(1)} ${(y + sag * drop).toFixed(1)}`;
  return `M${at(0, 0)}C${at(0.18, 1.5)} ${at(0.32, 1.5)} ${at(0.5, 0.6)}S${at(0.84, -0.5)} ${at(1, 0.5)}`;
}
/** A band with nothing pulling on it: it lets go and hangs loose. */
function Slack() {
  const { width } = useLayout();
  const quiet = useReduceMotion();
  const { height, top, taut, sag, thick } = weekMove.slack;
  const at = useSharedValue<number>(quiet ? sag : taut);
  useEffect(() => { at.value = quiet ? sag : withSpring(sag, spring.stretch); }, [at, quiet, sag]);
  const right = width - 80 - thick;
  const under = useAnimatedProps(() => ({ d: loose(top + 4, thick, right, at.value) }), [right]);
  const over = useAnimatedProps(() => ({ d: loose(top, thick, right, at.value) }), [right]);
  return <View style={{ height }} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <Svg width="100%" height={height}>
      <Strand animatedProps={under} stroke={color.plan} strokeWidth={thick} strokeLinecap="round" fill="none" />
      <Strand animatedProps={over} stroke={color.ice} strokeWidth={thick} strokeLinecap="round" fill="none" />
    </Svg>
  </View>;
}

function OnPanel({ label, icon, onPress, reason }: { label: string; icon?: SymbolName; onPress(): void; reason?: string }) {
  return <Squeeze accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!reason }} aria-disabled={!!reason} accessibilityHint={reason}
    onPress={() => { if (!reason) onPress(); }} style={k.onPanel}>
    {icon && <Icon name={icon} size={18} tint={color.action} />}<T kind="label" style={[s.accent, s.centered]}>{label}</T>
  </Squeeze>;
}

function WeekDays({ j, calendar }: { j: Journey; calendar: Calendar }) {
  const stage = useStage();
  const { data } = j;
  const { sample, prefs, history } = data;
  const schedule = calendar.value;
  const today = schedule?.today ?? civil();
  const [selected, select] = useState(j.route.date ?? today);
  const [way, travel] = useState(0);
  const week = makeWeek(data, selected);
  const first = week.days[0].iso, anchor = monday(today);
  const at = Math.max(0, week.days.findIndex(day => day.iso === selected));
  const day = week.days[at], status = statusOf(day, today);
  const planned = schedule?.days.find(row => row.date === selected);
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
  const waiting = status === 'planned' || status === 'missed';
  const skin: Record<DayStatus, object> = { done: k.done, planned: k.plan, missed: k.plan, skipped: k.rest, open: k.rest };
  const last = schedule?.changes[schedule.changes.length - 1];
  const sets = week.days.flatMap(item => item.sessions).reduce((sum, session) => sum + session.sets.length, 0);
  const left = week.days.filter(item => statusOf(item, today) === 'planned').length;
  const scroll = useRef<ScrollView>(null);
  const others = week.days.filter(item => item.iso !== selected && (item.planned || item.done));
  const timeOf = (iso: string) => {
    const when = schedule?.days.find(row => row.date === iso)?.time;
    return when && when.kind !== 'any' ? timeText(when) : undefined;
  };
  const line = selected < today ? 'Nothing was planned.' : status === 'skipped' ? 'Your other days stay as they are.'
    : selected === today && sample ? 'Nothing planned. A few minutes still count.' : 'Nothing planned.';
  const saved = (session: Session) => () => sample ? stage.history(session.id) : j.go('detail', { session });
  return <Page id="tempo-week" flush scrollRef={scroll}>
    <View style={k.bar}>
      <CircleButton icon="back" label="Back" onPress={j.back} />
      <T kind="title" testID="heading" accessibilityRole="header" style={s.shrink}>Your week</T>
    </View>
    <WeekTurner title={weekTitle(first, today)} label={week.label} earlier={first > shift(anchor, -reach.back)} later={first < shift(anchor, reach.on)} turn={turn} />
    <Pull key={first} direction={way}><WeekBand endless days={week.days} today={today} held={at} select={show} /></Pull>

    <View style={k.body}>
      <Pull key={selected + status} direction={way}><View style={[k.panel, skin[status]]} accessibilityLiveRegion="polite">
        <View style={k.words}>
          <T kind="label" style={s.muted}>{dayText(selected)}{timeOf(selected) ? ' · ' + timeOf(selected) : ''}</T>
          <T kind="display">{status === 'done' ? day.sessions[0]?.routine.name ?? 'Done' : waiting ? day.planName : 'Rest day'}</T>
          {waiting && plan && <T kind="label">{plan.minutes} min · {count(plan.moves.length, 'exercise')}</T>}
          {!!planned?.movedFrom && <T kind="detail" style={s.muted}>Moved from {dayText(planned.movedFrom, { weekday: 'long', month: 'short', day: 'numeric' })}</T>}
          {status === 'missed' && <T>Do it today, or let it go. Either is fine.</T>}
          {!waiting && status !== 'done' && <T>{line}</T>}
        </View>
        {waiting && plan && <Beads plan={plan} />}
        {!waiting && status !== 'done' && <Slack />}
        {status === 'done' && !day.sessions.length && <T>This workout is saved.</T>}
        {!!day.sessions.length && <Beads plan={day.sessions[0].routine} />}
        {day.sessions.map(session => <View key={session.id} style={k.saved}>
          <T kind="label" style={s.shrink}>{count(session.sets.length, 'set')} · {minutes(session) || '<1'} min</T>
          <OnPanel label="View workout" onPress={saved(session)} />
        </View>)}
        {selected === today && !day.done && (data.paused || data.plan && status === 'planned') && <Action testID="primary" icon="play"
          label={data.paused ? 'Resume workout' : 'Start workout'} reason={reason} onPress={data.paused ? j.begin : stage.start} />}
        {status === 'missed' && free && !!data.plan && <Action icon="play" label="Do it today" reason={reason} onPress={stage.start} />}
        {status === 'planned' && <View style={k.buttons}>
          {selected === today ? <OnPanel label="Reschedule" icon="plan" reason={reason} onPress={() => j.go('reschedule', { date: selected })} />
            : <Action label="Reschedule" icon="plan" reason={reason} onPress={() => j.go('reschedule', { date: selected })} style={k.button} />}
          <OnPanel label="Rest day" icon="heart" reason={reason} onPress={() => { travel(0); calendar.change({ kind: 'skip', fromDate: selected }); }} />
        </View>}
        {selected === today && (status === 'open' || status === 'skipped') && !!sample && <OnPanel label="Try an exercise snack" icon="bolt" onPress={stage.snack} />}
      </View></Pull>

      {!!calendar.undo && !!last && <Arrive key={last.id} from="below" style={k.undo}>
        <T kind="label" accessibilityLiveRegion="polite" style={s.shrink}>{spelled(last)}</T>
        <Squeeze accessibilityRole="button" accessibilityLabel="Undo last schedule change" accessibilityState={{ disabled: calendar.busy }} aria-disabled={calendar.busy}
          onPress={() => { if (!calendar.busy) calendar.undo?.(); }} style={k.undoKey}>
          <Icon name="replay" size={18} tint={color.action} /><T kind="label" style={s.accent}>Undo</T>
        </Squeeze>
      </Arrive>}

      <View style={k.sum}>
        {week.target > 0 && <View style={k.art}><Bands days={week.target} done={week.completed} quiet={j.quiet} /></View>}
        <View style={s.shrink}>
          <T kind="action">{week.completed ? `${week.completed} of ${Math.max(week.target, week.completed)} done` : `${count(left, 'workout')} planned`}</T>
          {(sets > 0 || week.completed > 0) && <T kind="detail" style={s.muted}>{sets > 0 ? `${count(sets, 'set')} · ${week.minutes} min` : ''}{sets > 0 && left > 0 ? ' · ' : ''}{left > 0 ? `${left} still to come` : ''}</T>}
        </View>
      </View>
      {others.map((item, i) => <Arrive key={item.iso} index={i + 1}>
        <OtherDay day={item} status={statusOf(item, today)} time={timeOf(item.iso)} open={() => { show(week.days.indexOf(item)); scroll.current?.scrollTo({ y: 0, animated: !j.quiet }); }} />
      </Arrive>)}
      {!!sample && free && <View style={k.foot}>
        <Quiet label="Edit weekly plan" icon="edit" ink={color.action} onPress={() => j.go('setup')} />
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
