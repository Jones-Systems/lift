import React, { useState } from 'react';
import { View } from 'react-native';
import { dayText, minutes } from '../dates';
import type { Day, Journey } from '../model';
import type { Session } from '../port';
import { count } from '../progress/records';
import { Bands } from './Bands';
import { Icon } from './Icon';
import { Squeeze } from './motion';
import { useStage } from './stage';
import { color, s } from './tokens';
import { todayKit as t } from './today.tokens';
import { Unfold } from './todayBand';
import { useTight } from './todayHero';
import { T } from './ui';
import { statusOf, useColumns, WeekBand, type DayStatus } from './WeekBand';

function Saved({ session, open }: { session: Session; open(): void }) {
  return <View style={t.detailRow}>
    <View style={t.detailText}>
      <T kind="label">{session.routine.name}</T>
      <T kind="small" style={s.muted}>{count(session.sets.length, 'set')} · {minutes(session) || '<1'} min</T>
    </View>
    <Soft label="View workout" onPress={open} />
  </View>;
}
function Soft({ label, onPress }: { label: string; onPress(): void }) {
  return <Squeeze accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={t.soft}>
    <T kind="label" style={s.accent}>{label}</T>
  </Squeeze>;
}

function Detail({ j, day, status, x }: { j: Journey; day: Day; status: DayStatus; x: number }) {
  const stage = useStage();
  const { data } = j;
  const calendar = data.schedule;
  const planned = calendar?.value?.days.find(row => row.date === day.iso);
  const routine = day.today ? data.plan : data.plans.find(plan => plan.id === planned?.planId);
  const [rested, rest] = useState<string>();
  const past = day.iso < (calendar?.value?.today ?? day.iso);
  const free = !data.paused && !data.active;
  const skin = status === 'done' ? t.detailDone : status === 'planned' ? t.detailPlan : t.detailRest;
  const saved = (session: Session) => () => data.sample ? stage.history(session.id) : j.go('detail', { session });
  const change = status === 'planned' && !!calendar && !calendar.busy;
  const undo = rested === day.iso && status === 'skipped' ? calendar?.undo : undefined;
  const line = status === 'planned' ? routine ? `${routine.minutes} min · ${count(routine.moves.length, 'exercise')}` : 'Ready when you are.'
    : status === 'missed' ? 'Do it today, or let it go. Either is fine.'
      : status === 'skipped' ? 'Your other days stay as they are.'
        : past ? 'Nothing was planned.' : day.today && data.sample ? 'Nothing planned. A few minutes still count.' : 'Nothing planned.';
  return <Unfold>
    <View style={[t.detail, skin]} accessibilityLiveRegion="polite">
      <View style={[t.notch, skin, { left: x }]} />
      <T kind="small" style={s.muted}>{dayText(day.iso)}{day.today ? ' · Today' : ''}</T>
      {status === 'done' ? day.sessions.length ? day.sessions.map(session => <Saved key={session.id} session={session} open={saved(session)} />)
        : <T>This workout is saved.</T>
        : <>
          <View style={t.detailText}>
            {(status === 'planned' || status === 'missed') && !!day.planName && <T kind="sub">{day.planName}</T>}
            {(status === 'skipped' || status === 'open') && <T kind="sub">Rest day</T>}
            <T kind="detail">{line}</T>
          </View>
          <View style={t.detailActions}>
            {status === 'missed' && free && !!data.plan && <Soft label="Do it today" onPress={stage.start} />}
            {change && <Soft label="Reschedule" onPress={() => j.go('reschedule', { date: day.iso })} />}
            {change && <Soft label="Rest day" onPress={() => {
              if (!data.sample) { j.go('week', { date: day.iso }); return; }
              rest(day.iso);
              calendar.change({ kind: 'skip', fromDate: day.iso });
            }} />}
            {!!undo && <Soft label="Undo" onPress={undo} />}
            {(status === 'open' || status === 'skipped') && !past && !!data.sample && day.today && <Soft label="Try an exercise snack" onPress={stage.snack} />}
            {!change && !undo && !(day.today && data.sample) && status !== 'missed' && <Soft label="Open this day" onPress={() => j.go('week', { date: day.iso })} />}
          </View>
        </>}
    </View>
  </Unfold>;
}

/** The week as one elastic band. A day opens in place, and the foot leads to the whole week or straight to changing it. */
export function WeekStrip({ j }: { j: Journey }) {
  const { at } = useColumns();
  const tight = useTight();
  const { days, label, target, completed } = j.week;
  const { schedule, historyLoading } = j.data;
  const now = Math.max(0, days.findIndex(day => day.today));
  const [picked, pick] = useState<number>();
  const today = days[now]?.iso ?? '';
  const next = schedule?.value?.days.find(day => day.date >= today && day.status === 'planned')?.date;
  const checking = historyLoading && !completed && !schedule?.value;
  const summary = checking ? 'Checking history…' : target && completed <= target ? `${completed} of ${target} done` : count(completed, 'day') + ' done';
  const chosen = picked === undefined ? undefined : days[picked];
  return <View style={t.strip}>
    <WeekBand days={days} today={today} held={picked ?? now} opened={picked ?? null} hint="Shows this day here."
      select={index => pick(picked === index ? undefined : index)} />
    <View style={t.pad}>
      {chosen && picked !== undefined && <Detail j={j} day={chosen} status={statusOf(chosen, today)} x={at(picked) - (t.pad.paddingHorizontal as number)} />}
      <View style={t.foot}>
        <Squeeze accessibilityRole="button" accessibilityLabel={`View week, ${label}. ${summary}`} onPress={() => j.go('week', { date: today || undefined })} style={t.footWeek}>
          {target > 0 && <View style={[t.art, tight && t.artTight]} testID="bands"><Bands days={target} done={completed} quiet={j.quiet} /></View>}
          <View style={s.shrink}>
            <T kind="label">{summary}</T>
            {!tight && <T kind="small" style={s.muted}>{label}</T>}
          </View>
        </Squeeze>
        <Squeeze accessibilityRole="button" accessibilityLabel="Edit week" onPress={() => j.go('week', { date: next ?? (today || undefined) })} style={t.footEdit}>
          <T kind="small" style={s.accent}>Edit week</T><Icon name="next" tint={color.action} size={16} />
        </Squeeze>
      </View>
    </View>
  </View>;
}
