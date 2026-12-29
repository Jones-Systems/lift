import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import type { ScheduleConflictChoice, ScheduleTime } from '../../api/domain';
import { atOf, civil, dayText, makeWeek, minuteOf, monday, shift, timeText } from '../dates';
import type { Day, Journey } from '../model';
import type { Calendar } from '../port';
import { count } from '../progress/records';
import { Icon, type SymbolName } from './Icon';
import { Arrive, Pull, Squeeze } from './motion';
import { color, s } from './tokens';
import { weekKit as k, weekMove as m } from './today.tokens';
import { chosenState } from './todayBand';
import { Quiet } from './todayHero';
import { Action, CircleButton, Page, T } from './ui';
import { dayNumber, WeekLine, weekTitle, WeekTurner } from './WeekBand';

const horizon = 28;

/** Where the workout is now and where it goes, in the same words as the week above. */
function Route({ from, to }: { from: string; to: string }) {
  const parts = { weekday: 'short', month: 'short', day: 'numeric' } as const;
  return <View style={k.route} accessible accessibilityLiveRegion="polite" accessibilityLabel={`From ${dayText(from)} to ${dayText(to)}`}>
    <View>
      <T kind="small" style={s.muted}>From</T>
      <T kind="value" style={s.muted}>{dayText(from, parts)}</T>
    </View>
    <Icon name="next" size={24} tint={color.muted} />
    <Arrive key={to} from="left">
      <T kind="small" style={s.muted}>To</T>
      <T kind="value">{dayText(to, parts)}</T>
    </Arrive>
  </View>;
}

const periods = ['any', 'morning', 'afternoon', 'evening', 'exact'] as const;
/** Where an exact time starts from each period, in minutes after midnight. */
const anchors = { any: 420, morning: 420, afternoon: 750, evening: 1080 };
const lastMinute = 1425;

function Step({ label, icon, off, onPress }: { label: string; icon: SymbolName; off: boolean; onPress(): void }) {
  return <Squeeze accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: off }} aria-disabled={off} onPress={() => { if (!off) onPress(); }} style={k.step}>
    <Icon name={icon} tint={off ? color.muted : color.ink} />
  </Squeeze>;
}
function Chip({ label, on, onPress }: { label: string; on?: boolean; onPress(): void }) {
  return <Squeeze accessibilityRole="button" accessibilityLabel={label} {...(on === undefined ? {} : chosenState(on))} onPress={onPress} style={[k.chip, on && k.chipOn]}>
    <T kind="label" style={on ? s.white : null}>{label}</T>
  </Squeeze>;
}
function TimeOfDay({ time, setTime }: { time: ScheduleTime; setTime(next: ScheduleTime): void }) {
  const minute = time.kind === 'exact' ? minuteOf(time.at) : anchors[time.kind];
  const nudge = (delta: number) => setTime({ kind: 'exact', at: atOf(Math.min(lastMinute, Math.max(0, minute + delta))) });
  return <View style={k.section}>
    <T kind="sub" accessibilityRole="header">Time of day</T>
    <View style={k.chips}>
      {periods.map(kind => <Chip key={kind} label={kind === 'exact' ? 'Exact time' : timeText({ kind })} on={time.kind === kind}
        onPress={() => setTime(kind === 'exact' ? { kind, at: atOf(minute) } : { kind })} />)}
    </View>
    {time.kind === 'exact' && <Arrive from="below" style={s.stack}>
      <View style={k.clock}>
        <Step icon="minus" label="15 minutes earlier" off={minute <= 0} onPress={() => nudge(-15)} />
        <T kind="value" accessibilityLiveRegion="polite" style={[s.tabular, s.centered, s.shrink]}>{timeText(time)}</T>
        <Step icon="plus" label="15 minutes later" off={minute >= lastMinute} onPress={() => nudge(15)} />
      </View>
      <View style={k.hours}>
        <Chip label="1 hour earlier" onPress={() => nudge(-60)} />
        <Chip label="1 hour later" onPress={() => nudge(60)} />
      </View>
    </Arrive>}
  </View>;
}

function Option({ label, detail, on, onPress }: { label: string; detail: string; on: boolean; onPress(): void }) {
  return <Squeeze accessibilityRole="button" accessibilityLabel={label} accessibilityHint={detail} {...chosenState(on)} onPress={onPress} style={[k.option, on && k.optionOn]}>
    <View style={[k.radio, on && k.radioOn]}>{on && <Icon name="check" size={14} tint={color.surface} />}</View>
    <View style={s.fill}><T kind="label">{label}</T><T kind="detail" style={s.muted}>{detail}</T></View>
  </Squeeze>;
}

