// 8. Clinical: sort what arrived. With Apple Health on, most things are already here; what is missing is how they felt. One
// tap counts a thing and says that. Doubles are laid side by side. Learned from matching receipts in an expense tracker.
import { useState } from 'react';
import { View } from 'react-native';
import { Icon, type IconName } from '../../shared/icons';
import { accept, addEntry, after, answer, cap, clock, countArrival, dayName, editEntry, EFFORTS, EMPTY, entryFrom, keepPlan, KINDS, kindOf, leaveOut, long, notSame, PARTS, partList, planNow, removeEntry, sameThing, sources, START, total, when, type Arrival, type Effort, type Entry, type Part, type State } from './core';
import { back, between, bottom, box, Btn, center, Done, edge, Field, fill, gap, high, IconBtn, Link, Many, middle, pad, Page, Panel, Pick, Press, Rise, round, row, SeeSomeone, shrink, Step, T, Tabs, top, useAnnounce, useColors, useLog, useRadius, useScale, useSide, wide, wrap } from './kit';
import { z } from './tokens';

const ARRIVED: Arrival[] = [
  { id: 'h-walk', kind: 'walk', name: 'Outdoor walk', day: -1, at: 10.2, minutes: 84, state: 'new' }, { id: 'h-tennis', kind: 'tennis', name: 'Tennis', day: 0, at: 9.5, minutes: 72, state: 'new' },
  { id: 'h-yoga', kind: 'yoga', name: 'Yoga', day: -2, at: 18, minutes: 55, state: 'new' }, { id: 'h-short', kind: 'walk', name: 'Outdoor walk', day: 0, at: 7.75, minutes: 11, state: 'new' },
];
const BASE: State = { ...START, arrivals: ARRIVED, entries: [entryFrom({ kind: 'yoga', name: 'Yoga class', day: -2, minutes: 60, effort: 'easy', at: 18 }, 'y1', 0), ...START.entries.filter((e) => e.day > -7 && e.kind !== 'yoga')] };
const sorted = (s: State): State => after(s, (x) => countArrival(x, 'h-walk', 'medium'), (x) => countArrival(x, 'h-tennis', 'hard'), (x) => sameThing(x, 'y1', 'h-yoga', false), (x) => leaveOut(x, 'h-short'));
type Start = { s: State; mode: 'log' | 'sort'; at?: string; add?: boolean; open?: string };
export const states: Record<string, () => Start> = {
  start: () => ({ s: BASE, mode: 'log' }), sort: () => ({ s: BASE, mode: 'sort' }), health: () => ({ s: after(BASE, (x) => countArrival(x, 'h-walk', 'medium'), (x) => countArrival(x, 'h-tennis', 'hard')), mode: 'sort' }), short: () => ({ s: after(BASE, (x) => sameThing(countArrival(countArrival(x, 'h-walk', 'medium'), 'h-tennis', 'hard'), 'y1', 'h-yoga', false)), mode: 'sort' }),
  added: () => ({ s: sorted(BASE), mode: 'log' }), changed: () => ({ s: after(BASE, sorted, (x) => accept(x, 'e12', 'lighter')), mode: 'log' }), hand: () => ({ s: sorted(BASE), mode: 'log', add: true }), later: () => ({ s: after(BASE, sorted, (x) => accept(x, 'e12', 'lighter')), mode: 'log', open: 'e12' }),
  pain: () => ({ s: after(BASE, sorted, (x) => editEntry(x, 'e12', { pain: true, painAt: ['shoulders'] })), mode: 'log', open: 'e12' }), empty: () => ({ s: { ...EMPTY }, mode: 'log' }),
};
const fromIcon = (e: Entry): IconName => (e.health ? 'heart' : 'pencil');

