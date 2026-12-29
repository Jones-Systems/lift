import React, { useState } from 'react';
import { View } from 'react-native';
import { dayText, minutes, timeText } from '../dates';
import type { Day, Journey } from '../model';
import type { Session } from '../port';
import { count } from '../progress/records';
import { useTone } from './Ground';
import { Icon } from './Icon';
import { Squeeze } from './motion';
import { useStage } from './stage';
import { useExtras } from './store';
import { s } from './tokens';
import { daySkin, todayKit as t } from './today.tokens';
import { Unfold } from './todayBand';
import { Action, T, useLayout } from './ui';
import { dayNumber, statusOf, WeekLine, type Carry, type DayStatus } from './WeekBand';

/** Snack minutes by day, but only for a week that has some. */
export function useSnackMinutes(days: Day[]) {
  const { snacks } = useExtras();
  const on = (iso: string) => snacks.reduce((sum, row) => sum + (row.day === iso ? row.minutes : 0), 0);
  return days.some(day => on(day.iso) > 0) ? on : undefined;
}
/** The day the latest schedule change landed on. Undo is offered there and nowhere else. */
export function landed(j: Journey) {
  const { schedule } = j.data;
  const last = schedule?.value?.changes[schedule.value.changes.length - 1];
  if (!last || !schedule?.undo || last.kind === 'shift') return undefined;
  return { change: last, undo: schedule.undo, day: last.kind === 'move' ? last.toDate : last.fromDate, from: last.fromDate };
}

/** Holding a planned day and sliding it moves its workout. `words` says what letting go would do. */
export function useCarry(j: Journey, days: Day[], land: (index: number) => void) {
  const { schedule, sample } = j.data;
  const today = schedule?.value?.today ?? '';
  const [held, hold] = useState<{ from: number; to: number }>();
  const [refused, refuse] = useState(false);
  const shut = (day: Day) => day.done || day.iso < today;
  const aim = held && days[held.to], name = aim && dayNumber(aim.iso);
  const words = refused ? 'Nothing moved. Pick today or later.' : !held || !aim ? '' : held.from === held.to ? `Slide ${name} to another day`
    : aim.done ? name + ' is already done' : shut(aim) ? name + ' has passed' : aim.planned ? 'Swap with ' + name : 'Move to ' + name;
  const carry: Carry | undefined = sample && schedule ? {
    can: day => statusOf(day, today) === 'planned' && !schedule.busy,
    over: (from, to) => { refuse(false); hold(to === null ? undefined : { from, to }); },
    drop: (from, to) => {
      const a = days[from], b = days[to];
      if (shut(b)) { refuse(true); return; }
      schedule.change({ kind: 'move', fromDate: a.iso, toDate: b.iso, ...(b.planned ? { onConflict: 'swap' as const } : {}) },
        schedule.value?.days.find(row => row.date === a.iso)?.time);
      land(to);
    },
  } : undefined;
  return { carry, words, held: !!held, clear: () => refuse(false) };
}

function Saved({ session, open }: { session: Session; open(): void }) {
  return <View style={t.detailRow}>
    <View style={s.shrink}>
      <T kind="sub">{session.routine.name}</T>
      <T kind="detail" style={s.soft}>{count(session.sets.length, 'set')} · {minutes(session) || '<1'} min</T>
    </View>
    <Action kind="chip" label="View workout" onPress={open} />
  </View>;
}