/** Moves one planned workout to another day, and to a time of day. */
export function WeekMove({ j, calendar }: { j: Journey; calendar: Calendar }) {
  const { data } = j;
  const schedule = calendar.value;
  const today = schedule?.today ?? civil();
  const from = j.route.date ?? today;
  const taken = (date: string) => schedule?.days.find(row => row.date === date && row.status !== 'skipped');
  const [dest, setDest] = useState(() => Array.from({ length: 7 }, (_, n) => shift(from, n + 1)).find(date => date >= today && !taken(date)) ?? shift(from, 1));
  const [choice, choose] = useState<ScheduleConflictChoice>();
  const [time, setTime] = useState<ScheduleTime>(() => schedule?.days.find(row => row.date === from)?.time ?? { kind: 'any' });
  const [submitted, sent] = useState<{ date: string; time: ScheduleTime }>();
  const [turned, turning] = useState(0);
  // The selection is seen on the old day first, then travels to the new one.
  const [left, leave] = useState(j.quiet);
  useEffect(() => {
    if (left) return;
    const timer = setTimeout(() => leave(true), m.wait);
    return () => clearTimeout(timer);
  }, [left]);
  const week = makeWeek(data, dest);
  const first = week.days[0].iso, anchor = monday(today);
  const old = week.days.findIndex(day => day.iso === from);
  const held = !left && old >= 0 ? old : week.days.findIndex(day => day.iso === dest);
  const row = schedule?.days.find(item => item.date === dest);
  const occupied = row?.status === 'planned', shifting = occupied && choice === 'shift';
  const following = schedule?.days.filter(item => item.status === 'planned' && item.date >= dest && item.date !== from).slice(0, 2) ?? [];
  const moving = schedule?.days.find(item => item.date === from)?.planName ?? 'This workout';
  const kept = data.paused?.sets.length ?? 0;
  const changed = schedule?.days.some(item => item.date === dest && item.movedFrom === from);
  useEffect(() => {
    if (!submitted || !changed || calendar.busy || calendar.problem) return;
    const when = calendar.times && submitted.time.kind !== 'any' ? ' · ' + timeText(submitted.time) : '';
    j.notify('Moved to ' + dayText(submitted.date, { weekday: 'long', month: 'short', day: 'numeric' }) + when + '.');
    j.go('week', { date: submitted.date });
  }, [submitted, changed, calendar.busy, calendar.problem]);
  const closed = (day: Day) => day.iso === from || day.done || day.iso < today;
  const pick = (date: string) => { choose(undefined); sent(undefined); setDest(date); };
  const turn = (weeks: number) => {
    const { days } = makeWeek(data, shift(first, weeks * 7));
    turning(weeks);
    pick((days.find(day => !closed(day) && !day.planned) ?? days.find(day => !closed(day)) ?? days[0]).iso);
  };
  const blocked = calendar.busy || dest === from || dest < today || row?.status === 'done' || occupied && !choice;
  const reason = calendar.busy || !blocked ? undefined : occupied ? 'Choose what happens to the workout already there.' : 'Choose a day from today on.';
  return <Page id="tempo-reschedule" flush footer={<>
    <Action label={calendar.busy ? 'Moving…' : shifting ? 'Move and shift future workouts' : 'Move workout'} reason={reason} onPress={() => {
      if (blocked) return;
      sent({ date: dest, time });
      calendar.change({ kind: 'move', fromDate: from, toDate: dest, ...(occupied && choice ? { onConflict: choice } : {}) }, time);
    }} />
    <View style={k.foot}><Quiet label="Keep original day" ink={color.action} onPress={j.back} reason={calendar.busy ? 'Moving…' : undefined} /></View>
  </>}>
    <View style={k.bar}>
      <CircleButton icon="back" label="Back" onPress={j.back} />
      <T kind="title" testID="heading" accessibilityRole="header" style={s.shrink}>Pick a new day</T>
    </View>
    <WeekTurner title={weekTitle(first, today)} label={week.label} earlier={first > anchor} later={first < shift(anchor, horizon)} turn={turn} />
    <Pull key={first} direction={turned}>
      <WeekLine days={week.days} today={today} held={held} select={index => pick(week.days[index].iso)} blocked={closed} origin={from} />
    </Pull>
    <View style={k.body}>
      <Route from={from} to={dest} />
      {occupied ? <View style={k.options}>
        <T>{row.planName} is already planned on that day.</T>
        <Option label="Swap the two days" detail={`${dayNumber(from)} and ${dayNumber(dest)} trade places.`} on={choice === 'swap'} onPress={() => choose('swap')} />
        <Option label="Shift this and all later workouts" detail={following.map(item => `${dayNumber(item.date)} to ${dayNumber(shift(item.date, 1))}`).join(', ') + ', and so on.'} on={choice === 'shift'} onPress={() => choose('shift')} />
      </View> : <T style={s.top8}>{moving} moves to {dayText(dest, { weekday: 'long' })}. Your other days stay as they are.</T>}
      {calendar.times && <TimeOfDay time={time} setTime={setTime} />}
      {kept > 0 && <View style={k.kept}><Icon name="check" size={20} tint={color.action} />
        <T style={s.shrink}>Your {count(kept, 'logged set')} {kept === 1 ? 'stays' : 'stay'} saved. Resume from Today whenever you’re ready.</T></View>}
    </View>
  </Page>;
}
