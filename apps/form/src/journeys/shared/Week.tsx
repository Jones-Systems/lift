import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { atOf, civil, dayText, makeWeek, minuteOf, minutes, monday, shift, timeText } from '../dates';
import type { Journey } from '../model';
import type { ScheduleConflictChoice, ScheduleTime } from '../../api/domain';
import { Icon } from './Icon';
import { Action, Choice, CircleButton, Copy, Link, Notice, Row, Screen, useColors, Well } from './ui';
import { s } from './tokens';

function Days({ j, selected, select, exclude }: {
  j: Journey; selected: string; select(d: string): void; exclude?: string;
}) {
  const p = useColors();
  const [first, setFirst] = useState(monday(selected));
  const week = makeWeek(j.data, first);
  const today = j.data.schedule?.value?.today ?? civil();
  const anchor = monday(today);
  const earlier = first > shift(anchor, exclude ? 0 : -14);
  const later = first < shift(anchor, 28);
  const change = (delta: number) => {
    setFirst(shift(first, delta));
    select(shift(first, delta));
  };
  return <View style={s.close}>
    <View style={s.pair}>
      <CircleButton icon="back" label="Previous week" onPress={() => change(-7)} disabled={!earlier} />
      <Copy variant="heading" live>{week.label}</Copy>
      <CircleButton icon="next" label="Next week" onPress={() => change(7)} disabled={!later} />
    </View>
    <View style={j.large ? s.wrap : s.days}>
      {week.days.map(day => {
        const active = selected === day.iso;
        const blocked = !!exclude && (day.iso === exclude || day.done || day.iso < today);
        const ink = active ? p.white : p.ink;
        const description = day.done ? 'Completed' : day.planned ? 'Planned' : day.skipped ? 'Rest day' : 'Open';
        return <Pressable key={day.iso} accessibilityRole="button" accessibilityState={{ selected: active, disabled: blocked }}
          accessibilityLabel={dayText(day.iso) + ', ' + description} onPress={() => select(day.iso)} disabled={blocked}
          style={({ pressed }) => [j.large ? [s.chip, s.close] : s.journalDay,
            { backgroundColor: active ? p.action : day.today ? p.pale : p.light },
            pressed && s.pressed, blocked && s.dim]}>
          <Copy variant="micro" color={ink}>{day.name}</Copy>
          <Copy variant="action" color={ink}>{day.day}</Copy>
          {day.done ? <Icon color={ink} name="check" size={14} />
            : <View style={[s.mark, { backgroundColor: day.planned ? active ? p.white : p.action : p.transparent }]} />}
        </Pressable>;
      })}
    </View>
    <Copy variant="micro" muted>Check · completed     Dot · planned</Copy>
  </View>;
}

