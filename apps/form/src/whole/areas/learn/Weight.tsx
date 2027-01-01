// Body weight over time, apart from the weight someone lifts. No target and no verdict. The record is in core/weights.ts.
import { useState } from 'react';
import { View } from 'react-native';
import { daysBetween, sayDay, shortDate, TODAY } from '../../core/dates';
import { useForm } from '../../core/store';
import { inUnits, keepsWeight, putWeights, sayBody, weightsOf } from '../../core/weights';
import { Button, Empty, Page, Rows, Row, Section, Segments, Txt } from '../../kit';
import { makeStyles, space, useLook } from '../../look';
import { Line } from './charts';

const spans = [{ id: '28', label: 'Month' }, { id: '365', label: 'Year' }, { id: '0', label: 'All' }] as const, FEW = 4;
export function BodyWeight() {
  const { s, go, change } = useForm(), styles = useStyles(), { narrow, roomy } = useLook(), [span, setSpan] = useState<(typeof spans)[number]['id']>('365'), [picked, setPicked] = useState<string | null>(null), [all, setAll] = useState(false), { units } = s.profile;
  const kept = weightsOf(s), list = kept.filter((x) => span === '0' || daysBetween(x.date, TODAY) < Number(span)), line = [...list].reverse(), last = kept[0], on = list.find((x) => x.date === picked), first = line[0], diff = last && first ? inUnits(Math.abs(last.lb - first.lb), units) : 0;
  const other = <Rows><Row icon="heart" title="Other health numbers" onPress={() => go('health')} /></Rows>;
  if (!keepsWeight(s)) return <Page testID="body-weight" title="Body weight"><Empty title="You’re not keeping this">What you added before is still here if you change your mind.</Empty><Button testID="weight-on" label="Keep my body weight again" onPress={() => change('Body weight is back.', (f) => putWeights(f, { weightOff: false }))} />{other}</Page>;
  // A few pounds should look like a few pounds, so the chart always covers at least ten.
  const high = Math.max(...line.map((x) => x.lb)), low = Math.min(high - 10, ...line.map((x) => x.lb));
  return <Page testID="body-weight" title="Body weight">
    {last ? <View style={styles.chart}><View accessibilityLiveRegion="polite"><Txt role={narrow && !roomy ? 'display' : 'stat'} digits testID="body-number">{sayBody((on ?? last).lb, units)}</Txt><Txt tone="soft">{on ? sayDay(on.date) : diff >= 1 && first !== last ? `${diff} ${units} ${last.lb < first.lb ? 'lower' : 'higher'} than ${shortDate(first.date)}` : `About the same since ${shortDate(first?.date ?? last.date)}`}</Txt></View>
      {line.length > 1 ? <Line key={span} label="Body weight" points={line.map((x) => ({ key: x.date, label: shortDate(x.date), long: sayDay(x.date), value: x.lb }))} picked={picked} onPick={setPicked} say={(v) => sayBody(v, units)} from={low} ends={[`${Math.round(inUnits(high, units))}`, `${Math.round(inUnits(low, units))}`]} /> : <Txt>Add it once more and a line starts here.</Txt>}
      <Segments label="How far back" testID="weight-span" options={spans} value={span} onChange={(x) => { setPicked(null); setSpan(x); }} /></View> : <Empty title="Nothing here yet">Add your weight when you like. It can move a few pounds in a day, so look at it over weeks.</Empty>}
    <Button testID="add-weight" icon="plus" kind={last ? 'quiet' : 'main'} label={last?.date === TODAY ? 'Change today’s weight' : 'Add today’s weight'} onPress={() => go('weigh')} />
    {kept.length ? <Section title="Every entry"><Rows>{(all ? kept : kept.slice(0, FEW)).map((x) => <Row key={x.date} testID={`weight-${x.date}`} title={sayDay(x.date)} right={sayBody(x.lb, units)} onPress={() => go('weigh', { date: x.date })} />)}</Rows>{kept.length > FEW && !all ? <Button kind="quiet" label={`All ${kept.length} entries`} onPress={() => setAll(true)} /> : null}</Section> : null}
    {other}
  </Page>;
}
const useStyles = makeStyles(() => ({ chart: { gap: space.s16 } }));
