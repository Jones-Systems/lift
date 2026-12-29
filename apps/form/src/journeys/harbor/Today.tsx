import React from 'react';
import { Pressable, View } from 'react-native';
import { civil, clockText, dayText, elapsed, shift } from '../dates';
import type { Day, Journey } from '../model';
import type { Routine, Session } from '../port';
import { count, recap, setText, weightText } from '../progress/records';
import { Brand, Button, Copy, Edge, Footer, Round, Row, Scroll, Symbol, Top, useHarbor, waitReason, type SymbolName } from './controls';
import { target } from './Fields';
import { useTone } from './tone';
import { s, size } from './tokens';
import { s as d } from './today.tokens';

export function dateToday(j: Journey) {
  return j.data.schedule?.value?.today ?? civil();
}

function greeting(j: Journey) {
  const { history, schedule, historyLoading } = j.data;
  const previous = history.find(session => session.completedAt && session.sets.length)?.completedAt;
  if (!historyLoading && previous && civil(previous, schedule?.value?.zone) <= shift(dateToday(j), -7)) return 'Welcome back';
  const hour = new Date().getHours();
  return hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
}

function withName(words: string, name: string) {
  return words + (name.trim() ? ', ' + name.trim() : '') + '.';
}

function dayDescription(day: Day, hasSchedule: boolean) {
  const status = day.done ? 'Completed' : day.skipped ? 'Skipped' : day.planned ? 'Planned'
    : hasSchedule ? 'No session scheduled' : 'Schedule unavailable';
  return [dayText(day.iso), day.today ? 'Today' : '', status, day.planName].filter(Boolean).join(', ');
}

function Dates({ j }: { j: Journey }) {
  const { large, contentWidth, fontScale } = useHarbor();
  const tone = useTone();
  if (large || contentWidth < size.daysWidth || fontScale > size.scaleUp) return null;
  return <View testID={j.route.page === 'receipt' ? 'recap-days' : 'today-days'} style={s.days}>
    {j.week.days.map(day => <Pressable accessibilityRole="button" key={day.iso}
      accessibilityLabel={dayDescription(day, !!j.data.schedule?.value)}
      onPress={() => j.go('week', { date: day.iso })} style={({ pressed }) => [s.day, pressed && s.press]}>
      <Copy face="day" quiet>{day.name.slice(0, 1)}</Copy>
      <View style={[s.date, day.done ? { backgroundColor: tone.action } : day.today ? [s.today, { borderColor: tone.ink }]
        : day.planned && day.iso > dateToday(j) && [s.planned, { borderColor: tone.border }]]}>
        {day.done ? <Symbol name="check" tint={tone.onAction} width={size.small} />
          : <Copy face="detail" quiet={!day.today}>{day.day}</Copy>}
      </View>
    </Pressable>)}
  </View>;
}

function weekSummary({ data, week: { target, completed } }: Journey) {
  if (data.historyLoading && !data.schedule?.value && !completed) return 'Checking history…';
  if (!data.schedule?.value && !completed && data.problem) return 'Review history';
  const showTarget = target > 0 && target >= completed;
  const count = showTarget ? completed + ' of ' + target : String(completed);
  return count + ((showTarget ? target : completed) === 1 ? ' day' : ' days');
}

function Week({ j }: { j: Journey }) {
  const tone = useTone();
  return <View style={[d.week, { borderTopColor: tone.line }]}>
    <Pressable accessibilityRole="button" accessibilityLabel="This week" accessibilityValue={{ text: weekSummary(j) }}
      onPress={() => j.go('week')} style={({ pressed }) => [s.weekTitle, pressed && s.press]}>
      <Copy face="action">This week</Copy>
      <View style={s.line}>
        <Copy face="detail" quiet>{weekSummary(j)}</Copy>
        <Symbol name="next" tint={tone.muted} width={size.small} />
      </View>
    </Pressable>
    <Dates j={j} />
  </View>;
}

function Fact({ icon, label }: { icon: SymbolName; label: string }) {
  return <View style={[s.line, s.shrink]}>
    <Symbol name={icon} width={size.small} tint={useTone().muted} />
    <Copy face="detail" quiet>{label}</Copy>
  </View>;
}

export function Facts({ plan }: { plan: Routine }) {
  const { large } = useHarbor();
  const gear = [...new Set(plan.moves.map(m => m.equipment).filter(Boolean))];
  const dumbbells = gear.some(value => /dumbbell/i.test(value));
  const equipment = dumbbells ? 'Dumbbells' : gear.includes('Bodyweight') ? 'Bodyweight' : gear[0];
  return <View style={[s.facts, large && s.factsStack]}>
    <Fact icon="time" label={plan.minutes + ' min'} />
    <Fact icon="list" label={plan.moves.length + (plan.moves.length === 1 ? ' movement' : ' movements')} />
    {equipment && <Fact icon={dumbbells ? 'weight' : 'body'} label={equipment} />}
  </View>;
}

