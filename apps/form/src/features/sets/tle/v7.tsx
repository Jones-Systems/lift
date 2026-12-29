// 7. Refined: what you always do. You tell Form once about tennis on Tuesdays, the whole week makes room for it, and from
// then on it is taken as done. You only speak up when it was different. Learned from standing orders at a bank.
import { useState } from 'react';
import { View } from 'react-native';
import { Icon } from '../../shared/icons';
import { accept, addEntry, after, answer, cap, clash, dateOf, dayName, editEntry, EFFORTS, EMPTY, entryFrom, homeWeek, keepPlan, kindOf, KINDS, long, PARTS, partList, planNow, removeEntry, START, total, weekAround, weekdayName, weekdayOf, when, WORKOUTS, type Effort, type Entry, type Part, type Regular, type State, type Workout, type WorkoutId } from './core';
import { back, between, bottom, Btn, Done, Field, fill, gap, high, IconBtn, Link, Many, pad, Page, Pick, Press, Rise, round, row, SeeSomeone, shrink, Step, T, Tabs, top, useAnnounce, useColors, useLog, useRadius, useScale, useSide, wide, wrap } from './kit';
import { z } from './tokens';

type Mode = 'home' | 'new' | 'fit' | 'one' | 'odd';
type Start = { s: State; mode: Mode; draft?: Draft; focus?: string };
type Draft = { kind: string | null; name: string; weekday: number; minutes: number; effort: Effort; parts: Part[] };
const TENNIS: Draft = { kind: 'tennis', name: 'Tennis', weekday: 1, minutes: 75, effort: 'hard', parts: ['legs', 'shoulders', 'arms'] };
const IDS: WorkoutId[] = ['mon', 'wed', 'fri', 'sun'];
/** The usual week keeps Monday's workout too; only days still ahead can move this week. */
const orderFrom = (days: Record<WorkoutId, number>): State['order'] => Object.fromEntries(IDS.filter((id) => id !== 'mon' && days[id] - 1 > 0).map((id) => [id, days[id] - 1]));
const without = (changes: State['changes'], by: string): State['changes'] => Object.fromEntries(Object.entries(changes).filter(([, v]) => v?.by !== by));
const sum = (n: readonly number[]): number => n.reduce((a, b) => a + b, 0);
/** One set less of everything that uses the same parts. */
const easier = (w: Workout, parts: readonly Part[]): number[] => w.moves.map((m) => (m.parts.some((p) => parts.includes(p)) ? Math.max(1, m.sets - 1) : m.sets));
const usual = (d: Draft, id: string): Regular => ({ id, ...d, odd: {} });
const join = (s: State, d: Draft, fit: boolean): State => { const regulars = [...s.regulars, usual(d, `r${s.n + 1}`)]; return { ...s, n: s.n + 1, regulars, order: fit ? orderFrom(weekAround(regulars)) : s.order }; };
const BASE: State = { ...START, regulars: [{ id: 'r0', kind: 'physio', name: 'Physio exercises', weekday: 5, minutes: 15, effort: 'easy', parts: ['hips', 'core'], odd: {} }] };
const boxes = (s: State): State => addEntry(s, entryFrom({ kind: 'boxes', name: 'Moving boxes', day: 0, minutes: 240, effort: 'hard' }, 'e1', 0));
export const states: Record<string, () => Start> = {
  start: () => ({ s: BASE, mode: 'home' }), new: () => ({ s: BASE, mode: 'new', draft: TENNIS }), fit: () => ({ s: BASE, mode: 'fit', draft: TENNIS }), added: () => ({ s: join(BASE, TENNIS, true), mode: 'home' }), odd: () => ({ s: join(BASE, TENNIS, true), mode: 'odd', focus: 'r11' }),
  once: () => ({ s: BASE, mode: 'one' }), changed: () => ({ s: after(BASE, boxes, (s) => accept(s, 'e1', 'lighter')), mode: 'home' }), health: () => ({ s: join(BASE, TENNIS, true), mode: 'home' }), empty: () => ({ s: EMPTY, mode: 'home' }), later: () => ({ s: join(BASE, TENNIS, true), mode: 'odd', focus: 'r11' }),
};

