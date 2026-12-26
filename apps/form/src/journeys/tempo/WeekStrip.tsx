import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg from 'react-native-svg';
import { dayText, minutes } from '../dates';
import type { Day, Journey } from '../model';
import type { Session } from '../port';
import { count } from '../progress/records';
import { Bands } from './Bands';
import { Icon } from './Icon';
import { Burst, Squeeze } from './motion';
import { useStage } from './stage';
import { color, s } from './tokens';
import { todayKit as t, tone, weekBand as w } from './today.tokens';
import { Rider, Snap, Stretch, Unfold, usePluck, type Pluck } from './todayBand';
import { T, useLayout } from './ui';

type Status = 'done' | 'planned' | 'missed' | 'skipped' | 'open';
const statusOf = (day: Day, today: string): Status => day.done ? 'done' : day.skipped ? 'skipped'
  : day.planned ? day.iso < today ? 'missed' : 'planned' : 'open';
const spoken: Record<Status, string> = {
  done: 'Completed', planned: 'Planned', missed: 'Planned, not done yet', skipped: 'Rest day', open: 'No workout scheduled',
};

/** Done days join up across rest days. A planned day that was missed leaves a gap. */
function runs(days: Day[]) {
  const found: { from: number; to: number }[] = [];
  let open = false;
  days.forEach((day, i) => {
    if (day.done) {
      if (open) found[found.length - 1].to = i; else found.push({ from: i, to: i });
      open = true;
    } else if (day.planned) open = false;
  });
  return found;
}

function DayMark({ day, status, chosen, pluck, x, top, order, select }: {
  day: Day; status: Status; chosen: boolean; pluck: Pluck; x: number; top: number; order: number; select(): void;
}) {
  const { large } = useLayout();
  const disc = day.today ? [t.today, status === 'planned' && t.todayPlanned]
    : [t.dot, status === 'planned' && t.planned, status === 'missed' && t.missed, chosen && t.chosen];
  const ink = day.today ? s.white : status === 'planned' ? s.accent : status === 'done' ? null : s.muted;
  return <Pressable accessibilityRole="button" accessibilityLabel={`${dayText(day.iso)}. ${spoken[status]}`}
    accessibilityHint={chosen ? 'Closes the detail for this day.' : 'Shows this day here.'} accessibilityState={{ selected: chosen || day.today, expanded: chosen }} aria-expanded={chosen}
    onPress={select} style={[t.day, { height: top + w.height }]}>
    <T kind="caption" maxFontSizeMultiplier={1.3} numberOfLines={1} style={[t.dayName, large && t.dayLarge, day.today ? s.accent : s.muted]}>{day.name}</T>
    <Rider pluck={pluck} x={x} style={[t.markBox, { height: (top + w.base) * 2 }]}>
      <View style={disc}>
        <T kind="digit" maxFontSizeMultiplier={1.3} style={[t.number, ink]}>{day.day}</T>
        {day.done && <Snap index={order + 1} style={[t.badge, day.today ? t.badgeToday : t.badgeDay]}>
          <Icon name="check" size={13} tint={color.done} />
        </Snap>}
      </View>
    </Rider>
  </Pressable>;
}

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

function Detail({ j, day, status, x }: { j: Journey; day: Day; status: Status; x: number }) {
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
  const line = status === 'planned' ? routine ? `${routine.minutes} min · ${count(routine.moves.length, 'movement')}` : 'Ready when you are.'
    : status === 'missed' ? 'This one is still waiting. No rush at all.'
      : status === 'skipped' ? 'A rest day. Your other days stay as planned.'
        : past ? 'Nothing planned here. Rest counts too.' : 'Nothing planned. Rest, or move a little if you fancy it.';
  return <Unfold>
    <View style={[t.detail, skin]} accessibilityLiveRegion="polite">
      <View style={[t.notch, skin, { left: x }]} />
      <T kind="small" style={s.muted}>{dayText(day.iso)}{day.today ? ' · Today' : ''}</T>
      {status === 'done' ? day.sessions.length ? day.sessions.map(session => <Saved key={session.id} session={session} open={saved(session)} />)
        : <T>Work recorded. Nice going.</T>
        : <>
          <View style={t.detailText}>
            {(status === 'planned' || status === 'missed') && !!day.planName && <T kind="sub">{day.planName}</T>}
            <T kind="detail">{line}</T>
          </View>
          <View style={t.detailActions}>
            {status === 'missed' && free && !!data.plan && <Soft label="Do it today" onPress={stage.start} />}
            {change && <Soft label="Move" onPress={() => j.go('reschedule', { date: day.iso })} />}
            {change && <Soft label="Rest day" onPress={() => {
              if (!data.sample) { j.go('week', { date: day.iso }); return; }
              rest(day.iso);
              calendar.change({ kind: 'skip', fromDate: day.iso });
            }} />}
            {!!undo && <Soft label="Undo" onPress={undo} />}
            {(status === 'open' || status === 'skipped') && !past && !!data.sample && day.today && <Soft label="Try a 2 min snack" onPress={stage.snack} />}
            {!change && !undo && !(day.today && data.sample) && status !== 'missed' && <Soft label="Open this day" onPress={() => j.go('week', { date: day.iso })} />}
          </View>
        </>}
    </View>
  </Unfold>;
}

