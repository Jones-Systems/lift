import React, { useMemo, useRef } from 'react';
import { View } from 'react-native';
import type { Journey } from '../model';
import { count } from '../progress/records';
import { Bands } from './Bands';
import { ChartBars } from './ChartBars';
import { useSeen } from './motion';
import { chart, inks, p } from './progress.tokens';
import { r } from './receipt.tokens';
import { activity, amountOf, amountText, compared, spanOf, useRows, whole } from './stats';
import { useExtras } from './store';
import { s } from './tokens';
import { T } from './ui';

/** The week so far: its stack of bands, and its minutes growing by the workout that just ended. */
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
  const planned = new Set(j.data.schedule?.value?.days.filter(day => day.status === 'planned' && day.date > today).map(day => day.date));
  return <View style={r.block} ref={ref}>
    <View style={r.weekHead}>
      <View style={s.fill}>
        <T kind="sub" accessibilityRole="header">{target && completed <= target ? `${completed} of ${count(target, 'day')} done this week` : `${count(completed, 'day')} done this week`}</T>
        <T kind="detail" style={s.muted} accessibilityLiveRegion="polite">{j.data.historyLoading ? 'Adding up your week…'
          : count(Math.round(whole(total)), 'minute') + ' in all. ' + (partial ? 'Counted from the workouts loaded so far.' : versus.trend === 'easy' ? 'Every one of them counts.' : versus.text)}</T>
      </View>
      <View style={r.bands} testID="bands">{seen && <Bands days={Math.max(target, completed, 1)} done={completed} quiet={j.quiet} />}</View>
    </View>
    <View style={r.chart}>
      <ChartBars height={chart.small} inks={inks.page} seen={seen} testID="graph" columns={span.buckets.map(day => {
        const { main, snack } = amountOf(day.acts, 'minutes'), size = main + snack;
        return { key: day.key, label: day.label, now: day.now, planned: planned.has(day.key), main, snack, text: size && size < 1 ? '<1' : String(Math.round(size)),
          spoken: `${day.name}, ${size ? amountText(size, 'minutes', j.data.prefs.unit) : planned.has(day.key) ? 'workout planned' : 'rest'}` };
      })} />
    </View>
    {total.snack > 0 && <View style={r.legend}>
      {([['Workouts', inks.page.main], ['Exercise snacks', inks.page.snack]] as const).map(([label, tint]) => <View key={label} style={p.key}>
        <View style={[p.swatch, { backgroundColor: tint }]} /><T kind="small">{label}</T>
      </View>)}
    </View>}
  </View>;
}
