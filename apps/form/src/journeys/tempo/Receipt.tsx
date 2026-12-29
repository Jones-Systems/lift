import React, { useMemo, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { civil, dayText } from '../dates';
import type { Journey } from '../model';
import type { JourneyPort } from '../port';
import { count, duration, recap, setText, weightText, type Workout } from '../progress/records';
import { Celebrate, CelebrateLine } from './Celebrate';
import { CelebrateCrew } from './CelebrateCrew';
import { CelebrateFeel } from './CelebrateFeel';
import { CelebrateNext, CelebrateWeek } from './CelebrateWeek';
import { Credit } from './Credit';
import { OnDeep, OnLight } from './Ground';
import { EverySet } from './HistoryEntry';
import { Icon } from './Icon';
import { Arrive, Pop, Squeeze, useCount } from './motion';
import { bigNumber } from './progress.tokens';
import { r, show } from './receipt.tokens';
import { useStage } from './stage';
import { bestsBySession, minutesOf, useRows } from './stats';
import { color, s } from './tokens';
import { Action, CircleButton, Page, T, useLayout } from './ui';

type Finished = NonNullable<JourneyPort['receipt']>;

function Lifted({ value, unit }: { value: number; unit: string }) {
  const { width, scale } = useLayout();
  const shown = useCount(value);
  const text = weightText(value);
  return <View testID="recap-lifted" accessible accessibilityLabel={`${text} ${unit}`} style={r.lifted}>
    <T kind="giant" style={[s.tabular, bigNumber(text, width - 64, scale)]}>{shown === value ? text : weightText(Math.round(shown))}</T>
    <T kind="sub">{unit}</T>
  </View>;
}

/** The first screen after finishing: the light comes up once, the total arrives, and the week shows this one done. */
function Celebration({ j, receipt }: { j: Journey; receipt: Finished }) {
  const { row, unit, records, top, first } = recap(j.data, receipt);
  const { rows } = useRows(j);
  const { height } = useWindowDimensions();
  const earlier = rows.filter(item => item.session.id !== receipt.id);
  const biggest = earlier.length > 0 && row.lifted > Math.max(...earlier.map(item => item.lifted));
  const full = receipt.routine.moves.every(move => receipt.sets.filter(set => set.key === move.key).length >= move.sets);
  const minutes = minutesOf(row), time = minutes === null ? null : count(minutes, 'minute');
  const before = earlier.filter(item => item.session.routine.id === receipt.routine.id)
    .reduce<(typeof rows)[number] | null>((last, item) => last && last.session.startedAt > item.session.startedAt ? last : item, null);
  const more = before && row.lifted > before.lifted ? Math.round(row.lifted) - Math.round(before.lifted) : 0;
  const facts = [row.lifted > 0 && count(receipt.sets.length, 'set'), time].filter(Boolean).join(' · ');
  const lines: { key: string; text: string; better?: boolean; label?: string }[] = [
    ...records.slice(0, 3).map(mark => ({ key: mark.name + mark.basis, label: `Personal record, ${mark.name}, ${setText(mark)}`, better: true, text: `New best: ${mark.name}, ${setText(mark)}` })),
    ...(!records.length && biggest ? [{ key: 'biggest', better: true, text: 'Your most weight in one workout' }] : []),
    ...(more > 0 ? [{ key: 'more', better: true, text: `${weightText(more)} ${unit} more than last time` }] : []),
    ...(!records.length && top ? [{ key: 'top', text: first ? `First saved workout · ${top.name} · ${setText(top)}` : `Best set: ${top.name}, ${setText(top)}` }] : []),
  ].slice(0, 3);
  return <View style={r.hero}>
    <Celebrate />
    <T kind="title" testID="heading" accessibilityRole="header">{full ? `${receipt.routine.name} is done` : 'Your workout is saved'}</T>
    <Lifted value={row.lifted > 0 ? row.lifted : receipt.sets.length} unit={row.lifted > 0 ? unit + ' lifted' : receipt.sets.length === 1 ? 'set done' : 'sets done'} />
    <T kind="label" style={s.soft}>{facts}</T>
    {lines.length > 0 && <View style={[r.lines, height < show.short && r.linesShort]}>{lines.map(({ key, text, ...line }, i) => <CelebrateLine key={key} index={i} {...line}>{text}</CelebrateLine>)}</View>}
    <CelebrateWeek j={j} />
  </View>;
}

/** What was done, set by set, and its pace beside the last time. Quiet detail for people who want it. */
function Details({ j, receipt }: { j: Journey; receipt: Finished }) {
  const { row, unit, pace, lastPace } = recap(j.data, receipt);
  const { rows } = useRows(j);
  const bests = useMemo(() => bestsBySession(rows).get(receipt.id), [receipt.id, rows]);
  const per = (seconds: number) => duration(Math.max(1, Math.round(seconds))) + ' per set';
  if (pace === null && !j.data.sample) return null;
  return <View style={r.block}>
    <T kind="sub" accessibilityRole="header">More about this workout</T>
    {j.data.sample && <Sets row={row} unit={unit} bests={bests} />}
    {pace !== null && <View style={r.numbers}>
      <T kind="detail" style={s.muted}>{'Pace · ' + per(pace) + ', rests included'}</T>
      {lastPace !== null && <T kind="detail" style={s.muted}>{'Last time · ' + per(lastPace)}</T>}
    </View>}
  </View>;
}
function Sets({ row, unit, bests }: { row: Workout; unit: 'lb' | 'kg'; bests?: Set<string> }) {
  const [open, setOpen] = useState(false);
  return <>
    <Squeeze accessibilityRole="button" accessibilityLabel="View workout" accessibilityHint="Shows every set here." accessibilityState={{ expanded: open }} aria-expanded={open}
      onPress={() => setOpen(!open)} style={r.fold}>
      <T kind="label" style={s.accent}>View workout</T>
      <Pop mark={open}><Icon name={open ? 'up' : 'down'} size={20} tint={color.action} /></Pop>
    </Squeeze>
    {open && <View style={r.sets}><EverySet row={row} unit={unit} bests={bests} /></View>}
  </>;
}

export function Receipt({ j }: { j: Journey }) {
  const stage = useStage();
  const { receipt, schedule } = j.data;
  if (!receipt?.completedAt) return <Page id="tempo-receipt">
    <T kind="page" accessibilityRole="header" style={s.top24}>No workout to display</T>
    <Action style={s.top24} label="Return to Today" onPress={j.home} />
  </Page>;
  const calendar = schedule?.value;
  const day = civil(receipt.completedAt, calendar?.zone);
  // A second workout on the same day adds minutes, not another day for the crew.
  const counted = (j.week.days.find(item => item.iso === day)?.sessions.length ?? 1) < 2;
  return <OnLight><Page id="tempo-receipt" flush footer={<View style={r.foot}>
    {j.data.sample ? <Action testID="primary" icon="history" label="See it in History" onPress={() => stage.history(receipt.id)} />
      : <Action testID="primary" label="View workout" onPress={() => j.go('detail', { session: receipt })} />}
    <Action kind="link" label="Done" onPress={j.home} />
  </View>}>
    <OnDeep>
      <View style={r.top}>
        <T kind="label" style={[s.shrink, s.soft]}>{dayText(day)}</T>
        <CircleButton label="Return to Today" icon="close" onPress={j.home} />
      </View>
      <Celebration j={j} receipt={receipt} />
    </OnDeep>
    <Arrive from="below" style={r.panel}>
      {j.data.sample ? <CelebrateFeel session={receipt.id} />
        : receipt.sets.length > 0 && <Action label="How did it feel?" kind="secondary" onPress={() => j.go('reflection', { session: receipt })} />}
      <CelebrateCrew j={j} counted={counted} />
      <CelebrateNext j={j} />
      <Details j={j} receipt={receipt} />
      {j.data.moreHistory && <Action label="Load earlier workouts" kind="link" style={r.earlier} onPress={j.data.moreHistory} />}
      <Credit />
    </Arrive>
  </Page></OnLight>;
}