export function WeekPage({ j }: { j: Journey }) {
  const { data } = j;
  const calendar = data.schedule;
  const today = calendar?.value?.today ?? civil();
  const [selected, select] = useState(j.route.date ?? today);
  const week = makeWeek(data, selected);
  const saved = week.days.flatMap(item => item.sessions);
  const sets = saved.reduce((sum, session) => sum + session.sets.length, 0);
  const blocks = data.sample ? saved.filter(session => session.routine.minutes === 5) : [];
  const blockSets = blocks.reduce((total, block) => total + block.sets.length, 0);
  const day = week.days.find(d => d.iso === selected)!;
  const planned = calendar?.value?.days.find(d => d.date === selected);
  const rest = day.skipped || (!day.planned && !day.done);
  const time = planned?.time;
  const when = !time || time.kind === 'any' ? '' : ' · ' + timeText(time);
  const canChange = day.planned && selected >= today && !!calendar && !calendar.busy;
  const selectedRoutine = data.plans.find(plan => plan.id === planned?.planId);
  const off = week.days.filter(item => item.skipped).length;
  const [decision, decide] = useState(false);
  return <Screen title={monday(selected) === monday(today) ? 'This week' : 'Your week'} onBack={j.back}
    right={data.sample && !data.active && !data.paused ? <Link label="Edit week" icon="edit" onPress={() => j.go('setup')} /> : undefined}>
    <Days j={j} selected={selected} select={date => { decide(false); select(date); }} />
    {calendar?.problem && <Notice issue={calendar.problem} />}
    <Well tint>
      <Copy variant="label">{dayText(selected)}{when}</Copy>
      <Copy variant="title">{day.done ? 'Work recorded' : rest ? day.skipped ? 'Rest day' : 'Open day' : day.planName}</Copy>
      {!!planned?.movedFrom && <Copy variant="note">Moved from {dayText(planned.movedFrom, { weekday: 'long', month: 'short', day: 'numeric' })}</Copy>}
      {day.sessions.map(session => <Row key={session.id} label={session.routine.name}
        detail={session.sets.length + (session.sets.length === 1 ? ' set · ' : ' sets · ') + (minutes(session) || '<1') + ' min elapsed'}
        onPress={() => j.go('detail', { session })} />)}
      {rest && <Copy>{selected < today ? 'No training recorded here.' : selected === today ? 'Keep today open, or choose a workout when you feel ready.'
        : `Nothing is planned for ${dayText(selected, { weekday: 'long' })}. Your other days stay as they are.`}</Copy>}
      {selected === today && (data.plan || data.paused) && !day.done &&
        <Action label={data.paused ? 'Resume workout' : 'Preview workout'} onPress={data.paused ? j.begin : () => j.go('preview')} />}
      {selected !== today && day.planned && selectedRoutine && <Copy>{selectedRoutine.minutes} min · {selectedRoutine.moves.length} movements</Copy>}
      {canChange && <>
        <Action label="Reschedule" icon="day" onPress={() => j.go('reschedule', { date: selected })} />
        {decision ? <View style={s.stack}>
          <Copy>Keep {day.name} open? Your other days stay as planned.</Copy>
          <Action tint label="Take the day off" onPress={() => {
            decide(false); calendar!.change({ kind: 'skip', fromDate: selected });
          }} />
          <Link label="Cancel" onPress={() => decide(false)} />
        </View> : <Link label="Make this a rest day" onPress={() => decide(true)} />}
      </>}
      {calendar?.busy && <Copy variant="note" live>Checking the schedule…</Copy>}
    </Well>
    {calendar?.undo && <Link label="Undo last schedule change" icon="replay" onPress={calendar.undo} disabled={calendar.busy} />}
    <View style={s.close}>
      <Copy variant="heading">{week.completed} {week.completed === 1 ? 'day' : 'days'} with movement</Copy>
      {!!saved.length && <Copy>{sets} {sets === 1 ? 'set' : 'sets'} across {saved.length} {saved.length === 1 ? 'workout' : 'workouts'}</Copy>}
      {!!blocks.length && <Well tint>
        <Copy variant="label">Your short blocks</Copy>
        <Copy>{blocks.length} {blocks.length === 1 ? 'block' : 'blocks'} added {blockSets} {blockSets === 1 ? 'set' : 'sets'} to your week.</Copy>
        <Link label="How short sessions add up" onPress={() => j.go('evidence')} />
      </Well>}
      <Copy muted>{week.minutes} min elapsed this week{week.target ? ' · ' + week.target + ' training days planned' + (off ? ' · ' + off + ' taken off' : '') : ''}</Copy>
      {data.moreHistory && <Link label="Load earlier workouts" onPress={data.moreHistory} />}
    </View>
    {data.account && <Row label="Manage plans" icon="list" onPress={data.account.plans} />}
    {calendar?.value?.zone && <Copy muted variant="note">Calendar dates follow {calendar.value.zone.replace(/_/g, ' ')}.</Copy>}
  </Screen>;
}

const periods = ['any', 'morning', 'afternoon', 'evening', 'exact'] as const;
/** Where an exact time starts from each period, in minutes after midnight. */
const anchors = { any: 420, morning: 420, afternoon: 750, evening: 1080 };
const lastMinute = 1425;

function TimeOfDay({ j, time, setTime }: { j: Journey; time: ScheduleTime; setTime(next: ScheduleTime): void }) {
  const minute = time.kind === 'exact' ? minuteOf(time.at) : anchors[time.kind];
  const nudge = (delta: number) => setTime({ kind: 'exact', at: atOf(Math.min(lastMinute, Math.max(0, minute + delta))) });
  return <View style={s.stack}>
    <Copy variant="label">Time · optional</Copy>
    <View style={s.wrap}>
      {periods.map(kind => <Choice key={kind} label={kind === 'exact' ? 'Exact time' : timeText({ kind })}
        selected={time.kind === kind} onPress={() => setTime(kind === 'exact' ? { kind, at: atOf(minute) } : { kind })} />)}
    </View>
    {time.kind === 'exact' && <>
      <Well tint>
        <View style={s.pair}>
          <CircleButton icon="minus" label="15 minutes earlier" onPress={() => nudge(-15)} disabled={minute <= 0} />
          <View style={[s.fill, s.center]}><Copy variant="title" center live>{timeText(time)}</Copy></View>
          <CircleButton icon="plus" label="15 minutes later" onPress={() => nudge(15)} disabled={minute >= lastMinute} />
        </View>
      </Well>
      <View style={j.large ? s.stack : s.pair}>
        <Action slim tint stretch label="1 hour earlier" onPress={() => nudge(-60)} disabled={minute <= 0} />
        <Action slim tint stretch label="1 hour later" onPress={() => nudge(60)} disabled={minute >= lastMinute} />
      </View>
    </>}
  </View>;
}

