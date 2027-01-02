// Health numbers, one at a time. The number someone looks at is the big one on the stage, and a finger on its line goes back in time.
import { useState } from 'react';
import { View } from 'react-native';
import { inUnits, keepsWeight, putWeights, sayBody, toPounds, weightsOf } from '../../whole/core/weights';
import { addDays, daysBetween, longDay, shortDate, TODAY } from '../../whole/core/dates';
import { useForm } from '../../whole/core/store';
import type { Facts, Params } from '../../whole/core/types';
import { readIds, reads, usual, type ReadId } from '../../whole/areas/body/numbers';
import { keep, keptOf } from '../../whole/areas/body/plan';
import { Button, Buttons, Slide, Txt } from '../../whole/kit';
import { size, useLook } from '../../whole/look';
import { Flip, Say } from './bits';
import { Board, Part } from './Board';
import { Graph } from './Graph';
import { Dial, Line, Lines, Words } from './parts';
import { turnTo } from './tokens';

const STAND = { id: 'calf-raise', pose: 'stands' as const, face: turnTo.front }, allowed = (f: Pick<Facts, 'areas'>) => !!f.areas.account?.health, FEW = 5;
const when = (date: string) => (date === TODAY ? 'Today' : `${longDay(date)}, ${shortDate(date)}`);
const spans = [{ id: '28', label: 'Month' }, { id: '365', label: 'Year' }, { id: '0', label: 'All' }] as const;

