import React, { useMemo, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { civil, dayText } from '../dates';
import type { Journey } from '../model';
import type { JourneyPort } from '../port';
import { count, duration, recap, weightText, type Highlight, type Workout } from '../progress/records';
import { Celebrate, CelebrateLine } from './Celebrate';
import { CelebrateCrew } from './CelebrateCrew';
import { CelebrateFeel } from './CelebrateFeel';
import { CelebrateNext, CelebrateWeek } from './CelebrateWeek';
import { Credit } from './Credit';
import { OnDeep, OnLight } from './Ground';
import { EverySet } from './HistoryEntry';
import { Icon } from './Icon';
import { Arrive, Pop, Squeeze, useCount } from './motion';
import { main } from './Movement';
import { bigNumber } from './progress.tokens';
import { r, show } from './receipt.tokens';
import { useStage } from './stage';
import { bestsBySession, minutesOf, useRows } from './stats';
import { color, s } from './tokens';
import { needOf, shortLine } from './Track';
import { Action, CircleButton, Page, T, useLayout } from './ui';

type Finished = NonNullable<JourneyPort['receipt']>;

function Lifted({ value, unit, low }: { value: number; unit: string; low: boolean }) {
  const { width, scale } = useLayout();
  const shown = useCount(value);
  const text = weightText(value);
  return <View testID="recap-lifted" accessible accessibilityLabel={`${text} ${unit}`} style={r.lifted}>
    <T kind="giant" style={[s.tabular, bigNumber(text, (width - 64) * (low ? show.small : 1), low ? show.small * scale : scale)]}>{shown === value ? text : weightText(Math.round(shown))}</T>
    <T kind="sub">{unit}</T>
  </View>;
}

/** The heaviest set behind a mark. When several weigh the same, the one with the most reps is the best one. */
function heaviest(receipt: Finished, mark: Highlight) {
  const sets = receipt.sets.flatMap(entry => {
    const move = receipt.routine.moves.find(item => item.key === entry.key);
    return move?.kind === 'weighted' && move.name === mark.name && move.loadLabel.trim() === mark.basis && entry.kg !== null ? [{ entry, move, kg: entry.kg, reps: entry.reps ?? 0 }] : [];
  });
  return sets.sort((a, b) => b.kg - a.kg || b.reps - a.reps)[0];
}

/** What is worth knowing about this workout, most telling first, and how much of it the first screen holds. */
function useStory(j: Journey, receipt: Finished) {
  const { row, unit, marks, records, first } = recap(j.data, receipt);
  const say = (mark: Highlight) => { const best = heaviest(receipt, mark); return best ? shortLine(best.entry, best.move, unit) : ''; };
  const [top] = marks.map(mark => ({ mark, best: heaviest(receipt, mark) })).filter(({ best }) => best).sort((a, b) => b.best.kg - a.best.kg || b.best.reps - a.best.reps);
  const { rows } = useRows(j);
  const low = useLow(), { large } = useLayout();
  const earlier = rows.filter(item => item.session.id !== receipt.id);
  const biggest = earlier.length > 0 && row.lifted > Math.max(...earlier.map(item => item.lifted));
  const full = receipt.routine.moves.every(move => receipt.sets.filter(set => set.key === move.key).length >= needOf(receipt, move));
  const minutes = minutesOf(row), time = minutes === null ? null : count(minutes, 'minute');
  const before = earlier.filter(item => item.session.routine.id === receipt.routine.id)
    .reduce<(typeof rows)[number] | null>((last, item) => last && last.session.startedAt > item.session.startedAt ? last : item, null);
  const more = before && row.lifted > before.lifted ? Math.round(row.lifted) - Math.round(before.lifted) : 0;
  const facts = [row.lifted > 0 && count(receipt.sets.length, 'set'), time].filter(Boolean).join(' · ');
  const lines: { key: string; text: string; better?: boolean; label?: string }[] = [
    ...records.slice(0, 3).map(mark => ({ key: mark.name + mark.basis, label: `Personal record, ${mark.name}, ${say(mark)}`, better: true, text: `New best: ${mark.name}, ${say(mark)}` })),
    ...(!records.length && biggest ? [{ key: 'biggest', better: true, text: 'Your most weight in one workout' }] : []),
    ...(more > 0 ? [{ key: 'more', better: true, text: `${weightText(more)} ${unit} more than last time` }] : []),
    ...(!records.length && top ? [{ key: 'top', text: first ? `First saved workout · ${top.mark.name} · ${say(top.mark)}` : `Best set: ${top.mark.name}, ${say(top.mark)}` }] : []),
  ].slice(0, 3);
  // A small phone keeps room for the question below, so what does not fit here is told with the details.
  const fit = !low ? 3 : large ? Number(!!lines[0]?.better) : 2;
  return { title: full ? `${receipt.routine.name} is done` : low && large ? 'Workout saved' : 'Your workout is saved', total: row.lifted > 0 ? row.lifted : receipt.sets.length,
    unit: row.lifted > 0 ? unit + ' lifted' : receipt.sets.length === 1 ? 'set done' : 'sets done', facts, lines: lines.slice(0, fit), more: lines.slice(fit) };
}
const useLow = () => useWindowDimensions().height < show.short;

/** The first screen after finishing: the light comes up once, the total arrives, and the week shows this one done. */
function Celebration({ j, story }: { j: Journey; story: ReturnType<typeof useStory> }) {
  const low = useLow();
  const { title, total, unit, facts, lines } = story;
  return <View style={[r.hero, low && r.heroLow]}>
    <Celebrate />
    {!low && <T kind="title" testID="heading" accessibilityRole="header" {...main}>{title}</T>}
    <Lifted value={total} unit={unit} low={low} />
    <T kind="label" style={s.soft}>{facts}</T>
    {lines.length > 0 && <View style={[r.lines, low && r.linesShort]}>{lines.map(({ key, text, ...line }, i) => <CelebrateLine key={key} index={i} {...line}>{text}</CelebrateLine>)}</View>}
    <CelebrateWeek j={j} />
  </View>;
}

/** What was done, set by set, and its pace beside the last time. Quiet detail for people who want it. */
function Details({ j, receipt, more }: { j: Journey; receipt: Finished; more: { key: string; text: string }[] }) {
  const { row, unit, pace, lastPace } = recap(j.data, receipt);
  const { rows } = useRows(j);
  const bests = useMemo(() => bestsBySession(rows).get(receipt.id), [receipt.id, rows]);
  const per = (seconds: number) => duration(Math.max(1, Math.round(seconds))) + ' per set';
  const total = row.lifted > 0;
  if (pace === null && !j.data.sample && !more.length && !total) return null;
  return <View style={r.block}>
    <T kind="sub" accessibilityRole="header">More about this workout</T>
    {more.map(({ key, text }) => <T key={key} style={s.top8}>{text}</T>)}
    {j.data.sample && <Sets row={row} unit={unit} bests={bests} />}
    {(pace !== null || total) && <View style={r.numbers}>
      {total && <T kind="detail" style={s.muted}>{`${unit === 'kg' ? 'Kilograms' : 'Pounds'} lifted · Counts the weight you entered, once for each rep.`}</T>}
      {pace !== null && <T kind="detail" style={s.muted}>{'Pace · ' + per(pace) + ', rests included'}</T>}
      {pace !== null && lastPace !== null && <T kind="detail" style={s.muted}>{'Last time · ' + per(lastPace)}</T>}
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
  const { receipt } = j.data;
  if (!receipt?.completedAt) return <Page id="tempo-receipt">
    <T kind="page" accessibilityRole="header" style={s.top24}>No workout to display</T>
    <Action style={s.top24} label="Return to Today" onPress={j.home} />
  </Page>;
  return <Saved j={j} receipt={receipt} at={receipt.completedAt} />;
}

function Saved({ j, receipt, at }: { j: Journey; receipt: Finished; at: string }) {
  const stage = useStage();
  const { schedule } = j.data;
  const { large } = useLayout();
  const low = useLow();
  const story = useStory(j, receipt);
  const calendar = schedule?.value;
  const day = civil(at, calendar?.zone);
  // A second workout on the same day adds minutes, not another day for the crew.
  const counted = (j.week.days.find(item => item.iso === day)?.sessions.length ?? 1) < 2;
  const done = <Action kind="link" label="Done" onPress={j.home} />;
  return <OnLight><Page id="tempo-receipt" flush footer={<View style={low ? r.footLow : r.foot}>
    {low && done}
    <View style={low && s.fill}>{j.data.sample ? <Action testID="primary" icon={low && large ? undefined : 'history'} label="See it in History" onPress={() => stage.history(receipt.id)} />
      : <Action testID="primary" label="View workout" onPress={() => j.go('detail', { session: receipt })} />}</View>
    {!low && done}
  </View>}>
    <OnDeep>
      <View style={r.top}>
        {low ? <View style={s.shrink}>
          {!large && <T kind="caption" style={s.soft}>{dayText(day)}</T>}
          <T kind="title" testID="heading" accessibilityRole="header" {...main}>{story.title}</T>
        </View> : <T kind="label" style={[s.shrink, s.soft]}>{dayText(day)}</T>}
        <CircleButton label="Return to Today" icon="close" onPress={j.home} />
      </View>
      <Celebration j={j} story={story} />
    </OnDeep>
    <Arrive from="below" style={[r.panel, low && r.panelLow]}>
      {j.data.sample ? <CelebrateFeel session={receipt.id} />
        : receipt.sets.length > 0 && <Action label="How did it feel?" kind="secondary" onPress={() => j.go('reflection', { session: receipt })} />}
      <CelebrateCrew j={j} counted={counted} />
      <CelebrateNext j={j} />
      <Details j={j} receipt={receipt} more={story.more} />
      {j.data.moreHistory && <Action label="Load earlier workouts" kind="link" style={r.earlier} onPress={j.data.moreHistory} />}
      <Credit />
    </Arrive>
  </Page></OnLight>;
}
