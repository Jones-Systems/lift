import React from 'react';
import { Pressable, View } from 'react-native';
import { civil, clockText, dayText, elapsed, shift } from '../dates';
import type { Day, Journey } from '../model';
import type { Routine, Session } from '../port';
import { count, recap, setText, weightText } from '../progress/records';
import { Brand, Button, Copy, Footer, Round, Row, Scroll, Symbol, useHarbor, waitReason, type SymbolName } from './controls';
import { Hero } from './Scenery';
import { color, s, size } from './tokens';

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
  return words + (name.trim() ? ',\n' + name.trim() : '') + '.';
}

function dayDescription(day: Day, hasSchedule: boolean) {
  const status = day.done ? 'Completed' : day.skipped ? 'Skipped' : day.planned ? 'Planned'
    : hasSchedule ? 'No session scheduled' : 'Schedule unavailable';
  return [dayText(day.iso), day.today ? 'Today' : '', status, day.planName].filter(Boolean).join(', ');
}

function Dates({ j }: { j: Journey }) {
  const { large, contentWidth, fontScale } = useHarbor();
  if (large || contentWidth < size.daysWidth || fontScale > size.scaleUp) return null;
  return <View testID={j.route.page === 'receipt' ? 'recap-days' : 'today-days'} style={s.days}>
    {j.week.days.map(day => <Pressable accessibilityRole="button" key={day.iso}
      accessibilityLabel={dayDescription(day, !!j.data.schedule?.value)}
      onPress={() => j.go('week', { date: day.iso })} style={({ pressed }) => [s.day, pressed && s.press]}>
      <Copy face="day" style={s.muted}>{day.name.slice(0, 1)}</Copy>
      <View style={[s.date, day.done ? s.done : day.today ? s.today : day.planned && day.iso > dateToday(j) && s.planned]}>
        {day.done ? <Symbol name="check" tint={color.white} width={size.small} />
          : <Copy face="detail" style={!day.today && s.muted}>{day.day}</Copy>}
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
  const { wide } = useHarbor();
  return <View style={[s.week, wide && s.weekWide]}>
    <Pressable accessibilityRole="button" accessibilityLabel="This week" accessibilityValue={{ text: weekSummary(j) }}
      onPress={() => j.go('week')} style={({ pressed }) => [s.weekTitle, pressed && s.press]}>
      <Copy face="action">This week</Copy>
      <View style={s.line}>
        <Copy face="detail" style={s.muted}>{weekSummary(j)}</Copy>
        <Symbol name="next" tint={color.muted} width={size.small} />
      </View>
    </Pressable>
    <Dates j={j} />
  </View>;
}

function Fact({ icon, label }: { icon: SymbolName; label: string }) {
  return <View style={[s.line, s.shrink]}>
    <Symbol name={icon} width={size.small} tint={color.muted} />
    <Copy face="detail" style={s.muted}>{label}</Copy>
  </View>;
}

export function Facts({ plan }: { plan: Routine }) {
  const { large, contentWidth } = useHarbor();
  const gear = [...new Set(plan.moves.map(m => m.equipment).filter(Boolean))];
  const dumbbells = gear.some(value => /dumbbell/i.test(value));
  const equipment = dumbbells ? 'Dumbbells' : gear.includes('Bodyweight') ? 'Bodyweight' : gear[0];
  return <View style={[s.facts, (large || contentWidth < size.compact) && s.factsStack]}>
    <Fact icon="time" label={plan.minutes + ' min'} />
    <Fact icon="list" label={plan.moves.length + (plan.moves.length === 1 ? ' movement' : ' movements')} />
    {equipment && <Fact icon={dumbbells ? 'weight' : 'body'} label={equipment} />}
  </View>;
}

function TodayPlan({ j, plan, paused }: { j: Journey; plan: Routine; paused: Session | null }) {
  const { wide } = useHarbor();
  const { sample, historyLoading } = j.data;
  const waiting = waitReason(j) ?? (historyLoading ? 'Checking your workout history.'
    : !plan.moves.length ? 'No movements in this workout. Check your plan.' : undefined);
  const undo = sample?.undoToday;
  const count = paused?.sets.length;
  return <>
    <Pressable accessibilityLabel="Preview" accessibilityHint={'Review ' + plan.name} accessibilityRole="button"
      onPress={() => j.go('preview')} style={({ pressed }) => [s.preview, pressed && s.press]}>
      <Copy face="title">{plan.name}</Copy>
      <View style={s.line}>
        <Copy face="detail" style={s.actionText}>Preview</Copy>
        <Symbol name="next" tint={color.action} width={size.small} />
      </View>
    </Pressable>
    {paused ? <Copy style={[s.after, s.muted]}>{count} {count === 1 ? 'set' : 'sets'} logged · Started {dayText(civil(paused.startedAt,
      j.data.schedule?.value?.zone), { month: 'short', day: 'numeric' })}</Copy> : <Facts plan={plan} />}
    <Button testID="today-start" style={[s.start, wide && s.startWide]} icon="play"
      label={paused ? 'Resume workout' : 'Start workout'} onPress={j.begin} reason={waiting} />
    {!paused && (sample || j.beginBlock) && plan.minutes > 5 && plan.moves.length > 0 && <Button kind="link" icon="progress" style={s.shortcut}
      label={sample ? 'Shorten to 5 min' : 'Try a 5 min block'} onPress={() => j.go('shorten')} reason={waitReason(j)} />}
    {!paused && undo && <>
      <Copy face="detail" accessibilityLiveRegion="polite" style={[s.center, s.muted]}>Plan updated for today.</Copy>
      <Button kind="link" icon="undo" style={s.shortcut} label="Undo today’s changes"
        onPress={undo} reason={waitReason(j)} />
    </>}
  </>;
}

export function Today({ j }: { j: Journey }) {
  const { name, paused, active, account } = j.data;
  const resumable = paused ?? active;
  const plan = resumable?.routine ?? j.data.plan;
  return <Scroll testID="harbor-today">
    <Hero testID="today" heading={withName(greeting(j), name)} quiet={j.quiet} inset={name.trim().length > size.longName}
      header={<>
        <View style={s.fill}><Brand><Copy face="detail" style={s.muted}>{dayText(dateToday(j))}</Copy></Brand></View>
        <Round icon="person" label="Settings" onPress={() => j.go('settings')} />
      </>}>
      {plan ? <TodayPlan j={j} plan={plan} paused={resumable} /> : <View style={s.group}>
        <Copy face="title">Your first plan</Copy>
        <Copy style={s.muted}>Choose a plan to see your next workout here.</Copy>
        <Button label="Create a plan" onPress={account?.createFirst ?? account?.plans ?? (() => j.go('setup'))}
          reason={waitReason(j)} />
      </View>}
      <Week j={j} />
    </Hero>
  </Scroll>;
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
  const stacked = large || contentWidth < size.compact || time >= 3600;
  return <View testID="recap-stats" style={[s.stats, stacked && s.statsStack]}>
    {stats.map(([value, label]) => <View key={label} accessible accessibilityLabel={label + ', ' + value}
      style={[s.stat, stacked && s.statStack]}>
      <Copy face="number">{value}</Copy>
      <Copy face="detail" style={s.muted}>{label}</Copy>
    </View>)}
  </View>;
}

/** The finish moment: what was lifted and what it meant, quietly, from saved sets only. */
function Milestone({ j, receipt }: { j: Journey; receipt: Session }) {
  const facts = recap(j.data, receipt);
  const { row, unit, records, top, first } = facts;
  const record = records[0];
  const { target, completed } = j.week;
  const lines = [
    record ? `New best · ${record.name} · ${setText(record)}` : top ? `Heaviest set · ${top.name} · ${setText(top)}` : undefined,
    first ? 'Your first saved workout. Next time, Form shows how it compares.'
      : target > 0 && completed >= target ? 'Every planned day this week is done.' : undefined,
  ].filter((line): line is string => !!line);
  return <View testID="recap-milestone" accessible style={s.milestone}>
    <View style={s.sunMark}><Symbol name="today" tint={color.action} /></View>
    <View style={[s.fill, s.compactStack]}>
      <Copy face="large">{row.lifted > 0 ? `You lifted ${weightText(row.lifted)}\u00a0${unit}` : `${count(receipt.sets.length, 'set')} saved`}</Copy>
      {lines.map(line => <Copy key={line} face="small">{line}</Copy>)}
    </View>
  </View>;
}

export function Receipt({ j }: { j: Journey }) {
  const { receipt, name } = j.data;
  const { wide } = useHarbor();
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
      <Hero testID="recap" finished quiet={j.quiet} heading={withName('Well done', name)} inset={name.trim().length > size.longName}
        header={<>
          <View style={s.fill}><Brand><Symbol name="check" width={size.small} />
            <Copy face="detail">{complete ? 'Workout complete' : 'Workout saved'}</Copy></Brand></View>
          <Round icon="close" label="Close receipt" onPress={j.home} />
        </>}>
        <Copy face="title">{receipt.routine.name}</Copy>
        <Stats receipt={receipt} />
        <Milestone j={j} receipt={receipt} />
        <Row label="View workout" icon="list" onPress={() => j.go('detail', { session: receipt })} />
        <Row label="This week" icon="plan" value={weekSummary(j)} onPress={() => j.go('week')} />
        {j.data.account && receipt.sets.length > 0 &&
          <Row label="How did it feel?" icon="progress" onPress={() => j.go('reflection', { session: receipt })} />}
        <View style={wide ? s.receiptDaysWide : s.receiptDays}><Dates j={j} /></View>
      </Hero>
    </Scroll>
    <Footer><Button testID="recap-return" label="Back to Today" onPress={j.home} /></Footer>
  </>;
}