type Which = 'mine' | Exclude<ReadId, 'weight'>;
export function Health({ p }: { p: Params }) { return <Numbers testID="health" first={(p.show as Which) ?? 'mine'} />; }
export function BodyWeight() { return <Numbers testID="body-weight" first="mine" only />; }
function Numbers({ testID, first, only }: { testID: string; first: Which; /** Just body weight, as it is opened from Progress. */ only?: boolean }) {
  const { s, go, change } = useForm(), { units } = s.profile, kept = keptOf(s), on = allowed(s) ? readIds.filter((x) => x !== 'weight' && kept.reads.includes(x)) as Exclude<Which, 'mine'>[] : [], [wanted, setShow] = useState<Which>(first), show: Which = wanted !== 'mine' && !on.includes(wanted) ? 'mine' : wanted, [span, setSpan] = useState<(typeof spans)[number]['id']>('365'), [picked, setPicked] = useState<number | null>(null), [all, setAll] = useState(false);
  const tabs = on.length && !only ? <View style={{ marginHorizontal: size.gutter }}><Words<Which> label="Which number" testID="number" options={[{ id: 'mine', label: 'Body weight' }, ...on.map((x) => ({ id: x as Which, label: x === 'pulse' ? 'Heart rate' : reads[x].name }))]} value={show} onChange={(x) => { setShow(x); setPicked(null); }} /></View> : null;
  const ask = only ? <Lines><Line title="Other health numbers" sub="Sleep, resting heart rate, steps" testID="go-health" onPress={() => go('health')} /></Lines> : <Part title="From your phone">{on.length ? <Button small kind="quiet" testID="choose-reads" label="Choose what Form can read" onPress={() => go('reads')} /> : <><Txt tone="soft">Form can show your sleep, resting heart rate and steps here. It reads nothing until you choose.</Txt><Button kind="quiet" icon="heart" testID="choose-reads" label="Choose what Form can read" onPress={() => go('reads')} /></>}</Part>;
  const mine = <Txt tone="soft">Only you see these. They never change your plan. How you feel does.</Txt>;
  if (show !== 'mine') {
    const r = reads[show], n = r.days.length, at = Math.min(picked ?? n - 1, n - 1), date = (i: number) => addDays(TODAY, i - n + (show === 'steps' ? 0 : 1)), [big, ...rest] = show === 'sleep' ? [r.say(r.days[at])] : r.say(r.days[at]).split(' ');
    return <Board testID={testID} title={r.name} line={usual(show)} scene={{ ...STAND, number: true, title: big, line: [rest.join(' '), at === n - 1 ? r.each.toLowerCase() : when(date(at))].filter(Boolean).join(', ') }} under={<>{tabs}<Graph testID="trace" label={`${r.name}. Slide through the days`} dots={r.days.map((value, i) => ({ value, label: shortDate(date(i)) }))} at={at} onAt={setPicked} say={(i) => `${when(date(i))}, ${r.say(r.days[i])}`} /></>}>{ask}{mine}</Board>;
  }
  const list = weightsOf(s);
  if (!keepsWeight(s)) return <Board testID={testID} start="half" title="Body weight" line="You’re not keeping this. What you added before is still here." scene={{ ...STAND, title: 'Your choice' }} under={tabs} foot={<Button testID="weight-on" label="Keep it again" spoken="Keep my body weight again" onPress={() => change('Body weight is back.', (f) => putWeights(f, { weightOff: false }))} />}>{ask}{mine}</Board>;
  const line = [...list.filter((x) => span === '0' || daysBetween(x.date, TODAY) < Number(span))].reverse(), at = Math.min(picked ?? line.length - 1, line.length - 1), now = line[at] ?? list[0], began = line[0], diff = now && began ? inUnits(Math.abs(now.lb - began.lb), units) : 0, add = <Button testID="add-weight" icon="plus" label={list[0]?.date === TODAY ? 'Change today’s weight' : 'Add today’s weight'} onPress={() => go('weigh')} />;
  if (!now) return <Board testID={testID} title="Body weight" line="Add it when you like. It moves a few pounds in a day, so look at it over weeks." scene={{ ...STAND, title: 'Nothing here yet' }} under={tabs} foot={add}>{ask}{mine}</Board>;
  return <Board testID={testID} title="Body weight" line={diff >= 1 ? `${diff} ${units} ${now.lb < began.lb ? 'lower' : 'higher'} than ${shortDate(began.date)}` : `About the same as ${shortDate(began?.date ?? now.date)}`} scene={{ ...STAND, number: true, title: sayBody(now.lb, units), line: when(now.date) }}
    under={<>{tabs}{line.length > 1 ? <Graph testID="trace" label="Body weight. Slide through the days" least={10} dots={line.map((x) => ({ value: x.lb, label: shortDate(x.date) }))} at={at} onAt={setPicked} say={(i) => `${when(line[i].date)}, ${sayBody(line[i].lb, units)}`} /> : null}</>} foot={add}>
    <Words label="How far back" testID="weight-span" options={spans} value={span} onChange={(x) => { setSpan(x); setPicked(null); }} />
    <Part title="Every entry"><Lines>{(all ? list : list.slice(0, FEW)).map((x) => <Line key={x.date} testID={`weight-${x.date}`} title={when(x.date)} right={<Txt role="bodyStrong" digits>{sayBody(x.lb, units)}</Txt>} onPress={() => go('weigh', { date: x.date })} />)}</Lines>{list.length > FEW && !all ? <Button small kind="plain" label={`All ${list.length} entries`} onPress={() => setAll(true)} /> : null}</Part>{ask}{mine}
  </Board>;
}