export default function V8({ state }: { state: string }) {
  const [start] = useState(() => (states[state] ?? states.start)()), { s, act, undo } = useLog(start.s), c = useColors(), r = useRadius(), { big } = useScale(), { line, item: part } = useSide();
  const [mode, setMode] = useState(start.mode), [open, setOpen] = useState<string | null>(start.open ?? null), [adding, setAdding] = useState(!!start.add), [form, setForm] = useState<{ kind: string | null; name: string; day: number; minutes: number; parts: Part[] }>({ kind: 'boxes', name: 'Moving boxes', day: 0, minutes: 120, parts: [] }), [own, setOwn] = useState(false), [asking, setAsking] = useState(false);
  useAnnounce(`${mode}-${s.arrivals.filter((x) => x.state === 'new').length}`);
  const waiting = s.health ? s.arrivals.filter((x) => x.state === 'new' && !(s.skipShort && x.kind === 'walk' && x.minutes < 15)) : [], item = waiting[0], yours = item ? s.entries.find((e) => !e.health && e.day === item.day && kindOf(e.kind)?.health === item.kind) : undefined;
  const entries = [...s.entries].sort((a, b) => b.day - a.day || (b.at ?? 0) - (a.at ?? 0)), plan = planNow(s), counted = s.arrivals.filter((x) => x.state === 'counted').length, matched = s.arrivals.filter((x) => x.state === 'same').length, out = s.arrivals.filter((x) => x.state === 'out').length;
  const asks = entries.filter((e) => e.day >= -1).map((e) => ({ e, a: answer(s, e) })).find(({ e, a }) => a.kind === 'change' && !s.kept.includes(e.id)), changed = plan.find((w) => w.change);
  const step = (label: string, fn: (x: State) => State) => { act(label, 'sort', fn); if (waiting.length <= 1) setMode('log'); };

  if (mode === 'sort' && item) return (
    <Page style={gap(18)} head={<View style={[between, pad(0, 8)]}><IconBtn name="x" label="Close, sort the rest later" onPress={() => setMode('log')} /><T as="smallStrong">{waiting.length} to sort</T><View style={wide(48)} /></View>}
      foot={<View style={[pad(6, 22), high(56), { justifyContent: 'center' }]}>{s.undo?.where === 'sort' ? <Done text={s.undo.label} onUndo={undo} /> : <T as="small" tone="soft" style={middle}>Closing keeps the rest here for later.</T>}</View>}>
      <Rise id={item.id} style={gap(18)}>
        <View style={[round(r.panel), back(c.quiet), pad(22, 22), gap(2)]}>
          <View style={[row, gap(8)]}><Icon name="heart" size={17} color={c.soft} /><T as="small" tone="soft">From Apple Health</T></View>
          <View style={[row, { alignItems: 'baseline', gap: z.s8 }]}><T as="number">{item.minutes}</T><T as="head">min</T></View>
          <T as="head">{item.name}</T><T tone="soft">{cap(when(item.day, 0))}, {clock(item.at)} to {clock(item.at + item.minutes / 60)}</T>
        </View>
        {yours ? <>
          <View style={[round(r.panel), pad(16, 22), gap(2), edge(c.line)]}><View style={[row, gap(8)]}><Icon name="pencil" size={16} color={c.soft} /><T as="small" tone="soft">You added this yourself</T></View><T as="head">{yours.name}, {long(yours.minutes)}</T><T tone="soft">{cap(when(yours.day, 0))}, {yours.at ? `around ${clock(yours.at)}, ` : ''}felt {yours.effort}</T></View>
          <T as="head">Is this the same class?</T>
          <View style={gap(8)}><Btn label={`Same. Count once, ${item.minutes} min`} onPress={() => step('Matched, with Apple Health’s length', (x) => sameThing(x, yours.id, item.id, true))} /><Btn kind="soft" label={`Same. Keep my ${long(yours.minutes)}`} onPress={() => step('Matched, with your length', (x) => sameThing(x, yours.id, item.id, false))} /><Btn kind="line" label="No, count both" onPress={() => step('Both counted', (x) => countArrival(x, item.id, null))} /></View>
        </> : <>
          <View style={gap(10)}><T as="head">Count it. How did it feel?</T><View style={line}>{EFFORTS.map((f) => <Btn key={f.id} style={[part, high(64)]} label={f.name} a11y={`Count it, ${f.name}`} onPress={() => step(`${item.name} counted, ${f.id}`, (x) => countArrival(x, item.id, f.id))} />)}</View></View>
          <View style={line}><Btn kind="soft" style={part} label="Count, not rated" onPress={() => step(`${item.name} counted`, (x) => countArrival(x, item.id, null))} /><Btn kind="soft" style={part} label="Leave it out" onPress={() => step(`${item.name} left out`, (x) => leaveOut(x, item.id))} /></View>
          {item.kind === 'walk' && item.minutes < 15 ? <Link label="Always leave out walks under 15 min" icon="settings-2" onPress={() => step('Short walks are left out from now on', (x) => ({ ...leaveOut(x, item.id), skipShort: true }))} /> : <T as="small" tone="soft">Apple Health can’t tell how hard it was. Without that, your plan stays as it is.</T>}
        </>}
      </Rise>
    </Page>
  );

  const add = (effort: Effort | null) => { act('Added', 'log', (x) => addEntry(x, entryFrom({ ...form, effort, name: form.name || 'Something else' }, `e${x.n + 1}`, 0))); setAdding(false); setOwn(false); };
  return (
    <Page style={gap(16)} foot={<Tabs now="Progress" />} onTop={adding ? (
      <Panel label="add by hand" onClose={() => setAdding(false)}>
        <View><T as="head">Add by hand</T><T as="small" tone="soft">For what no watch or phone can see.</T></View>
        {own ? <Field autoFocus accessibilityLabel="Name it" placeholder="Name it" value={form.name} onChangeText={(t) => setForm((f) => ({ ...f, kind: null, name: cap(t) }))} /> : <Pick label="What" value={form.kind} onPick={(k) => setForm((f) => ({ ...f, kind: k, name: kindOf(k)!.name, minutes: kindOf(k)!.minutes, parts: [] }))} options={KINDS.filter((k) => !['tennis', 'yoga'].includes(k.id)).slice(0, 5).map((k) => ({ id: k.id, name: k.name }))} />}
        <Link style={top(-8)} label={own ? 'Choose from the list' : 'Something else'} onPress={() => { setOwn(!own); setForm((f) => ({ ...f, kind: own ? 'boxes' : null, name: own ? 'Moving boxes' : '' })); }} />
        {own ? <Many<Part> label="Parts" value={form.parts} onChange={(parts) => setForm((f) => ({ ...f, parts }))} options={PARTS.map((p) => ({ id: p.id, name: cap(p.name) }))} /> : null}
        <View style={[row, gap(12), wrap]}><Pick label="Day" value={form.day} onPick={(day) => setForm((f) => ({ ...f, day }))} options={[{ id: 0, name: 'Today' }, { id: -1, name: 'Yesterday' }]} /><Step style={[fill, wide(180)]} label="Length" value={long(form.minutes)} onLess={() => setForm((f) => ({ ...f, minutes: Math.max(15, f.minutes - 15) }))} onMore={() => setForm((f) => ({ ...f, minutes: Math.min(480, f.minutes + 15) }))} /></View>
        <T as="smallStrong">Add it. How did it feel?</T><View style={line}>{EFFORTS.map((f) => <Btn key={f.id} style={part} label={f.name} a11y={`Add it, ${f.name}`} off={own && !form.name} onPress={() => add(f.id)} />)}</View><Btn kind="soft" label="Add without rating" off={own && !form.name} onPress={() => add(null)} />
      </Panel>) : null}>
      <View style={between}><T as="title">Outside Form</T><IconBtn name="plus" label="Add by hand" tone="accent" onPress={() => setAdding(true)} /></View>
      {!s.health ? (
        <View style={[round(r.panel), back(c.quiet), pad(18, 20), gap(10)]}><T as="head">Let things arrive by themselves</T><T>If you turn on Apple Health, walks and classes your phone or watch records show up here to sort. Form reads what it was, when and how long. It never writes anything back.</T>{asking ? <Rise style={gap(8)}><T as="smallStrong">Turn it on?</T><View style={[row, gap(8)]}><Btn style={fill} label="Turn on" onPress={() => { act('Apple Health is on', 'log', (x) => ({ ...x, health: true, arrivals: ARRIVED.filter((q) => q.id !== 'h-yoga') })); setAsking(false); }} /><Btn style={fill} kind="line" label="Not now" onPress={() => setAsking(false)} /></View></Rise> : <Btn kind="field" label="Turn on Apple Health" icon="heart" onPress={() => setAsking(true)} />}</View>
      ) : waiting.length ? (
        <Press label={`${waiting.length} to sort`} onPress={() => setMode('sort')} down={c.tintDown} style={[between, gap(12), round(r.panel), back(c.tint), pad(16, 20)]}><View style={[row, gap(14), shrink]}><T as="number" tone="accent">{waiting.length}</T><View style={shrink}><T as="strong">to sort</T><T as="small">One tap each, from Apple Health</T></View></View><View style={[center, box(44), round(22), back(c.accent)]}><Icon name="arrow-right" size={22} color={c.onAccent} /></View></Press>
      ) : counted + matched + out ? <View style={[row, gap(22), wrap]}>{[[counted, 'counted'], [matched, 'matched'], [out, 'left out']].map(([n, t]) => <View key={t} style={[row, { alignItems: 'baseline', gap: z.s6 }]}><T as="title">{n}</T><T as="small" tone="soft">{t}</T></View>)}</View> : null}
      {s.undo && ['log', 'sort'].includes(s.undo.where) ? <Done text={s.undo.label} onUndo={undo} /> : null}
      {asks && asks.a.kind === 'change' && !changed ? <Rise style={[round(r.panel), back(c.tint), pad(16, 20), gap(10)]}><View style={[row, gap(10), wrap]}><T as="title">{asks.a.from}</T><Icon name="arrow-right" size={20} color={c.soft} /><T as="title" tone="accent">{asks.a.to}</T><T as="strong">sets {when(asks.a.workout.day, 0)}?</T></View><T>{asks.a.why}</T><View style={[wrap, gap(8)]}><Btn label={`Make it ${asks.a.to}`} onPress={() => act(null, '', (x) => accept(x, asks.e.id, 'lighter'))} />{asks.a.laterDay !== null ? <Btn kind="field" label={`${dayName(asks.a.laterDay)} instead`} onPress={() => act(null, '', (x) => accept(x, asks.e.id, 'later'))} /> : null}<Btn kind="field" label={`Keep ${asks.a.from}`} onPress={() => act(null, '', (x) => keepPlan(x, asks.e.id))} /></View></Rise>
        : changed ? <View style={[between, gap(10), round(r.panel), back(c.tint), pad(12, 20)]}><View style={shrink}><T as="strong">{changed.name}, {dayName(changed.day)}</T><T as="small">{changed.change!.how === 'later' ? `Moved from ${dayName(changed.was.day)}` : `${total(changed)} sets instead of ${changed.was.sets}`}</T></View><Link label="Undo" icon="undo-2" onPress={() => act(null, '', (x) => ({ ...keepPlan(x, changed.change!.by), kept: [] }))} /></View> : null}
      <View>{entries.length ? entries.map((e) => { const on = open === e.id; return (
        <View key={e.id} style={on ? [round(r.panel), back(c.field), edge(c.line), pad(6, 16), bottom(8), { marginHorizontal: -z.s16 }] : null}>
          <Press label={`${e.name}, ${when(e.day, 0)}, ${long(e.minutes)}`} open={on} onPress={() => setOpen(on ? null : e.id)} style={[big ? { alignItems: 'flex-start' } : row, gap(12), high(56)]}>
            <View style={[center, round(12), back(c.quiet), { width: z.s38, height: z.s38 }]}><Icon name={fromIcon(e)} size={17} color={c.soft} /></View>
            <View style={big ? undefined : fill}><T as="strong">{e.name}</T><T as="small" tone="soft">{cap(when(e.day, 0))}{e.effort ? `, ${e.effort}` : ', not rated'}{e.weekly ? ', weekly' : ''}</T></View><T as="strong">{e.minutes ? (e.minutes < 90 ? `${e.minutes} min` : long(e.minutes)) : ''}</T>
          </Press>
          {on ? <Rise style={[gap(12), pad(6, 0)]}>
            {e.pain ? <SeeSomeone where={partList(e.painAt)} /> : <Pick label="How it felt" options={EFFORTS} value={e.effort} onPick={(effort) => act(null, '', (x) => editEntry(x, e.id, { effort }))} itemStyle={fill} />}
            <Step label="Length" value={cap(long(e.minutes))} onLess={() => act(null, '', (x) => editEntry(x, e.id, { minutes: Math.max(5, (e.minutes ?? 60) - 5) }))} onMore={() => act(null, '', (x) => editEntry(x, e.id, { minutes: (e.minutes ?? 55) + 5 }))} />
            <T as="small">{sources(e)}{e.parts.length ? ` Parts: ${partList(e.parts)}.` : ''}</T>
            <View style={[wrap, { columnGap: z.s20 }]}>{e.health && s.arrivals.find((x) => x.id === e.health)?.state === 'same' ? <Link label="Take apart" onPress={() => act('Taken apart', 'log', (x) => notSame(x, e.id))} /> : null}<Link label={e.weekly ? 'Not weekly' : `Every ${dayName(e.day)}`} icon="repeat" onPress={() => act(null, '', (x) => editEntry(x, e.id, { weekly: !e.weekly }))} /><Link label={e.pain ? 'No pain' : 'It hurt'} onPress={() => act(null, '', (x) => editEntry(x, e.id, { pain: !e.pain, painAt: [] }))} /><Link label="Delete" icon="trash-2" tone="soft" onPress={() => { act(e.health ? 'Deleted. It’s back in the pile to sort' : 'Deleted', 'log', (x) => removeEntry(x, e.id)); setOpen(null); }} /></View>
          </Rise> : null}
        </View>
      ); }) : <T tone="soft">Nothing added yet.</T>}</View>
      {s.skipShort ? <View style={[between, gap(10)]}><T as="small" tone="soft" style={shrink}>Walks under 15 min are left out.</T><Link label="Stop that" onPress={() => act('Short walks arrive again', 'log', (x) => ({ ...x, skipShort: false, arrivals: x.arrivals.map((q) => (q.minutes < 15 && q.state === 'out' ? { ...q, state: 'new' } : q)) }))} /></View> : null}
    </Page>
  );
}