/** The week as one elastic band: done days join up in marigold, and the day you hold is pulled up. */
export function WeekStrip({ j }: { j: Journey }) {
  const { width, scale } = useLayout();
  const { days, label, target, completed } = j.week;
  const now = Math.max(0, days.findIndex(day => day.today));
  const [picked, pick] = useState<number>();
  const wide = width - 2 * w.gutter, column = wide / 7;
  const at = (i: number) => column * (i + 0.5);
  const today = days[now]?.iso ?? '';
  const pluck = usePluck(at(picked ?? now), column * w.spread);
  const top = Math.round((t.dayName.height as number) * scale);
  const ends = { from: w.inset, to: wide - w.inset };
  const streaks = runs(days);
  const open = () => j.go('week', { date: today || undefined });
  const checking = j.data.historyLoading && !completed && !j.data.schedule?.value;
  const summary = checking ? 'Checking history…' : target && completed <= target ? `${completed} of ${target} done` : count(completed, 'day') + ' done';
  const chosen = picked === undefined ? undefined : days[picked];
  return <View style={t.pad}>
    <View testID="week">
      <Svg width={wide} height={w.height} style={{ position: 'absolute', top }} accessible={false}>
        <Stretch pluck={pluck} {...ends} base={w.base + w.lip} thick={w.thick} tint={tone.waterEdge} index={-1} />
        <Stretch pluck={pluck} {...ends} base={w.base} thick={w.thick} tint={color.ice} index={-1} />
        {streaks.map((run, i) => <React.Fragment key={run.from + '-' + run.to}>
          <Stretch pluck={pluck} from={at(run.from)} to={at(run.to)} base={w.base + w.lip} thick={w.thick} tint={tone.sunEdge} index={i} />
          <Stretch pluck={pluck} from={at(run.from)} to={at(run.to)} base={w.base} thick={w.thick} tint={color.done} index={i} />
        </React.Fragment>)}
      </Svg>
      <View style={t.days}>
        {days.map((day, i) => <DayMark key={day.iso} day={day} status={statusOf(day, today)} chosen={picked === i} pluck={pluck} x={at(i)} top={top}
          order={days.slice(0, i).filter(item => item.done).length} select={() => pick(picked === i ? undefined : i)} />)}
      </View>
    </View>
    {chosen && picked !== undefined && <Detail j={j} day={chosen} status={statusOf(chosen, today)} x={at(picked)} />}
    <View style={t.foot}>
      <Squeeze accessibilityRole="button" accessibilityLabel={`View week, ${label}. ${summary}`} onPress={open} style={t.footWeek}>
        {target > 0 && <View style={t.art} testID="bands">
          <Bands days={target} done={completed} quiet={j.quiet} />
          <Burst mark={completed >= target && days[now]?.done ? 'full' : null} count={10} reach={50} style={t.artBurst} />
        </View>}
        <View style={s.shrink}>
          <T kind="label">{summary}</T>
          <T kind="small" style={s.muted}>{label}</T>
        </View>
      </Squeeze>
      <Squeeze accessibilityRole="button" accessibilityLabel="Edit week" onPress={open} style={t.footEdit}>
        <T kind="small" style={s.accent}>Edit week</T><Icon name="next" tint={color.action} size={16} />
      </Squeeze>
    </View>
  </View>;
}