export default function V7({ state }: { state: string }) {
  const [start] = useState(() => (states[state] ?? states.start)()), { s, act, undo } = useLog(start.s), c = useColors(), r = useRadius();
  const [mode, setMode] = useState<Mode>(start.mode), [draft, setDraft] = useState<Draft>(start.draft ?? { ...TENNIS, kind: null, name: '' }), [focus, setFocus] = useState<string | null>(start.focus ?? null), [naming, setNaming] = useState(false), [mine, setMine] = useState<Record<WorkoutId, number> | null>(null), [moving, setMoving] = useState<WorkoutId | null>(null), [pickDay, setPickDay] = useState(0), [picked, setPicked] = useState<string | null>(null), { big } = useScale(), { line, item } = useSide(), slim = big ? undefined : [fill, wide(38), pad(9, 2)];
  useAnnounce(mode);
  const reg = s.regulars.find((x) => x.id === focus) ?? null, home = homeWeek(), now: Record<WorkoutId, number> = { ...home, ...Object.fromEntries(Object.entries(s.order).map(([k, d]) => [k, weekdayOf(d as number)])) } as Record<WorkoutId, number>;
  const fitted = weekAround([...s.regulars, draft]), days = mine ?? fitted, changed = IDS.filter((id) => days[id] !== now[id]), name = (id: WorkoutId) => WORKOUTS.find((w) => w.id === id)!.name;
  const today = s.regulars.filter((x) => x.weekday === 1), arrival = s.arrivals.find((x) => x.day === 0), one = s.entries.filter((e) => e.day >= -1).slice(-1)[0] ?? null, a = one ? answer(s, one) : null, plan = planNow(s);
  const choose = (kind: string) => { const k = kindOf(kind)!; setDraft((d) => ({ ...d, kind, name: k.name, minutes: k.minutes, parts: k.parts, effort: kind === 'yoga' || kind === 'physio' ? 'easy' : kind === 'walk' ? 'medium' : 'hard' })); };
  const patch = (id: string, p: Partial<Regular>, label: string | null = null) => act(label, 'regular', (x) => { const regulars = x.regulars.map((q) => (q.id === id ? { ...q, ...p } : q)); return { ...x, regulars, order: p.weekday === undefined && p.effort === undefined ? x.order : orderFrom(weekAround(regulars)) }; });
  const head = (title: string, to: Mode = 'home') => <View style={[row, pad(0, 8)]}><IconBtn name="chevron-left" label="Back" onPress={() => { setMode(to); setMoving(null); }} /><T as="small" tone="soft">{title}</T></View>;
  /** One week as it runs: workouts and regular things in one list, none of them more important than the other. */
  const week = (at: Record<WorkoutId, number>, regs: readonly Pick<Regular, 'weekday' | 'name' | 'minutes'>[], from: Record<WorkoutId, number> | null, tap?: (id: WorkoutId) => void, tapReg?: (i: number) => void) => (
    <View>{[0, 1, 2, 3, 4, 5, 6].map((d) => { const ws = IDS.filter((id) => at[id] === d), rs = regs.map((x, i) => ({ x, i })).filter(({ x }) => x.weekday === d), gone = from ? IDS.filter((id) => from[id] === d && at[id] !== d) : []; return (
      <View key={d} style={[row, gap(14), { alignItems: 'flex-start' }, high(46)]}>
        <T as="small" tone={d === 1 && mode === 'home' ? 'accent' : 'soft'} style={{ width: big ? z.s62 : z.s44, paddingTop: z.s11 }}>{weekdayName(d).slice(0, big ? 2 : 3)}</T>
        <View style={fill}>
          {ws.map((id) => { const fresh = from && from[id] !== d; const body = <View style={[row, gap(8), wrap]}><T as="head" tone={fresh ? 'accent' : 'ink'}>{name(id)}</T>{fresh ? <T as="small" tone="accent">was {weekdayName(from![id])}</T> : null}</View>; return tap ? <Press key={id} label={`${name(id)}, ${weekdayName(d)}. Move it`} onPress={() => tap(id)} open={moving === id} style={[high(44), moving === id && [back(c.tint), round(10), { marginHorizontal: -z.s8, paddingHorizontal: z.s8 }]]}>{body}</Press> : <View key={id} style={[high(44), { justifyContent: 'center' }]}>{body}</View>; })}
          {rs.map(({ x, i }) => {
            const style = [!big && row, gap(8), high(44)];
            const activity = <>
              <View style={[!big && shrink, round(10), pad(3, 10), back(c.tint)]}><T as="strong">{x.name}</T></View>
              <T as="small" tone="soft">{long(x.minutes)}</T>
            </>;
            return tapReg ? <Press key={`r${i}`} label={`${x.name}, every ${weekdayName(d)}. Open`} onPress={() => tapReg(i)} style={style}>{activity}</Press>
              : <View key={`r${i}`} style={style}>{activity}</View>;
          })}
          {!ws.length && !rs.length ? <T tone="soft" style={{ paddingTop: z.s9, opacity: gone.length ? 0.6 : 1 }}>{gone.length ? 'Free now' : 'Free'}</T> : null}
        </View>
      </View>
    ); })}</View>
  );
  const why = (id: WorkoutId): string => { const w = WORKOUTS.find((x) => x.id === id)!, shared = draft.parts.filter((p) => w.moves.some((m) => m.parts.includes(p))); return clash(draft.parts, w) ? `${w.name} moves to ${weekdayName(days[id])}, so your ${partList(shared)} get a day between it and ${draft.name.toLowerCase()}.` : `${w.name} moves to ${weekdayName(days[id])} to make space.`; };

  if (mode === 'new') return (
    <Page style={gap(20)} head={head('Your usual week')} foot={<View style={pad(8, 22)}><Btn label="See what it does to the week" off={draft.name.trim().length < 2} onPress={() => { setMine(null); setMode('fit'); }} /></View>}>
      <T as="title">What do you always do?</T>
      {naming ? <Field autoFocus accessibilityLabel="Name it" placeholder="For example, choir and the walk home" value={draft.kind ? '' : draft.name} onChangeText={(t) => setDraft((d) => ({ ...d, kind: null, name: cap(t) }))} /> : <Pick label="What" value={draft.kind} onPick={choose} options={['tennis', 'yoga', 'walk', 'swim', 'garden', 'child', 'physio'].map((k) => ({ id: k, name: kindOf(k)!.name }))} />}
      <Link style={top(-10)} label={naming ? 'Choose from the list' : 'Something else'} onPress={() => { setNaming(!naming); setDraft((d) => ({ ...d, kind: null, name: '', parts: [] })); }} />
      {draft.name ? <Rise style={gap(18)}>
        <View style={gap(8)}><T as="strong">On which day?</T><Pick label="Weekday" style={gap(5)} itemStyle={slim} value={draft.weekday} onPick={(weekday) => setDraft((d) => ({ ...d, weekday }))} options={[0, 1, 2, 3, 4, 5, 6].map((d) => ({ id: d, name: weekdayName(d).slice(0, 3) }))} /></View>
        <View style={gap(8)}><T as="strong">How does it usually feel?</T><Pick label="Usual effort" value={draft.effort} onPick={(effort) => setDraft((d) => ({ ...d, effort }))} options={EFFORTS} itemStyle={fill} /></View>
        {!draft.kind ? <View style={gap(8)}><T as="strong">What does it work?</T><Many<Part> label="Parts" value={draft.parts} onChange={(parts) => setDraft((d) => ({ ...d, parts }))} options={PARTS.map((p) => ({ id: p.id, name: cap(p.name) }))} /></View> : null}
        <Step label="Usual length" value={cap(long(draft.minutes))} onLess={() => setDraft((d) => ({ ...d, minutes: Math.max(15, d.minutes - 15) }))} onMore={() => setDraft((d) => ({ ...d, minutes: Math.min(360, d.minutes + 15) }))} />
      </Rise> : null}
    </Page>
  );
  if (mode === 'fit') return (
    <Page style={gap(14)} head={head('Change the details', 'new')} foot={<View style={[pad(8, 22), gap(8)]}><Btn label={changed.length ? 'Use this week from now on' : 'Add it'} onPress={() => { act(`${draft.name} added every ${weekdayName(draft.weekday)}`, 'regular', (x) => { const n = join(x, draft, true); return mine ? { ...n, order: orderFrom(mine) } : n; }); setMode('home'); }} />{changed.length ? <Btn kind="soft" label="Add it, leave my workouts alone" onPress={() => { act(`${draft.name} added. Your workouts stay where they were`, 'regular', (x) => join(x, draft, false)); setMode('home'); }} /> : null}</View>}>
      <T as="title">{changed.length ? `A week with room for ${draft.name.toLowerCase()}` : `${draft.name} fits as it is`}</T>
      {changed.length ? <T>{changed.map(why).join(' ')}</T> : <T>{draft.effort === 'easy' ? 'It usually feels easy, so your workouts can stay where they are.' : 'There’s already space around it, so your workouts can stay where they are.'}</T>}
      {week(days, [...s.regulars, draft], now, (id) => setMoving(moving === id ? null : id))}
      {moving ? <Rise id={moving} style={gap(8)}><T as="smallStrong">Put {name(moving)} on</T><Pick label="Day" style={gap(5)} itemStyle={slim} value={days[moving]} options={[0, 1, 2, 3, 4, 5, 6].map((d) => ({ id: d, name: weekdayName(d).slice(0, 3) }))} onPick={(d) => { const other = IDS.find((id) => id !== moving && days[id] === d), next = { ...days, [moving]: d }; if (other) next[other] = days[moving]; setMine(next); }} />{mine ? <Link label="Back to Form’s suggestion" icon="undo-2" onPress={() => { setMine(null); setMoving(null); }} /> : null}</Rise> : <T as="small" tone="soft">Tap a workout to choose its day yourself.</T>}
    </Page>
  );
  if (mode === 'odd' && reg) { const what = reg.odd[0], eased = plan.find((x) => x.change?.by === reg.id), soon = plan.find((x) => !x.done && x.day > 0 && clash(reg.parts, x) > 0); return (
    <Page style={gap(20)} head={head('Your usual week')}>
      <View><T as="title">{reg.name}, every {weekdayName(reg.weekday)}</T><T tone="soft">{cap(long(reg.minutes))}, usually {reg.effort}. Works your {partList(reg.parts) || 'body'}.</T></View>
      <View style={gap(10)}><T as="head">Lately</T>
        {[0, -7, -14].map((d) => ({ d, day: reg.weekday - 1 + d })).filter(({ day }) => day <= 0).map(({ d, day }) => { const o = reg.odd[day], first = d === 0; return <View key={d} style={gap(8)}><View style={[between, gap(10)]}><T style={shrink}>{first ? cap(when(day, 0)) : dateOf(day)}</T><T tone={o ? 'accent' : 'soft'}>{o === 'missed' ? 'Didn’t go' : o === 'more' ? 'More than usual' : o === 'less' ? 'Less than usual' : first ? 'Taken as usual' : 'As usual'}</T></View>{first ? <Pick label="How was it this time" style={gap(6)} itemStyle={big ? undefined : pad(9, 11)} value={what ?? 'usual'} onPick={(v) => act(null, 'odd', (x) => ({ ...x, changes: without(x.changes, reg.id), regulars: x.regulars.map((q) => (q.id === reg.id ? { ...q, odd: v === 'usual' ? {} : { ...q.odd, [day]: v as 'missed' } } : q)) }))} options={[{ id: 'usual', name: 'As usual' }, { id: 'missed', name: 'Didn’t go' }, { id: 'more', name: 'More' }, { id: 'less', name: 'Less' }]} /> : null}</View>; })}
        {what === 'missed' ? <T as="small">Then nothing is counted for today, and your workouts stay where they are.</T> : what === 'more' && soon ? eased ? <View style={[between, gap(10), pad(8, 16), round(r.panel), back(c.tint)]}><View style={shrink}><T as="strong">{eased.name}, {dayName(eased.day)}</T><T as="small">{total(eased)} sets instead of {eased.was.sets}</T></View><Link label="Undo" icon="undo-2" onPress={() => act(null, 'odd', (x) => ({ ...x, changes: without(x.changes, reg.id) }))} /></View>
          : <View style={gap(8)}><T as="small">{soon.name} on {dayName(soon.day)} uses your {partList(reg.parts.filter((p) => soon.moves.some((m) => m.parts.includes(p))))} too. After more than usual, it could be lighter.</T><Btn kind="soft" label={`Make it ${sum(easier(soon, reg.parts))} sets, not ${total(soon)}`} onPress={() => act(null, 'odd', (x) => ({ ...x, changes: { ...x.changes, [soon.id]: { how: 'lighter', by: reg.id, sets: easier(soon, reg.parts), day: soon.day } } }))} /></View> : null}
      </View>
      <View style={gap(10)}><T as="head">The usual</T><Pick label="Weekday" style={gap(5)} itemStyle={slim} value={reg.weekday} onPick={(weekday) => patch(reg.id, { weekday }, `Now on ${weekdayName(weekday)}s, and the week moved with it`)} options={[0, 1, 2, 3, 4, 5, 6].map((d) => ({ id: d, name: weekdayName(d).slice(0, 3) }))} /><Pick label="Usual effort" value={reg.effort} onPick={(effort) => patch(reg.id, { effort }, 'Changed')} options={EFFORTS} itemStyle={fill} />{s.undo?.where === 'regular' ? <Done text={s.undo.label} onUndo={undo} /> : null}</View>
      <Link label="Stop: I no longer do this" tone="soft" onPress={() => { act(`${reg.name} stopped, and your workouts are back on their days`, 'regular', (x) => { const regulars = x.regulars.filter((q) => q.id !== reg.id); return { ...x, regulars, order: orderFrom(weekAround(regulars)) }; }); setMode('home'); }} />
    </Page>
  ); }
  if (mode === 'one') return (
    <Page style={gap(18)} head={head('Your usual week')}>
      <View><T as="title">Out of the ordinary</T><T tone="soft">A one-off, like moving house or a long hike.</T></View>
      <Pick label="Which day" value={pickDay} onPick={setPickDay} options={[{ id: 0, name: 'Today' }, { id: -1, name: 'Yesterday' }]} />
      {naming ? <Field autoFocus accessibilityLabel="Name it" placeholder="What was it? Then press return" onSubmitEditing={(ev) => { const n = cap(ev.nativeEvent.text.trim()); if (n) { act('Added', 'once', (x) => addEntry(x, entryFrom({ kind: null, name: n, day: pickDay }, `e${x.n + 1}`, 0))); setNaming(false); setMode('home'); } }} /> : null}
      <View>{KINDS.filter((k) => ['boxes', 'garden', 'walk', 'clean', 'child', 'cycle'].includes(k.id)).map((k) => { const on = picked === k.id; return (
        <View key={k.id} style={on ? [round(r.panel), back(c.quiet), pad(4, 16), bottom(6), { marginHorizontal: -z.s16 }] : null}>
          <Press label={k.name} open={on} onPress={() => setPicked(on ? null : k.id)} style={[between, high(52)]}><T as="head" style={shrink}>{k.name}</T><Icon name={on ? 'chevron-up' : 'chevron-down'} size={20} color={c.soft} /></Press>
          {on ? <Rise style={[gap(8), pad(4, 0), bottom(8)]}><T as="small" tone="soft">How did it feel? One tap adds it.</T><View style={line}>{EFFORTS.map((f) => <Btn key={f.id} kind="field" style={item} label={f.name} a11y={`${k.name}, ${f.name}`} onPress={() => { act('Added', 'once', (x) => addEntry(x, entryFrom({ kind: k.id, name: k.name, day: pickDay, effort: f.id }, `e${x.n + 1}`, 0))); setPicked(null); setMode('home'); }} />)}</View></Rise> : null}
        </View>
      ); })}</View>
      {!naming ? <Link label="Something else" icon="pencil" onPress={() => setNaming(true)} /> : null}
      <T as="small" tone="soft">What and how hard is enough. The rest you can add later, or never.</T>
    </Page>
  );
  return (
    <Page style={gap(16)} foot={<Tabs now="Plan" />}>
      <T as="title">Your usual week</T>
      {s.undo?.where === 'regular' ? <Done text={s.undo.label} onUndo={undo} /> : null}
      {today.map((x) => <View key={x.id} style={[pad(14, 18), round(r.panel), back(c.quiet), gap(2)]}><T>{x.odd[0] === 'missed' ? `No ${x.name.toLowerCase()} today. Noted.` : x.odd[0] ? `${x.name} today, ${x.odd[0]} than usual.` : `${x.name} today, taken as usual.`}{arrival && x.kind === 'tennis' && s.health && x.odd[0] !== 'missed' ? ` Apple Health has it too: ${arrival.minutes} min, counted once.` : ''}</T><Link label={x.odd[0] ? 'Change that' : 'It was different'} onPress={() => { setFocus(x.id); setMode('odd'); }} /></View>)}
      {one ? <Rise id={one.id} style={[pad(16, 18), round(r.panel), back(c.tint), gap(10)]}>
        <View style={[between, gap(8)]}><T as="strong" style={shrink}>{one.name}, {when(one.day, 0)}{one.effort ? `, ${one.effort}` : ''}</T><IconBtn name="trash-2" label="Delete" tone="soft" onPress={() => act('Deleted', 'regular', (x) => removeEntry(x, one.id))} /></View>
        {!one.effort && !one.pain ? <View style={gap(8)}><T as="small">How did it feel?</T><Pick label="How it felt" value={one.effort} options={EFFORTS} onPick={(effort) => act(null, '', (x) => editEntry(x, one.id, { effort }))} /></View> : null}
        {!one.pain && !one.parts.length ? <Many<Part> label="Parts" value={one.parts} options={PARTS.map((p) => ({ id: p.id, name: cap(p.name) }))} onChange={(parts) => act(null, '', (x) => editEntry(x, one.id, { parts }))} /> : null}
        {a?.kind === 'pain' ? <SeeSomeone where={partList(one.painAt)} /> : a?.kind === 'change' && !s.kept.includes(one.id) && !Object.values(s.changes).some((q) => q?.by === one.id) ? <><T>{a.why}</T><View style={[wrap, gap(8)]}><Btn label={`${a.to} sets, not ${a.from}`} onPress={() => act(null, '', (x) => accept(x, one.id, 'lighter'))} />{a.laterDay !== null ? <Btn kind="field" label={`Move to ${dayName(a.laterDay)}`} onPress={() => act(null, '', (x) => accept(x, one.id, 'later'))} /> : null}<Btn kind="field" label="Leave it" onPress={() => act(null, '', (x) => keepPlan(x, one.id))} /></View></>
          : Object.values(s.changes).some((q) => q?.by === one.id) ? <View style={[between, gap(8)]}><T style={shrink}>{(() => { const w = plan.find((x) => x.change?.by === one.id)!; return w.change!.how === 'later' ? `${w.name} is on ${dayName(w.day)} this week.` : `${w.name} is ${total(w)} sets this week.`; })()}</T><Link label="Undo" icon="undo-2" onPress={() => act(null, '', (x) => ({ ...keepPlan(x, one.id), kept: [] }))} /></View> : a && one.effort ? <T>{s.kept.includes(one.id) ? 'The week stays as it is.' : a.why}</T> : null}
        <View style={[wrap, { columnGap: z.s22 }, bottom(-6)]}><Link label="Something hurts" tone="soft" onPress={() => act(null, '', (x) => editEntry(x, one.id, { pain: !one.pain }))} /></View>
      </Rise> : null}
      {week(now, s.regulars, null, undefined, (i) => { setFocus(s.regulars[i].id); setMode('odd'); })}
      <View style={gap(8)}><Btn label={s.regulars.length ? 'Add something you always do' : 'Tell Form what you always do'} onPress={() => { setDraft({ ...TENNIS, kind: null, name: '' }); setNaming(false); setMine(null); setMode('new'); }} /><Btn kind="soft" label="Something out of the ordinary" onPress={() => { setNaming(false); setMode('one'); }} /></View>
    </Page>
  );
}
void [Icon];
export type { Entry };
