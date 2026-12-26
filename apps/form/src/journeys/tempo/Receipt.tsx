import React from 'react';
import { useWindowDimensions, View } from 'react-native';
import { civil, dayText } from '../dates';
import type { Journey } from '../model';
import type { JourneyPort } from '../port';
import { count, duration, recap, setText, weightText } from '../progress/records';
import { Celebrate, CelebrateRibbon } from './Celebrate';
import { CelebrateCrew } from './CelebrateCrew';
import { CelebrateFeel } from './CelebrateFeel';
import { CelebrateWeek } from './CelebrateWeek';
import { Icon } from './Icon';
import { Squeeze, useCount } from './motion';
import { bigNumber } from './progress.tokens';
import { Field, Star } from './ProgressParts';
import { r, show } from './receipt.tokens';
import { useStage } from './stage';
import { useRows } from './stats';
import { color, s } from './tokens';
import { Action, CircleButton, Page, T, useLayout } from './ui';

type Finished = NonNullable<JourneyPort['receipt']>;

function Lifted({ value, unit }: { value: number; unit: string }) {
  const { width, scale } = useLayout();
  const shown = useCount(value);
  const text = weightText(value);
  return <View testID="recap-lifted" accessible accessibilityLabel={`${text} ${unit}`} style={r.lifted}>
    <T kind="giant" style={[r.white, bigNumber(text, width - 64, scale)]}>{shown === value ? text : weightText(Math.round(shown))}</T>
    <T kind="label" style={r.ice}>{unit}</T>
  </View>;
}

/** The first screen after finishing: what was done lands on the band, over the total and anything worth being proud of. */
function Celebration({ j, receipt }: { j: Journey; receipt: Finished }) {
  const { row, unit, records, top, first } = recap(j.data, receipt);
  const { rows } = useRows(j);
  const { height } = useWindowDimensions();
  const { large } = useLayout();
  const earlier = rows.filter(item => item.session.id !== receipt.id);
  const biggest = earlier.length > 0 && row.lifted > Math.max(...earlier.map(item => item.lifted));
  const done = receipt.routine.moves.map(move => ({ move, sets: receipt.sets.filter(set => set.key === move.key).length }));
  const full = done.every(({ move, sets }) => sets >= move.sets);
  const time = row.seconds === null ? null : row.seconds < 60 ? duration(row.seconds) : count(Math.round(row.seconds / 60), 'minute');
  const before = earlier.filter(item => item.session.routine.id === receipt.routine.id)
    .reduce<(typeof rows)[number] | null>((last, item) => last && last.session.startedAt > item.session.startedAt ? last : item, null);
  const more = before && row.lifted > before.lifted ? Math.round(row.lifted) - Math.round(before.lifted) : 0;
  const facts = [row.lifted > 0 && count(receipt.sets.length, 'set'), time].filter(Boolean).join(' · ');
  const roomy = height >= show.short || large;
  return <Field tint="deep" style={r.hero}>
    <Celebrate done={done.filter(item => item.sets > 0)} low={!roomy} />
    <T kind="page" testID="heading" accessibilityRole="header" style={r.headline}>{full ? `${receipt.routine.name}, done.` : 'Every set counts.'}</T>
    <Lifted value={row.lifted > 0 ? row.lifted : receipt.sets.length} unit={row.lifted > 0 ? unit + ' lifted' : receipt.sets.length === 1 ? 'set done' : 'sets done'} />
    <T kind="label" style={r.headline}>{facts}</T>
    {more > 0 && roomy && <T kind="detail" style={[r.headline, r.ice]}>{`${weightText(more)} ${unit} more than last time`}</T>}
    <View style={r.ribbons}>
      {records.slice(0, 3).map((mark, i) => <CelebrateRibbon key={mark.name + mark.basis} index={i} label={`Personal record, ${mark.name}, ${setText(mark)}`}>
        <Star on size={18} tint={color.ink} /><T kind="label" style={s.shrink}>{`New best · ${mark.name} · ${setText(mark)}`}</T>
      </CelebrateRibbon>)}
      {!records.length && biggest && <CelebrateRibbon index={0}>
        <Star on size={18} tint={color.ink} /><T kind="label" style={s.shrink}>Your biggest workout yet</T>
      </CelebrateRibbon>}
      {!records.length && top && (first ? <CelebrateRibbon index={0}><T kind="label" style={s.shrink}>{`First saved workout · ${top.name} · ${setText(top)}`}</T></CelebrateRibbon>
        : <T kind="detail" style={r.headline}>{`Heaviest set · ${top.name} · ${setText(top)}`}</T>)}
    </View>
  </Field>;
}

