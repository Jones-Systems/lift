// Progress as a sentence and a painted chart.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { barText, chartPoints, chartTotal, METRIC_LABEL, metricText, RANGE_LABEL, RANGES, type Metric, type Range } from '../core/history';
import { BrushButton, c, Page, paint, PencilCircle, sp, Tap, Txt, type ScreenProps } from './kit';

export default function Progress({ app }: ScreenProps) {
  const [metric, setMetric] = useState<Metric>('weight');
  const [range, setRange] = useState<Range>('month');
  const points = chartPoints(app.state.history, metric, range);
  const most = Math.max(1, ...points.map((point) => point.value));
  return (
    <Page name="progress" style={styles.page}>
      <View style={styles.row}>
        {(['weight', 'minutes'] as const).map((id, i) => <Tap key={id} accessibilityState={{ selected: metric === id }} onPress={() => setMetric(id)}><PencilCircle on={metric === id} seed={i + 2} style={styles.choice}><Txt role="label">{METRIC_LABEL[id]}</Txt></PencilCircle></Tap>)}
        {RANGES.map((id, i) => <Tap key={id} accessibilityState={{ selected: range === id }} onPress={() => setRange(id)}><PencilCircle on={range === id} seed={i + 5} style={styles.choice}><Txt role="label">{RANGE_LABEL[id]}</Txt></PencilCircle></Tap>)}
      </View>
      <Txt role="handHuge" heading>{metricText(metric, chartTotal(points))}</Txt>
      <View style={styles.chart}>
        {points.map((point) => (
          <View key={point.id} accessible accessibilityLabel={`${point.longLabel}: ${metricText(metric, point.value)}`} style={styles.bar}>
            {points.length < 9 ? <Txt role="axis">{point.value ? barText(point.value) : ''}</Txt> : null}
            <View style={[styles.fill, { height: (point.value / most) * sp[180] }]} />
            <Txt role="axis" numberOfLines={1}>{points.length > 9 ? point.label[0] : point.label}</Txt>
          </View>
        ))}
      </View>
      <BrushButton variant="soft" tone="plum" icon="book" label="Turn back through your history" onPress={() => app.act({ type: 'view', launch: 'history' })} />
    </Page>
  );
}

const styles = StyleSheet.create({
  page: { gap: sp[16] },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: sp[8] },
  choice: { paddingHorizontal: sp[12], paddingVertical: sp[12] },
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: sp[6], borderColor: c.pencilPale, borderBottomWidth: sp[1] },
  bar: { flex: 1, alignItems: 'center', gap: sp[4] },
  fill: { width: '100%', backgroundColor: paint.sky.mid },
});
