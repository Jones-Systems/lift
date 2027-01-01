// Health numbers: body weight over time, and what the phone may read. Nothing is read until someone chooses it, and nobody else sees it.
import { useState } from 'react';
import { View } from 'react-native';
import { addDays, daysBetween, sayDay, shortDate, TODAY } from '../../core/dates';
import { useForm } from '../../core/store';
import type { Params } from '../../core/types';
import { Button, Buttons, Empty, Field, IconButton, Note, Page, Row, Rows, Section, Segments, SheetBody, Slide, Stack, Toggle, Txt } from '../../kit';
import { useInputType } from '../../../variants/a/theme';
import { makeStyles, space, useLook } from '../../look';
import { Line } from './Line';
import { inUnits, readIds, reads, sayTrend, sayWeight, toPounds, usual, weightsOf, type ReadId } from './numbers';
import { keep, keptOf } from './plan';

/** The phone's own switch lives in Permissions. Off there is off here. */
const allowed = (areas: Record<string, Record<string, unknown>>) => (areas.account?.health as boolean | undefined) ?? false;
type Span = '30' | '90';
export function Health() {
  const { s, go, change } = useForm(), { units } = s.profile, kept = keptOf(s), all = weightsOf(s), [span, setSpan] = useState<Span>('90'), [open, setOpen] = useState<ReadId | null>(null), [more, setMore] = useState(false), shown = all.filter((w) => daysBetween(w.date, TODAY) <= Number(span)), on = allowed(s.areas) ? readIds.filter((x) => kept.reads.includes(x)) : [], list = more ? all : all.slice(0, 3);
  return <Page testID="health" title="Health numbers">
    {kept.weightOff ? null : <Section title="Body weight">
      {shown.length ? <><Line key={`${span}-${units}-${shown.length}`} dots={[...shown].reverse().map((w) => ({ key: w.date, label: shortDate(w.date), long: sayDay(w.date), value: inUnits(w.lb, units) }))} say={(n) => `${n} ${units}`} under={sayTrend(shown, units, shortDate(shown[shown.length - 1].date))} />
        <Segments label="How far back" testID="weight-span" options={[{ id: '30', label: '1 month' }, { id: '90', label: '3 months' }]} value={span} onChange={setSpan} /></> : all.length ? <Empty title="Nothing in this time" action="Show 3 months" onAction={() => setSpan('90')} /> : <Txt tone="soft">See how it moves over time, if you’d like to. Once a week is plenty.</Txt>}
      <Button testID="add-weight" icon="plus" kind={shown.length ? 'quiet' : 'main'} label={all[0]?.date === TODAY ? 'Change today’s weight' : 'Add today’s weight'} onPress={() => go('weigh')} />
    </Section>}
    {all.length && !kept.weightOff ? <Section title="Each time"><Rows>{list.map((w) => <Row key={w.date} testID={`weight-${w.date}`} title={sayDay(w.date)} right={sayWeight(w.lb, units)} onPress={() => go('weigh', { date: w.date })} />)}</Rows>{all.length > 3 ? <Button kind="plain" small label={more ? 'Show fewer' : `All ${all.length}`} onPress={() => setMore(!more)} /> : null}</Section> : null}
    <Section title="From your phone" action={on.length ? 'Choose' : undefined} onAction={() => go('reads')}>
      {on.length ? <Rows>{on.filter((x) => reads[x].days.length).map((x) => { const r = reads[x], n = r.days.length; return <View key={x}><Row testID={`read-${x}`} icon={r.icon} title={r.name} sub={usual(x)} right={r.say(r.days[n - 1]).replace(' beats a minute', '')} open={open === x} onPress={() => setOpen(open === x ? null : x)} />
        {open === x ? <Inset><Line low dots={r.days.map((value, i) => { const d = addDays(TODAY, i - n + (x === 'steps' ? 0 : 1)); return { key: d, label: shortDate(d), long: i === n - 1 ? r.each : sayDay(d), value }; })} say={r.say} /></Inset> : null}</View>; })}
        {on.includes('weight') ? <Row icon="weight" title="Body weight" sub="New ones from your scale show above" /> : null}</Rows>
        : <><Txt tone="soft">Form can show your sleep, resting heart rate and steps here, if you want. It reads nothing until you choose.</Txt><Button kind="quiet" icon="heart" testID="choose-reads" label="Choose what Form can read" onPress={() => go('reads')} /></>}
    </Section>
    <Note icon="lock" title="Only you see these">Your groups and trainer can’t. The numbers never change your plan. How you feel does.</Note>
    {kept.weightOff ? <Button kind="quiet" label="Keep my body weight again" onPress={() => change('Body weight is back.', (f) => keep(f, { weightOff: false }))} /> : null}
  </Page>;
}
const Inset = ({ children }: { children: React.ReactNode }) => <View style={useStyles().inset}>{children}</View>;

