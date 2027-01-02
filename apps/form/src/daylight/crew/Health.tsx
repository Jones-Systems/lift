// Body weight and health numbers. A weight is one dot on a line over time, and it is never called good or bad. Nothing is read from the phone until someone asks for it.
import { useState } from 'react';
import { View } from 'react-native';
import { addDays, daysBetween, shortDate, TODAY } from '../../whole/core/dates';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { inUnits, keepsWeight, putWeights, sayBody, toPounds, weightsOf } from '../../whole/core/weights';
import { readIds, reads, usual, type ReadId } from '../../whole/areas/body/numbers';
import { keep, keptOf } from '../../whole/areas/body/plan';
import { Arrive, Button, Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { TrendLine } from './Chart';
import { Below, Line, Link, Links, Paper, Part, Switch, Words } from './parts';
import { Ruler, Top } from './pieces';
import { logDay } from './people';

const spans = [{ id: '28', label: 'Month' }, { id: '365', label: 'Year' }, { id: '0', label: 'All' }] as const, FEW = 5;
/** The phone's own switch lives in Permissions. Off there is off here. */
const allowed = (areas: Record<string, Record<string, unknown>>) => areas.account?.health === true;

export function Weight() {
  const { s, go, change } = useForm(), [span, setSpan] = useState<(typeof spans)[number]['id']>('365'), [all, setAll] = useState(false), { units } = s.profile, kept = weightsOf(s), line = kept.filter((x) => span === '0' || daysBetween(x.date, TODAY) < Number(span)).reverse(), last = kept[0], other = <Links><Link icon="heart" label="Other health numbers" testID="go-health" onPress={() => go('health')} /></Links>;
  if (!keepsWeight(s)) return <Paper testID="body-weight" back><Top title="Body weight" sub="You chose not to keep this. What you added before is still here if you change your mind." /><Button testID="weight-on" label="Keep it again" onPress={() => change('Body weight is back.', (f) => putWeights(f, { weightOff: false }))} />{other}</Paper>;
  return <Paper testID="body-weight" back footer={<Button testID="add-weight" icon="plus" label={last?.date === TODAY ? "Change today's weight" : "Add today's weight"} onPress={() => go('weigh')} />} under={kept.length ? <><Part title="Every one you added"><View>{(all ? kept : kept.slice(0, FEW)).map((x, i, list) => <Line key={x.date} last={i === list.length - 1} testID={`weight-${x.date}`} title={sayBody(x.lb, units)} sub={x.date === TODAY ? 'Today' : logDay(x.date)} right={<Icon name="pencil" tone="soft" box={18} />} spoken={`${sayBody(x.lb, units)}, ${logDay(x.date)}. Change it`} onPress={() => go('weigh', { date: x.date })} />)}</View>{kept.length > FEW && !all ? <Links><Link label={`See all ${kept.length}`} testID="all-weights" onPress={() => setAll(true)} /></Links> : null}</Part>{other}</> : other}>
    <Top title="Body weight" sub={last ? undefined : 'Nothing here yet. It can move a few pounds in a day, so it says more over weeks.'} />
    {last ? <><Words label="How far back" testID="weight-span" options={spans} value={span} onChange={setSpan} />{line.length > 1 ? <TrendLine key={span} about="Your weight" points={line.map((x) => ({ key: x.date, label: shortDate(x.date), value: x.lb }))} least={10} say={(v) => sayBody(v, units)} /> : <Txt>{`${sayBody(last.lb, units)} on ${shortDate(last.date)}. Add it once more and a line starts here.`}</Txt>}</> : null}
  </Paper>;
}
export function Weigh({ p }: { p: Params }) {
  const { s, back, set, change } = useForm(), { units } = s.profile, all = weightsOf(s), date = p.date ?? TODAY, was = all.find((w) => w.date === date), [lb, setLb] = useState(was?.lb ?? all[0]?.lb ?? 165), step = units === 'kg' ? 0.1 : 0.2, value = inUnits(lb, units), low = inUnits(60, units), high = inUnits(700, units), put = (n: number) => setLb(toPounds(Math.min(high, Math.max(low, Math.round(n * 10) / 10)), units));
  const save = () => { back(); change(`${sayBody(lb, units)} on ${shortDate(date)}.`, (f) => putWeights(f, { weights: [{ date, lb }, ...weightsOf(f).filter((w) => w.date !== date)].sort((a, b) => b.date.localeCompare(a.date)) })); };
  return <Below testID="weigh" footer={<Button testID="save-weight" label="Save" onPress={save} />}>
    <Txt tone="soft">{date === TODAY ? 'The same time of day works best, like first thing in the morning.' : logDay(date)}</Txt>
    <Ruler testID="weigh-number" label="Body weight" value={value.toFixed(1).replace(/\.0$/, '')} unit={units} onStep={(by) => setLb((x) => toPounds(Math.min(high, Math.max(low, Math.round((inUnits(x, units) + by * step) * 10) / 10)), units))} onType={(w) => { const n = Number(w.replace(',', '.').replace(/[^\d.]/g, '')); if (!Number.isFinite(n) || n < low || n > high) return false; put(n); return true; }} />
    <Words label="Units" testID="weigh-units" options={[{ id: 'lb', label: 'Pounds' }, { id: 'kg', label: 'Kilograms' }]} value={units} onChange={(u) => set((f) => ({ ...f, profile: { ...f.profile, units: u } }))} />
    <Links>{was ? <Link icon="trash-2" tone="stop" testID="delete-weight" label="Delete this one" onPress={() => { back(); change('Weight deleted.', (f) => putWeights(f, { weights: weightsOf(f).filter((w) => w.date !== date) })); }} /> : <Link testID="weight-off" label="I would rather not keep my weight" onPress={() => { back(); change('Body weight is off. Nothing was deleted.', (f) => putWeights(f, { weightOff: true })); }} />}</Links>
  </Below>;
}
/** Numbers from the phone, each with its own week under it. */
export function Health() {
  const { s, go } = useForm(), styles = useStyles(), { roomy } = useLook(), kept = keptOf(s), on = allowed(s.areas) ? readIds.filter((x) => kept.reads.includes(x)) : [], [open, setOpen] = useState<ReadId | null>(null), last = keepsWeight(s) ? weightsOf(s)[0] : undefined;
  return <Paper testID="health" back footer={on.length ? undefined : <Button icon="heart" testID="choose-reads" label="Choose what Form can read" onPress={() => go('reads')} />} under={<Part title="Body weight"><Line last testID="go-weight" title={last ? sayBody(last.lb, s.profile.units) : keepsWeight(s) ? 'Not added yet' : 'You are not keeping this'} sub={last ? logDay(last.date) : undefined} right={<Icon name="chevron-right" tone="soft" />} onPress={() => go('body-weight')} /></Part>}>
    <Top title="Health numbers" sub={on.length ? 'Only you see these. They never change your plan. How you feel does.' : 'Form can show your sleep, resting heart rate and steps here. Right now it reads nothing from your phone.'} />
    {on.filter((x) => reads[x].days.length).map((x) => { const r = reads[x], n = r.days.length, date = (i: number) => addDays(TODAY, i - n + (x === 'steps' ? 0 : 1)); return <View key={x} style={styles.read}><Tap testID={`read-${x}`} open={open === x} label={`${r.name}, ${r.say(r.days[n - 1])}. ${usual(x)}`} onPress={() => setOpen(open === x ? null : x)} style={[styles.head, roomy && styles.tall]}><View style={styles.grow}><Txt role="bodyStrong">{r.name}</Txt><Txt role="meta" tone="soft">{usual(x)}</Txt></View><Txt role="value" digits>{r.say(r.days[n - 1]).replace(' beats a minute', '')}</Txt></Tap>
      {open === x ? <Arrive fast><TrendLine about={r.each} points={r.days.map((value, i) => ({ key: date(i), label: shortDate(date(i)), value }))} say={r.say} /></Arrive> : null}</View>; })}
    {on.includes('weight') ? <Txt tone="soft">New weights from your scale join your own.</Txt> : null}
    {on.length ? <Links><Link testID="change-reads" label="Change what Form can read" onPress={() => go('reads')} /></Links> : null}
  </Paper>;
}
export function Reads() {
  const { s, back, change } = useForm(), kept = keptOf(s), was = allowed(s.areas) ? kept.reads : [], [on, setOn] = useState<string[]>(was), none = !on.length, fresh = !was.length;
  const save = () => { back(); change(none ? 'Form reads nothing from your phone.' : 'Your numbers are in Form now.', (f) => keep({ ...f, areas: { ...f.areas, account: { ...f.areas.account, health: !none } } }, { reads: on })); };
  return <Below testID="reads" footer={<Button testID="save-reads" disabled={none && fresh} label={none ? (fresh ? 'Turn one on first' : 'Read nothing') : fresh ? 'Ask my phone' : 'Save'} onPress={save} />}>
    <Txt tone="soft">{fresh ? 'Your phone asks you next. You can say no to any of them there.' : 'Turn one off and Form stops reading it and clears it from here.'}</Txt>
    <View>{readIds.map((x) => <Switch key={x} testID={`allow-${x}`} title={reads[x].name} sub={reads[x].sub} on={on.includes(x)} onChange={(yes) => setOn(yes ? [...on, x] : on.filter((y) => y !== x))} />)}</View>
  </Below>;
}
const useStyles = makeStyles(() => ({ read: { gap: space.s16 }, head: { flexDirection: 'row', alignItems: 'center', gap: space.s16, minHeight: space.s64 }, tall: { flexDirection: 'column', alignItems: 'flex-start', gap: space.s4 }, grow: { flex: 1, minWidth: 0 } }));