/** Pace, compared with the last time this workout was done. Quiet numbers for people who like them. */
function Numbers({ j, receipt }: { j: Journey; receipt: Finished }) {
  const { pace, lastPace } = recap(j.data, receipt);
  const per = (seconds: number) => duration(Math.max(1, Math.round(seconds))) + ' per set';
  if (pace === null) return null;
  return <View style={r.numbers}>
    <T kind="detail" style={s.muted}>{'Pace · ' + per(pace) + ', rests included'}</T>
    {lastPace !== null && <T kind="detail" style={s.muted}>{'Last time · ' + per(lastPace)}</T>}
  </View>;
}

export function Receipt({ j }: { j: Journey }) {
  const stage = useStage();
  const { receipt, schedule } = j.data;
  if (!receipt?.completedAt) return <Page id="tempo-receipt">
    <T kind="page" accessibilityRole="header" style={s.top24}>No workout to display</T>
    <Action style={s.top24} label="Return to Today" onPress={j.home} />
  </Page>;
  const calendar = schedule?.value, today = calendar?.today ?? civil();
  const day = civil(receipt.completedAt, calendar?.zone);
  const next = calendar?.days.filter(item => item.status === 'planned' && item.date > today).sort((a, b) => a.date.localeCompare(b.date))[0];
  const view = () => j.go('detail', { session: receipt });
  // A second workout on the same day adds minutes, not another day for the crew.
  const counted = (j.week.days.find(item => item.iso === day)?.sessions.length ?? 1) < 2;
  return <Page id="tempo-receipt" flush footer={<View style={r.foot}>
    {j.data.sample ? <Action testID="primary" icon="history" label="See it in History" onPress={() => stage.history(receipt.id)} />
      : <Action testID="primary" label="View workout" onPress={view} />}
    <Action kind="link" label="Done" onPress={j.home} />
  </View>}>
    <View style={r.top}>
      <T kind="label" style={s.shrink}>{dayText(day)}</T>
      <CircleButton label="Return to Today" icon="close" onPress={j.home} />
    </View>
    <Celebration j={j} receipt={receipt} />
    <View style={r.body}>
      {j.data.sample ? <CelebrateFeel session={receipt.id} />
        : receipt.sets.length > 0 && <Action label="How did it feel?" kind="secondary" style={s.top16} onPress={() => j.go('reflection', { session: receipt })} />}
      <CelebrateWeek j={j} />
      <CelebrateCrew j={j} counted={counted} />
      {next && <Squeeze accessibilityRole="button" accessibilityLabel={`Up next, ${dayText(next.date)}, ${next.planName}`} accessibilityHint="Opens that week."
        onPress={() => j.go('week', { date: next.date })} style={r.next}>
        <Icon name="plan" size={26} tint={color.action} />
        <View style={s.fill}>
          <T kind="small" style={s.accent}>Up next</T>
          <T kind="label">{`${dayText(next.date, { weekday: 'long', month: 'short', day: 'numeric' })} · ${next.planName}`}</T>
        </View>
        <Icon name="next" size={18} />
      </Squeeze>}
      <Numbers j={j} receipt={receipt} />
      <View style={r.exits}>
        <Action label="This week" kind="secondary" onPress={() => j.go('week')} />
        {j.data.sample && <Action kind="link" label="View workout" onPress={view} />}
        {j.data.moreHistory && <Action label="Load earlier workouts" kind="link" onPress={j.data.moreHistory} />}
      </View>
    </View>
  </Page>;
}