/** One weight: slide, step or type it. */
export function Weigh({ p }: { p: Params }) {
  const { s, back, set, change } = useForm(), styles = useStyles(), { roomy } = useLook(), large = useInputType('value'), { units } = s.profile, all = weightsOf(s), date = p.date ?? TODAY, was = all.find((w) => w.date === date), [lb, setLb] = useState(was?.lb ?? all[0]?.lb ?? 165), [words, setWords] = useState<string | null>(null);
  const step = units === 'kg' ? 0.1 : 0.2, value = inUnits(lb, units), [mid] = useState(lb), low = Math.round(inUnits(mid - 20, units)), high = Math.round(inUnits(mid + 20, units));
  const pick = (n: number) => { setWords(null); setLb(toPounds(n, units)); }, typed = words === null ? value : Number(words.replace(',', '.')), good = Number.isFinite(typed) && typed >= inUnits(60, units) && typed <= inUnits(700, units);
  const save = () => { const next = toPounds(typed, units); back(); change(`${sayWeight(next, units)} on ${shortDate(date)}.`, (f) => keep(f, { weights: [{ date, lb: next }, ...weightsOf(f).filter((w) => w.date !== date)].sort((a, b) => b.date.localeCompare(a.date)) })); };
  return <SheetBody testID="weigh" footer={<Button testID="save-weight" label="Save" disabled={!good} onPress={save} />}>
    <Txt tone="soft">{date === TODAY ? 'Same time of day works best, like first thing in the morning.' : sayDay(date)}</Txt>
    <View style={[styles.number, roomy && styles.tall]}><IconButton icon="minus" label={`Less, by ${step}`} testID="weigh-down" onPress={() => pick(Math.round((value - step) * 10) / 10)} /><View style={styles.grow}><Field hideLabel label={`Weight in ${units === 'kg' ? 'kilograms' : 'pounds'}`} testID="weigh-type" inputMode="decimal" selectTextOnFocus value={words ?? `${value}`} onChangeText={setWords} style={[large.style, styles.big]} /></View><IconButton icon="plus" label={`More, by ${step}`} testID="weigh-up" onPress={() => pick(Math.round((value + step) * 10) / 10)} /></View>
    <Stack gap="s4"><Slide label="Weight" testID="weigh-slide" value={Math.min(high, Math.max(low, value))} min={low} max={high} step={step} say={(n) => `${Math.round(n * 10) / 10} ${units}`} onChange={(n) => pick(Math.round(n * 10) / 10)} /><View style={styles.ends}><Txt role="caption" tone="soft">{`${low}`}</Txt><Txt role="caption" tone="soft">{`${high}`}</Txt></View></Stack>
    <Segments label="Units" testID="weigh-units" options={[{ id: 'lb', label: 'Pounds' }, { id: 'kg', label: 'Kilograms' }]} value={units} onChange={(u) => { setWords(null); set((f) => ({ ...f, profile: { ...f.profile, units: u } })); }} />
    {good ? null : <Txt tone="care">{`Type a number between ${inUnits(60, units)} and ${inUnits(700, units)}.`}</Txt>}
    {was ? <Button kind="plain" icon="trash-2" testID="delete-weight" label="Delete this one" onPress={() => { back(); change('Weight deleted.', (f) => keep(f, { weights: weightsOf(f).filter((w) => w.date !== date) })); }} /> : <Button kind="plain" testID="weight-off" label="I’d rather not keep my weight" onPress={() => { back(); change('Body weight is off. Nothing was deleted.', (f) => keep(f, { weightOff: true })); }} />}
  </SheetBody>;
}

/** What the phone may hand over, one switch each. The phone asks again in its own words. */
export function Reads() {
  const { s, back, change } = useForm(), kept = keptOf(s), was = allowed(s.areas) ? kept.reads : [], [on, setOn] = useState<string[]>(was), none = !on.length, fresh = !was.length;
  const save = () => { back(); change(none ? 'Form reads nothing from your phone.' : 'Your numbers are in Form now.', (f) => keep({ ...f, areas: { ...f.areas, account: { ...f.areas.account, health: !none } } }, { reads: on })); };
  return <SheetBody testID="reads" footer={<Buttons><Button fill testID="save-reads" disabled={none && fresh} label={none ? (fresh ? 'Turn one on first' : 'Read nothing') : fresh ? 'Ask my phone' : 'Save'} onPress={save} /></Buttons>}>
    <Txt tone="soft">{fresh ? 'Your phone asks you next, and you can say no to any of them there.' : 'Turn one off and Form stops reading it and clears it from here.'}</Txt>
    <Rows>{readIds.map((x) => <Toggle key={x} testID={`allow-${x}`} title={reads[x].name} sub={reads[x].sub} on={on.includes(x)} onChange={(yes) => setOn(yes ? [...on, x] : on.filter((y) => y !== x))} />)}</Rows>
    <Txt role="meta" tone="soft">If a number stays empty, look in your phone’s Health settings under Form.</Txt>
  </SheetBody>;
}
const useStyles = makeStyles(() => ({ inset: { paddingHorizontal: space.s16, paddingBottom: space.s16 }, number: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, tall: { gap: space.s4 }, grow: { flex: 1 }, big: { textAlign: 'center' as const }, ends: { flexDirection: 'row', justifyContent: 'space-between' } }));