const empty = { moves: [] } as unknown as Routine;
function startReason(j: Journey, plan: Routine) {
  const { historyLoading } = j.data;
  return waitReason(j) ?? (historyLoading ? 'Checking your workout history.'
    : !plan.moves.length ? 'No movements in this workout. Check your plan.' : undefined);
}

/** The workout by name, how long it takes and every movement in it, before anything starts. */
function TodayPlan({ j, plan, paused }: { j: Journey; plan: Routine; paused: Session | null }) {
  const { sample } = j.data;
  const tone = useTone();
  const { large } = useHarbor();
  const undo = sample?.undoToday;
  const count = paused?.sets.length;
  const { unit } = j.data.prefs;
  return <View style={s.stack}>
    <Pressable accessibilityLabel="Preview" accessibilityHint={'Review ' + plan.name} accessibilityRole="button"
      onPress={() => j.go('preview')} style={({ pressed }) => [d.name, pressed && s.press]}>
      <Copy face="greeting" style={s.fill}>{plan.name}</Copy>
      <Symbol name="next" tint={tone.muted} />
    </Pressable>
    {paused ? <Copy quiet>{count} {count === 1 ? 'set' : 'sets'} logged · Started {dayText(civil(paused.startedAt,
      j.data.schedule?.value?.zone), { month: 'short', day: 'numeric' })}</Copy> : <Facts plan={plan} />}
    <View style={d.moves}>{plan.moves.map(move => {
      const done = paused?.sets.filter(set => set.key === move.key).length ?? 0;
      return <Pressable key={move.key} accessibilityRole="button" accessibilityHint="Open the movement guide."
        onPress={() => j.go('guide', { guide: move })}
        style={({ pressed }) => [d.move, large && d.moveLarge, { borderTopColor: tone.line }, pressed && s.press]}>
        <Copy face="label" style={!large && s.fill}>{move.name}</Copy>
        <Copy face="small" quiet>{paused ? done + ' of ' + move.sets : move.sets + ' × ' + target({ ...move, kg: null }, unit)}</Copy>
      </Pressable>;
    })}</View>
    {!paused && undo ? <View style={s.between}>
      <Copy face="detail" accessibilityLiveRegion="polite" quiet>Plan updated for today.</Copy>
      <Button kind="link" icon="undo" label="Undo today’s changes" onPress={undo} reason={waitReason(j)} />
    </View> : null}
  </View>;
}

export function Today({ j }: { j: Journey }) {
  const { name, paused, active, account, sample } = j.data;
  const tone = useTone();
  const resumable = paused ?? active;
  const saved = resumable ? undefined : j.data.history.find(session => session.completedAt && session.sets.length
    && civil(session.completedAt, j.data.schedule?.value?.zone) === dateToday(j));
  const plan = resumable?.routine ?? j.data.plan;
  const waiting = startReason(j, plan ?? empty);
  return <>
    <Scroll testID="harbor-today">
      <Top />
      <View style={[s.inset, s.group]}>
        <View style={s.topBar}>
          <View style={s.fill}><Brand><Copy face="detail" quiet>{dayText(dateToday(j))}</Copy></Brand></View>
          <Round icon="person" label="Settings" onPress={() => j.go('settings')} />
        </View>
        {saved && <Pressable accessibilityRole="button" accessibilityLabel={saved.routine.name + ' saved today'} accessibilityHint="View this workout."
          onPress={() => j.go('detail', { session: saved })} style={({ pressed }) => [d.saved, { backgroundColor: tone.surface }, pressed && s.press]}>
          <Symbol name="check" width={size.small} tint={tone.action} />
          <Copy face="label" style={s.fill}>{saved.routine.name} saved today</Copy>
          <Symbol name="next" width={size.small} tint={tone.muted} />
        </Pressable>}
        <View style={d.top}>
          <Copy testID="today-greeting" quiet>{withName(greeting(j), name)}</Copy>
          {plan ? <TodayPlan j={j} plan={plan} paused={resumable} /> : <View style={s.group}>
            <Copy face="greeting">Your first plan</Copy>
            <Copy quiet>Choose a plan to see your next workout here.</Copy>
          </View>}
        </View>
        <Week j={j} />
      </View>
    </Scroll>
    <View style={d.start}>
      <Edge />
      {plan ? <>
        <Button testID="today-start" icon="play" label={resumable ? 'Resume workout' : 'Start workout'} onPress={j.begin} reason={waiting} />
        {!resumable && (sample || j.beginBlock) && plan.minutes > 5 && plan.moves.length > 0 && <Button kind="link" icon="time"
          label={sample ? 'Shorten to 5 min' : 'Try a 5 min block'} onPress={() => j.go('shorten')} reason={waitReason(j)} />}
      </> : <Button label="Create a plan" onPress={account?.createFirst ?? account?.plans ?? (() => j.go('setup'))} reason={waitReason(j)} />}
    </View>
  </>;
}

