import React, { useMemo, useRef } from 'react';
import { View } from 'react-native';
import { dayText } from '../dates';
import type { Journey } from '../model';
import { count } from '../progress/records';
import { Bands } from './Bands';
import { ChartBars } from './ChartBars';
import { Icon } from './Icon';
import { useSeen } from './motion';
import { chart, inks } from './progress.tokens';
import { Legend } from './ProgressParts';
import { r } from './receipt.tokens';
import { activity, amountOf, amountText, compared, spanOf, useRows, whole } from './stats';
import { useExtras } from './store';
import { color, s } from './tokens';
import { T } from './ui';

/** The week so far: its stack of bands, its minutes growing by the workout that just ended, and what comes next. */
export function CelebrateWeek({ j }: { j: Journey }) {
  const { snacks } = useExtras();
  const { rows, today } = useRows(j);
  const acts = useMemo(() => activity(rows, snacks, today), [rows, snacks, today]);
  const ref = useRef<View>(null);
  const seen = useSeen(ref);
  const { target, completed } = j.week;
  const span = spanOf('Week', acts, today);
  const total = amountOf(span.buckets.flatMap(day => day.acts), 'minutes');
  const partial = j.data.historyLoading || !!j.data.moreHistory || !!j.data.problem;
  const versus = compared('Week', acts, today, 0, 'minutes', j.data.prefs.unit);
  const ahead = j.data.schedule?.value?.days.filter(day => day.status === 'planned' && day.date > today).sort((a, b) => a.date.localeCompare(b.date)) ?? [];
  const planned = new Set(ahead.map(day => day.date)), next = ahead[0];
  return <View style={r.block} ref={ref}>
    <View style={r.weekHead}>
      <View style={s.fill}>
        <T kind="sub" accessibilityRole="header" accessibilityLabel="This week">This week</T>
        <T kind="label">{target && completed <= target ? `${completed} of ${count(target, 'day')} done` : `${count(completed, 'day')} done`}</T>
        <T kind="detail" style={s.muted} accessibilityLiveRegion="polite">{j.data.historyLoading ? 'Adding up your week…'
          : amountText(whole(total), 'minutes', j.data.prefs.unit) + ' in all. ' + (partial ? 'Counted from the workouts loaded so far.' : versus.trend === 'up' ? versus.text : '')}</T>
      </View>
      <View style={r.bands} testID="bands">{seen && <Bands days={Math.max(target, completed, 1)} done={completed} quiet={j.quiet} />}</View>
    </View>
    <View style={r.chart}>
      <ChartBars height={chart.small} inks={inks.page} seen={seen} testID="graph" columns={span.buckets.map(day => {
        const { main, snack } = amountOf(day.acts, 'minutes'), size = main + snack;
        return { key: day.key, label: day.label, now: day.now, planned: planned.has(day.key), main, snack, text: String(size),
          spoken: `${day.name}, ${size ? amountText(size, 'minutes', j.data.prefs.unit) : planned.has(day.key) ? 'workout planned' : 'nothing logged'}` };
      })} />
    </View>
    {total.snack > 0 && <Legend inks={inks.page} main="Workouts" snack="Exercise snacks" />}
    {next && <View style={r.next}>
      <Icon name="plan" size={22} tint={color.action} />
      <T kind="label" style={s.shrink}>{`Next: ${dayText(next.date, { weekday: 'long', month: 'short', day: 'numeric' })} · ${next.planName}`}</T>
    </View>}
  </View>;
}