export function Reschedule({ j }: { j: Journey }) {
  const calendar = j.data.schedule;
  const schedule = calendar?.value;
  const today = schedule?.today ?? civil();
  const from = j.route.date ?? today;
  const [dest, setDest] = useState(() => Array.from({ length: 7 }, (_, n) => shift(from, n + 1))
    .find(d => !schedule?.days.some(v => v.date === d && v.status !== 'skipped')) ?? shift(from, 1));
  const [choice, choose] = useState<ScheduleConflictChoice>();
  const [time, setTime] = useState<ScheduleTime>(() => schedule?.days.find(d => d.date === from)?.time ?? { kind: 'any' });
  const [submitted, sent] = useState<{ date: string; time: ScheduleTime }>();
  const kept = j.data.paused?.sets.length ?? 0;
  const row = schedule?.days.find(d => d.date === dest);
  const occupied = row?.status === 'planned';
  const shifting = occupied && choice === 'shift';
  const following = schedule?.days.filter(d => d.status === 'planned' && d.date >= dest && d.date !== from).slice(0, 3);
  const weekday = (date: string) => dayText(date, { weekday: 'short', month: 'short', day: 'numeric' });
  const changed = schedule?.days.some(d => d.date === dest && d.movedFrom === from);
  useEffect(() => {
    if (submitted && changed && !calendar?.busy && !calendar?.problem) {
      const at = calendar?.times && submitted.time.kind !== 'any' ? ' · ' + timeText(submitted.time) : '';
      j.notify('Moved to ' + dayText(submitted.date, { weekday: 'long', month: 'short', day: 'numeric' }) + at + '.');
      j.go('week', { date: submitted.date });
    }
  }, [submitted, changed, calendar?.busy, calendar?.problem]);
  const blocked = !calendar || calendar.busy || dest === from || dest < today || row?.status === 'done' || occupied && !choice;
  return <Screen title="Reschedule" kicker="Move a workout" onBack={j.back}
    // A failed move keeps its Retry beside the action it repeats.
    footer={<>{calendar?.problem && <Notice issue={calendar.problem} />}<Action label={calendar?.busy ? 'Moving…' : shifting ? 'Move and shift future workouts' : 'Move workout'} disabled={blocked} onPress={() => {
      sent({ date: dest, time });
      calendar?.change({ kind: 'move', fromDate: from, toDate: dest, ...(occupied && choice ? { onConflict: choice } : {}) }, time);
    }} /><Link label="Keep original day" onPress={j.back} disabled={calendar?.busy} /></>}>
    <Copy>Choose a new day for {dayText(from, { weekday: 'long' })}’s workout.</Copy>
    <Days j={j} selected={dest} exclude={from} select={d => { choose(undefined); setDest(d); sent(undefined); }} />
    <Well tint>
      <Copy variant="label">New date</Copy>
      <Copy variant="heading" live>{dayText(dest)}</Copy>
      {occupied && <>
        <Copy>{row.planName} is already on this day. What should happen to it?</Copy>
        <Choice label="Swap the two days" selected={choice === 'swap'} onPress={() => choose('swap')} />
        <Choice label="Shift this and all later workouts" selected={choice === 'shift'} onPress={() => choose('shift')} />
        {shifting && <View style={s.close}>
          <Copy live>Every planned workout from {weekday(dest)} onward moves one day later, including future weeks. Skipped days stay put.</Copy>
          {following?.map(d => <Copy variant="note" key={d.date}>{weekday(d.date)} → {weekday(shift(d.date, 1))}</Copy>)}
        </View>}
        {choice === 'swap' && <Copy live>Only {weekday(from)} and {weekday(dest)} will switch.</Copy>}
      </>}
      {row?.status === 'done' && <Copy>Choose a day without a completed workout.</Copy>}
    </Well>
    {calendar?.times && <TimeOfDay j={j} time={time} setTime={setTime} />}
    {kept > 0 && <Copy variant="note">Your {kept} logged {kept === 1 ? 'set stays' : 'sets stay'} saved. Resume from Today whenever you’re ready.</Copy>}
  </Screen>;
}