function Detail({ j, day, status, snack, back }: { j: Journey; day: Day; status: DayStatus; snack: number; back(iso: string): void }) {
  const stage = useStage();
  const { data } = j;
  const calendar = data.schedule;
  const planned = calendar?.value?.days.find(row => row.date === day.iso);
  const routine = day.today ? data.plan : data.plans.find(plan => plan.id === planned?.planId);
  const past = day.iso < (calendar?.value?.today ?? day.iso);
  const free = !data.paused && !data.active;
  const saved = (session: Session) => () => data.sample ? stage.history(session.id) : j.go('detail', { session });
  const change = status === 'planned' && !!calendar && !calendar.busy;
  const latest = landed(j);
  const here = latest?.day === day.iso ? latest : undefined;
  const line = status === 'planned' ? routine ? `${routine.minutes} min · ${count(routine.moves.length, 'exercise')}` : 'Ready when you are.'
    : status === 'missed' ? 'Do it today, or let it go. Either is fine.'
      : status === 'skipped' ? 'Your other days stay as they are.'
        : past ? 'Nothing was planned.' : 'Nothing planned.';
  const actions = !!here || change || status === 'missed' || day.today && !!data.sample || !data.sample;
  const time = planned?.time && planned.time.kind !== 'any' ? ' · ' + timeText(planned.time) : '';
  return <Unfold style={[s.deepCard, t.detail]}>
    <View style={t.detailBody} accessibilityLiveRegion="polite">
      <View style={t.detailText}>
        <T kind="small" style={s.soft}>{dayText(day.iso)}{time}</T>
        {status !== 'done' && <>
          <View style={t.detailName}>
            <T kind="sub">{(status === 'planned' || status === 'missed') ? day.planName ?? 'Workout' : 'Rest day'}</T>
            <T kind="detail" style={s.soft}>{line}</T>
          </View>
        </>}
        {snack > 0 && <T kind="detail" style={s.soft}>{snack} min of exercise snacks</T>}
        {here?.change.kind === 'move' && <T kind="detail">{here.change.onConflict === 'swap' ? 'Swapped with ' : 'Moved from '}{dayText(here.from, { weekday: 'long' })}.</T>}
      </View>
      {status === 'done' && (day.sessions.length ? day.sessions.map(session => <Saved key={session.id} session={session} open={saved(session)} />)
        : <T>This workout is saved.</T>)}
      {actions && <View style={t.detailActions}>
        {!!here && <Action kind="chip" icon="replay" label="Undo" reason={calendar?.busy ? 'Saving…' : undefined} onPress={() => { here.undo(); back(here.from); }} />}
        {status === 'missed' && free && !!data.plan && <Action kind="chip" icon="play" label="Do it today" onPress={stage.start} />}
        {change && <Action kind="chip" label="Move" onPress={() => j.go('reschedule', { date: day.iso })} />}
        {change && <Action kind="chip" label="Rest day" onPress={() => {
          if (!data.sample) { j.go('week', { date: day.iso }); return; }
          calendar.change({ kind: 'skip', fromDate: day.iso });
        }} />}
        {(status === 'open' || status === 'skipped') && !past && day.today && !!data.sample && <Action kind="chip" label="Try a 5-minute snack" onPress={stage.snack} />}
        {!data.sample && !change && !here && !day.today && status !== 'missed' && status !== 'done' && <Action kind="chip" label="Open this day" onPress={() => j.go('week', { date: day.iso })} />}
      </View>}
      {change && !here && !!data.sample && <T kind="detail" style={s.soft}>You can also hold a day and slide it.</T>}
    </View>
  </Unfold>;
}

/** The week leads Today. A day opens right here, a planned workout can be held and carried, and the foot leads to the whole week. */
export function WeekStrip({ j }: { j: Journey }) {
  const { large } = useLayout();
  const skin = daySkin[useTone()];
  const { days, label, target, completed } = j.week;
  const { schedule, historyLoading } = j.data;
  const now = Math.max(0, days.findIndex(day => day.today));
  const [picked, pick] = useState<number>();
  const { carry, words, held, clear } = useCarry(j, days, pick);
  const snack = useSnackMinutes(days);
  const today = days[now]?.iso ?? '';
  const next = schedule?.value?.days.find(day => day.date >= today && day.status === 'planned')?.date;
  const checking = historyLoading && !completed && !schedule?.value;
  const summary = checking ? 'Checking history…' : target && completed <= target ? `${completed} of ${target} done` : count(completed, 'day') + ' done';
  const chosen = picked === undefined ? undefined : days[picked];
  return <View style={t.strip}>
    <WeekLine days={days} today={today} held={picked ?? now} opened={picked ?? null} hint="Shows this day here." snack={snack} carry={carry}
      select={index => { clear(); pick(picked === index ? undefined : index); }} />
    <View style={t.pad}>
      {chosen && picked !== undefined && !held && <Detail key={chosen.iso} j={j} day={chosen} status={statusOf(chosen, today)} snack={snack?.(chosen.iso) ?? 0}
        back={iso => { const home = days.findIndex(day => day.iso === iso); if (home >= 0) pick(home); }} />}
      <View style={t.foot} accessibilityLiveRegion="polite">
        {words ? <T kind="label" style={s.shrink}>{words}</T>
          : <Squeeze accessibilityRole="button" accessibilityLabel={`View week, ${label}. ${summary}`} onPress={() => j.go('week', { date: today || undefined })} style={t.footWeek}>
            <T kind="label">{summary}</T>
            {!large && <T kind="detail" style={{ color: skin.soft }}>{label}</T>}
          </Squeeze>}
        {!words && <Squeeze accessibilityRole="button" accessibilityLabel="Edit week" onPress={() => j.go('week', { date: next ?? (today || undefined) })} style={t.footEdit}>
          <T kind="label">Edit week</T><Icon name="next" tint={skin.ink} size={16} />
        </Squeeze>}
      </View>
    </View>
  </View>;
}