function Stats({ receipt }: { receipt: Session }) {
  const { large, contentWidth } = useHarbor();
  const time = elapsed(receipt);
  const movements = new Set(receipt.sets.map(set => set.key)).size;
  const stats = [
    [Number.isFinite(time) ? clockText(time) : '—', 'Elapsed'],
    [movements, movements === 1 ? 'Movement' : 'Movements'],
    [receipt.sets.length, receipt.sets.length === 1 ? 'Set logged' : 'Sets logged'],
  ];
  const stacked = large || contentWidth < size.fieldWidth || time >= 3600;
  return <View testID="recap-stats" style={[s.stats, stacked && s.statsStack]}>
    {stats.map(([value, label]) => <View key={label} accessible accessibilityLabel={label + ', ' + value}
      style={[s.stat, stacked && s.statStack]}>
      <Copy face="number">{value}</Copy>
      <Copy face="detail" quiet>{label}</Copy>
    </View>)}
  </View>;
}

/** The finish moment: what was lifted and what it meant, quietly, from saved sets only. */
function Milestone({ j, receipt }: { j: Journey; receipt: Session }) {
  const tone = useTone();
  const facts = recap(j.data, receipt);
  const { row, unit, records, top, first } = facts;
  const record = records[0];
  const { target, completed } = j.week;
  const lines = [
    record ? `New best · ${record.name} · ${setText(record)}` : top ? `Heaviest set · ${top.name} · ${setText(top)}` : undefined,
    first ? 'Your first saved workout. Next time, Form shows how it compares.'
      : target > 0 && completed >= target ? 'Every planned day this week is done.' : undefined,
  ].filter((line): line is string => !!line);
  return <View testID="recap-milestone" accessible style={[d.lifted, { borderTopColor: tone.line }]}>
      <Copy face="cue">{row.lifted > 0 ? `You lifted ${weightText(row.lifted)}\u00a0${unit}` : `${count(receipt.sets.length, 'set')} saved`}</Copy>
      {lines.map(line => <Copy key={line} quiet>{line}</Copy>)}
  </View>;
}

export function Receipt({ j }: { j: Journey }) {
  const { receipt, name } = j.data;
  if (!receipt?.completedAt) return <Scroll safe>
    <View style={[s.inset, s.group]}>
      <Brand />
      <Copy face="title" accessibilityRole="header">Checking your workout</Copy>
      <Copy>Open your history to see confirmed sessions.</Copy>
      <Button label="Back to Today" onPress={j.home} reason={waitReason(j)} />
    </View>
  </Scroll>;
  const complete = receipt.routine.moves.every(move => receipt.sets.filter(set => set.key === move.key).length >= move.sets);
  return <>
    <Scroll testID="harbor-receipt">
      <Top />
      <View style={[s.inset, s.stack]}>
        <View style={s.topBar}>
          <View style={s.fill}><Brand><Symbol name="check" width={size.small} />
            <Copy face="detail">{complete ? 'Workout complete' : 'Workout saved'}</Copy></Brand></View>
          <Round icon="close" label="Close receipt" onPress={j.home} />
        </View>
        <View style={d.recap}>
          <Copy quiet>{receipt.routine.name}</Copy>
          <Copy face="greeting" accessibilityRole="header">{withName('Well done', name)}</Copy>
        </View>
        <Stats receipt={receipt} />
        <Milestone j={j} receipt={receipt} />
        <View>
          <Row label="View workout" icon="list" onPress={() => j.go('detail', { session: receipt })} />
          <Row label="This week" icon="plan" value={weekSummary(j)} onPress={() => j.go('week')} />
          {j.data.account && receipt.sets.length > 0 &&
            <Row label="How did it feel?" icon="progress" onPress={() => j.go('reflection', { session: receipt })} />}
        </View>
        <Dates j={j} />
      </View>
    </Scroll>
    <Footer><Button testID="recap-return" label="Back to Today" onPress={j.home} /></Footer>
  </>;
}