/** One weight: step, slide, type or say it. It stands large on the stage while it changes. */
export function Weigh({ p }: { p: Params }) {
  const { s, back, set, change } = useForm(), { roomy } = useLook(), { units } = s.profile, all = weightsOf(s), date = p.date ?? TODAY, was = all.find((w) => w.date === date), [lb, setLb] = useState(was?.lb ?? all[0]?.lb ?? 165), [words, setWords] = useState(''), [mid] = useState(lb);
  const step = units === 'kg' ? 0.1 : 0.2, value = inUnits(lb, units), low = Math.round(inUnits(mid - 20, units)), high = Math.round(inUnits(mid + 20, units)), typed = words.trim() ? Number(words.replace(',', '.').replace(/[^0-9.]/g, '')) : value, good = typed >= inUnits(60, units) && typed <= inUnits(700, units), put = (n: number) => { setWords(''); setLb(toPounds(Math.round(n * 10) / 10, units)); };
  const save = () => { const next = toPounds(typed, units); back(); change(`${sayBody(next, units)} on ${shortDate(date)}.`, (f) => putWeights(f, { weights: [{ date, lb: next }, ...weightsOf(f).filter((w) => w.date !== date)].sort((a, b) => b.date.localeCompare(a.date)) })); };
  return <Board testID="weigh" start="half" title="Body weight" line={date === TODAY ? (roomy ? undefined : 'The same time of day works best.') : when(date)} scene={{ ...STAND, number: true, title: good ? `${typed} ${units}` : '–', line: when(date) }} foot={<Button testID="save-weight" label="Save" disabled={!good} onPress={save} />}>
    <Dial testID="weigh-by" label={`weight, by ${step}`} unit={units === 'kg' ? 'kilograms' : 'pounds'} value={`${good ? typed : value}`} less={() => put(value - step)} more={() => put(value + step)} />
    <Slide label="Weight" testID="weigh-slide" value={Math.min(high, Math.max(low, value))} min={low} max={high} step={step} say={(n) => `${Math.round(n * 10) / 10} ${units}`} onChange={put} />
    <Say label="Or type it" testID="weigh-type" numeric value={words} sample={units === 'kg' ? '76.2' : '168.2'} onChange={setWords} />{good ? null : <Txt tone="care">{`Type a number between ${inUnits(60, units)} and ${inUnits(700, units)}.`}</Txt>}
    <Words label="Units" testID="weigh-units" options={[{ id: 'lb', label: 'Pounds' }, { id: 'kg', label: 'Kilograms' }]} value={units} onChange={(u) => { setWords(''); set((f) => ({ ...f, profile: { ...f.profile, units: u } })); }} />
    {was ? <Button kind="plain" icon="trash-2" testID="delete-weight" label="Delete this one" onPress={() => { back(); change('Weight deleted.', (f) => putWeights(f, { weights: weightsOf(f).filter((w) => w.date !== date) })); }} /> : <Button kind="plain" testID="weight-off" label="I’d rather not keep my weight" onPress={() => { back(); change('Body weight is off. Nothing was deleted.', (f) => putWeights(f, { weightOff: true })); }} />}
  </Board>;
}

/** What the phone may hand over, one switch each. The phone asks again in its own words. */
export function Reads() {
  const { s, back, change } = useForm(), kept = keptOf(s), was: string[] = allowed(s) ? kept.reads : [], [on, setOn] = useState<string[]>(was), none = !on.length, fresh = !was.length;
  const save = () => { back(); change(none ? 'Form reads nothing from your phone.' : 'Your numbers are in Form now.', (f) => keep({ ...f, areas: { ...f.areas, account: { ...f.areas.account, health: !none } } }, { reads: on })); };
  return <Board testID="reads" start="half" title="What may Form read?" line={fresh ? 'Your phone asks you next. You can say no there too.' : 'Turn one off and it’s cleared from here.'} scene={{ ...STAND, title: 'Only what you choose', line: 'Nobody else sees it.' }} foot={<Buttons><Button fill testID="save-reads" disabled={none && fresh} label={none ? (fresh ? 'Turn one on first' : 'Read nothing') : fresh ? 'Ask my phone' : 'Save'} onPress={save} /></Buttons>}>
    <View>{readIds.map((x) => <Flip key={x} testID={`allow-${x}`} title={reads[x].name} sub={reads[x].sub} on={on.includes(x)} onChange={(yes) => setOn(yes ? [...on, x] : on.filter((y) => y !== x))} />)}</View>
    <Txt role="meta" tone="soft">If a number stays empty, look in your phone’s Health settings under Form.</Txt>
  </Board>;
}
