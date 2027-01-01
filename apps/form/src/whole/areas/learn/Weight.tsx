// Body weight over time, apart from the weight someone lifts. No target and no verdict.
import { useState } from 'react';
import { View } from 'react-native';
import { daysBetween, sayDay, shortDate, TODAY } from '../../core/dates';
import { useForm } from '../../core/store';
import { Button, Empty, IconButton, Page, Rows, Row, Section, Segments, Stepper, Toggle, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { Line } from './charts';
import { useLearn } from './data';
import { inUnits } from './numbers';
import { sayBody } from './Progress';

const spans = [{ id: '28', label: 'Month' }, { id: '365', label: 'Year' }, { id: '0', label: 'All' }] as const;
export function BodyWeight() {
  const { s, go } = useForm(), styles = useStyles(), { narrow, roomy } = useLook(), [kept, keep] = useLearn(), [span, setSpan] = useState<(typeof spans)[number]['id']>('365'), [picked, setPicked] = useState<string | null>(null), [draft, setDraft] = useState<number | null>(null), [all, setAll] = useState(false), { units } = s.profile;
  const list = kept.weights.filter((x) => span === '0' || daysBetween(x.date, TODAY) < Number(span)), line = [...list].reverse(), last = kept.weights[0], on = list.find((x) => x.date === picked), first = line[0], step = units === 'kg' ? 2.205 / 2 : 1, now = draft ?? last?.lb ?? 160, diff = last && first ? inUnits(Math.abs(last.lb - first.lb), units) : 0;
  // A few pounds should look like a few pounds, so the chart always covers at least ten.
  const high = Math.max(...line.map((x) => x.lb)), low = Math.min(high - 10, ...line.map((x) => x.lb));
  const save = () => { keep({ weights: [{ date: TODAY, lb: Math.round(now * 10) / 10 }, ...kept.weights.filter((x) => x.date !== TODAY)] }, `${sayBody(now, units)} is saved for today.`); setDraft(null); setPicked(null); };
  return <Page testID="body-weight" title="Body weight">
    {last ? <View style={styles.chart}><View accessibilityLiveRegion="polite"><Txt role={narrow && !roomy ? 'display' : 'stat'} digits testID="body-number">{sayBody((on ?? last).lb, units)}</Txt><Txt tone="soft">{on ? sayDay(on.date) : diff >= 1 && first !== last ? `${Math.round(diff)} ${units} ${last.lb < first.lb ? 'lower' : 'higher'} than ${shortDate(first.date)}` : `About the same since ${shortDate(first?.date ?? last.date)}`}</Txt></View>
      {line.length > 1 ? <Line key={span} label="Body weight" points={line.map((x) => ({ key: x.date, label: shortDate(x.date), long: sayDay(x.date), value: x.lb }))} picked={picked} onPick={setPicked} say={(v) => sayBody(v, units)} from={low} ends={[`${Math.round(inUnits(high, units))}`, `${Math.round(inUnits(low, units))}`]} /> : <Txt>Add it once more and a line starts here.</Txt>}
      <Segments label="How far back" testID="weight-span" options={spans} value={span} onChange={(x) => { setPicked(null); setSpan(x); }} /></View> : <Empty title="Nothing here yet">Add your weight when you like. It can move a few pounds in a day, so look at it over weeks.</Empty>}
    <Section title={last?.date === TODAY ? 'Change today' : 'Add today'}><View style={styles.add}><Stepper testID="weight" label="body weight" value={sayBody(now, units).split(' ')[0]} unit={units} onDown={() => setDraft(Math.max(60, now - step))} onUp={() => setDraft(now + step)} /></View><Button testID="weight-save" label="Save" onPress={save} /></Section>
    {kept.weights.length ? <Section title="Every entry"><Rows>{(all ? kept.weights : kept.weights.slice(0, 4)).map((x) => <Row key={x.date} title={sayBody(x.lb, units)} sub={sayDay(x.date)} right={<IconButton bare icon="trash-2" tone="soft" label={`Delete ${sayBody(x.lb, units)}, ${sayDay(x.date)}`} onPress={() => keep({ weights: kept.weights.filter((y) => y !== x) }, 'Entry deleted.')} />} />)}</Rows>{kept.weights.length > 4 && !all ? <Button kind="quiet" label={`All ${kept.weights.length} entries`} onPress={() => setAll(true)} /> : null}</Section> : null}
    <Rows><Toggle title="Show it on Progress" on={!kept.hideWeight} testID="weight-show" onChange={(on2) => keep({ hideWeight: !on2 })} /><Row icon="heart" title="Other health numbers" onPress={() => go('health')} /></Rows>
  </Page>;
}
const useStyles = makeStyles(() => ({ chart: { gap: space.s16 }, add: { minHeight: size.button, flexDirection: 'row' } }));
