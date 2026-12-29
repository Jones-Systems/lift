// 9. Clinical: see the effect first. The coming days stay on top and answer while you set what, how long and how hard. It
// also works for a day that hasn't come yet: what would tennis on Saturday do to Sunday? Learned from the live preview of a
// photo editor: nothing is saved until you like what you see.
import { useMemo, useRef, useState } from 'react';
import { PanResponder, ScrollView, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { accept, addEntry, after, answer, boxes, cap, dayName, editEntry, EFFORTS, EMPTY, entryFrom, keepPlan, KINDS, kindOf, long, notSame, PARTS, partList, planNow, removeEntry, sameThing, sources, START, total, twinOf, when, type Effort, type Entry, type Part, type State } from './core';
import { back, between, bottom, Btn, center, Done, drawable, edge, Field, fill, gap, high, IconBtn, Link, Many, middle, pad, Page, Press, Rise, round, row, SeeSomeone, shrink, T, Tabs, top, useAnnounce, useColors, useLog, useRadius, useScale, useShort, wrap } from './kit';
import { z } from './tokens';

const STOPS = [15, 30, 45, 60, 75, 90, 120, 150, 180, 240, 300, 360];
type Form = { kind: string | null; name: string; day: number; stop: number; effort: Effort | null; parts: Part[]; hurts: boolean };
const FRESH: Form = { kind: 'tennis', name: 'Tennis', day: 0, stop: 4, effort: null, parts: kindOf('tennis')!.parts, hurts: false };
type Start = { s: State; form?: Form; editing?: string };
const saved = (s: State): State => addEntry(s, boxes());
export const states: Record<string, () => Start> = {
  start: () => ({ s: START }), set: () => ({ s: START, form: { ...FRESH, kind: 'boxes', name: 'Moving boxes', day: -1, stop: 9, effort: 'hard', parts: kindOf('boxes')!.parts } }), blank: () => ({ s: START, form: FRESH }), ahead: () => ({ s: START, form: { ...FRESH, day: 4, effort: 'hard' } }),
  changed: () => ({ s: after(START, saved, (x) => accept(x, 'e1', 'lighter')) }), added: () => ({ s: after(START, saved, (x) => accept(x, 'e1', 'lighter')) }), health: () => ({ s: START, form: { ...FRESH, effort: 'hard' } }), pain: () => ({ s: START, form: { ...FRESH, effort: 'hard', hurts: true } }),
  later: () => ({ s: after(START, saved, (x) => accept(x, 'e1', 'lighter'), (x) => addEntry(x, entryFrom({ kind: 'tennis', name: 'Tennis', day: 4, minutes: 75, effort: 'hard' }, 'e2', 0))) }), empty: () => ({ s: EMPTY }),
};

/** Drag, tap or use the buttons. The value is said in words, not just shown by the handle. */
function Slide({ value, max, onChange, text }: { value: number; max: number; onChange: (v: number) => void; text: string }) {
  const c = useColors(), w = useRef(280), x0 = useRef(0), call = useRef(onChange); call.current = onChange;
  const to = (x: number) => call.current(Math.max(0, Math.min(max, Math.round((x / w.current) * max))));
  const pan = useMemo(() => PanResponder.create({ onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true, onPanResponderTerminationRequest: () => false, onPanResponderGrant: (e) => { x0.current = e.nativeEvent.locationX; to(x0.current); }, onPanResponderMove: (_, g) => to(x0.current + g.dx) }), []);
  return (
    <View {...pan.panHandlers} onLayout={(e) => { w.current = e.nativeEvent.layout.width; }} accessible accessibilityRole="adjustable" accessibilityLabel="How long" accessibilityValue={{ text, min: 0, max, now: value }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => onChange(Math.max(0, Math.min(max, value + (e.nativeEvent.actionName === 'increment' ? 1 : -1))))} style={[fill, drawable, high(48), { justifyContent: 'center' }]}>
      <View pointerEvents="none" style={[round(5), back(c.quietDown), { height: z.s10 }]}><View style={[round(5), back(c.accent), { height: z.s10, width: `${(value / max) * 100}%` }]} /></View>
      <View pointerEvents="none" style={[round(15), back(c.field), edge(c.accent, 3), { position: 'absolute', width: z.s30, height: z.s30, left: `${(value / max) * 100}%`, marginLeft: -z.s15 }]} />
    </View>
  );
}

export default function V9({ state }: { state: string }) {
  const [start] = useState(() => (states[state] ?? states.start)()), { s, act, undo } = useLog(start.s), c = useColors(), r = useRadius(), { big } = useScale(), tiny = useShort(), each = tiny ? 2.5 : 4.6;
  const [form, setForm] = useState<Form | null>(start.form ?? null), [editing, setEditing] = useState<string | null>(null), [own, setOwn] = useState(false), [parts, setParts] = useState(false), [before, setBefore] = useState(false);
  useAnnounce(form ? 'set' : 'plan');
  const set = (p: Partial<Form>) => { setForm((f) => (f ? { ...f, ...p } : f)); setBefore(false); };
  const draft: Entry | null = form ? entryFrom({ kind: form.kind, name: form.name || 'This', day: form.day, minutes: STOPS[form.stop], effort: form.effort, parts: form.parts, pain: form.hurts, src: { parts: form.kind && form.parts === kindOf(form.kind)!.parts ? 'guess' : form.parts.length ? 'you' : 'none' } }, editing ?? `e${s.n + 1}`, 0) : null;
  const base: State = editing ? removeEntry(s, editing) : s, a = draft ? answer(base, draft) : null, twin = draft && !editing ? twinOf(base, draft) : null;
  const plan = planNow(base), days = [0, 1, 2, 3, 4, 5];
  const save = (how: 'lighter' | 'later' | null) => { const d = draft!; act(d.day > 0 ? `${d.name} planned for ${dayName(d.day)}` : `${d.name} saved`, 'plan', (x) => { let n = editing ? removeEntry(x, editing) : x; n = addEntry(n, d); if (twin) n = sameThing(n, d.id, twin.id, true); return how ? accept(n, d.id, how) : a?.kind === 'change' ? keepPlan(n, d.id) : n; }); setForm(null); setEditing(null); setOwn(false); };
  const edit = (e: Entry) => { setForm({ kind: e.kind, name: e.name, day: e.day, stop: Math.max(0, STOPS.findIndex((m) => m >= (e.minutes ?? 60))), effort: e.effort, parts: e.kind && e.src.parts === 'guess' ? kindOf(e.kind)!.parts : e.parts, hurts: e.pain }); setEditing(e.id); };
  /** The coming days as sets. Heights carry the size, the number says it. */
  const strip = (sets: (day: number) => { was: number; now: number; name: string } | null, mark?: number) => (
    <View style={[row, big ? { marginHorizontal: -z.s14, gap: z.s2 } : gap(6), { alignItems: 'flex-end' }]}>{days.map((d) => { const v = sets(d), less = v && v.now < v.was; return (
      <View key={d} accessible accessibilityLabel={`${dayName(d)}: ${v ? `${v.name}, ${v.now} sets${less ? ` instead of ${v.was}` : ''}` : 'no workout'}${mark === d ? `, ${form?.name}` : ''}`} style={[fill, center, gap(4)]}>
        <T as="smallStrong" tone={less ? 'accent' : 'ink'}>{v ? v.now : ' '}</T>
        <View style={[{ width: '100%', height: tiny ? z.s38 : z.s62, justifyContent: 'flex-end' }]}>{v ? <View style={[round(8), { height: z.s10 + v.was * each, justifyContent: 'flex-end', overflow: 'hidden' }, back(less ? c.quietDown : c.none)]}><View style={[round(8), back(less ? c.accent : c.edge), { height: z.s10 + v.now * each, opacity: less ? 1 : 0.55 }]} /></View> : <View style={[round(3), back(c.quietDown), { height: z.s5 }]} />}</View>
        <T as="small" tone={d === 0 || mark === d ? 'ink' : 'soft'} lines={1}>{dayName(d).slice(0, big ? 2 : 3)}</T>
        <View style={[round(4), { width: z.s8, height: z.s8 }, back(mark === d ? c.accent : c.none)]} />
      </View>
    ); })}</View>
  );

  if (form && draft && a) { const change = a.kind === 'change' ? a : null; return (
    <Page style={gap(14)} head={<View style={[between, pad(0, 8)]}><IconBtn name="x" label="Close without saving" onPress={() => { setForm(null); setEditing(null); setOwn(false); }} />{editing ? <IconBtn name="trash-2" label="Delete" tone="soft" onPress={() => { act(`${form.name} deleted, and the plan with it`, 'plan', (x) => removeEntry(x, editing)); setForm(null); setEditing(null); }} /> : <T as="small" tone="soft" style={pad(0, 12)}>Nothing saved yet</T>}</View>}
      foot={<View style={[pad(8, 22), gap(8)]}>{change ? <><Btn label={form.day > 0 ? `Plan it, with ${change.to} sets on ${dayName(change.workout.day)}` : `Save, and do ${change.to} sets`} onPress={() => save('lighter')} /><View style={[row, gap(8)]}>{change.laterDay !== null ? <Btn kind="soft" style={fill} label={`On ${dayName(change.laterDay)}`} onPress={() => save('later')} /> : null}<Btn kind="soft" style={fill} label={`Save, keep ${change.from}`} onPress={() => save(null)} /></View></> : <Btn label={form.hurts ? 'Save, change nothing' : form.day > 0 ? 'Plan it' : 'Save'} off={own && !form.name} onPress={() => save(null)} />}</View>}>
      <View style={[round(r.panel), back(c.quiet), tiny ? pad(12, 16) : pad(16, 16), gap(tiny ? 6 : 12), tiny ? null : { minHeight: z.s236 }]}>
        <View style={[between, gap(8)]}>{change ? <View style={[row, gap(10)]}><T as="title">{change.from}</T><Icon name="arrow-right" size={20} color={c.soft} /><T as="title" tone="accent" live>{before ? change.from : change.to}</T><T as="strong">sets, {when(change.workout.day, 0)}</T></View> : <T as="strong" live style={shrink}>{form.hurts ? 'The plan stays as it is' : 'No change to the plan'}</T>}</View>
        {strip((d) => { const w = plan.find((x) => x.day === d && !x.done); return w ? { was: total(w), now: change && change.workout.id === w.id && !before ? change.to : total(w), name: w.name } : null; }, form.day >= 0 ? form.day : undefined)}
        <T as="small">{form.hurts ? 'Form doesn’t plan around pain.' : change ? change.why : a.why}</T>
      </View>
      {form.hurts ? <SeeSomeone where="" /> : null}
      {own ? <View style={gap(6)}><Field autoFocus accessibilityLabel="Name it" placeholder="Name it" value={form.name} onChangeText={(t) => set({ kind: null, name: cap(t) })} /><Link label="Choose from the list" onPress={() => { setOwn(false); set({ ...FRESH, day: form.day }); }} /></View> : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -z.s22, flexGrow: 0 }} contentContainerStyle={[row, gap(8), pad(0, 22)]} accessibilityRole="radiogroup" accessibilityLabel="What">
          {[...KINDS].sort((x, y) => Number(y.id === form.kind) - Number(x.id === form.kind)).map((k) => <Press key={k.id} role="radio" on={k.id === form.kind} label={k.name} onPress={() => set({ kind: k.id, name: k.name, parts: k.parts, stop: Math.max(0, STOPS.findIndex((m) => m >= k.minutes)) })} style={[pad(9, 15), high(48), round(r.control), back(k.id === form.kind ? c.accent : c.quiet)]}><T as="label" tone={k.id === form.kind ? 'onAccent' : 'ink'}>{k.name}</T></Press>)}
          <Press label="Something else" onPress={() => { setOwn(true); set({ kind: null, name: '', parts: [] }); setParts(true); }} style={[pad(9, 15), high(48), round(r.control), edge(c.edge)]}><T as="label">Something else</T></Press>
        </ScrollView>)}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -z.s22, flexGrow: 0 }} contentContainerStyle={[row, gap(8), pad(0, 22)]} accessibilityRole="radiogroup" accessibilityLabel="Which day">
        {[-1, 0, 1, 2, 3, 4, 5].map((d) => <Press key={d} role="radio" on={form.day === d} label={cap(when(d, 0))} onPress={() => set({ day: d })} style={[center, pad(8, 14), high(48), round(r.control), back(form.day === d ? c.tint : c.none), edge(form.day === d ? c.accent : c.line)]}><T as="label">{cap(when(d, 0))}</T></Press>)}
      </ScrollView>
      <View style={gap(8)}><T as="smallStrong">{form.day > 0 ? 'How hard it usually feels' : 'How hard it felt'}</T><View accessibilityRole="radiogroup" accessibilityLabel="How hard" style={[row, round(r.control + 4), back(c.quiet), pad(4)]}>{EFFORTS.map((f) => <Press key={f.id} role="radio" on={form.effort === f.id} label={f.name} onPress={() => set({ effort: form.effort === f.id ? null : f.id })} style={[fill, center, high(46), round(r.control), form.effort === f.id && back(c.accent)]}><T as="label" tone={form.effort === f.id ? 'onAccent' : 'ink'} style={middle}>{f.name}</T></Press>)}</View></View>
      <View><View style={between}><T as="smallStrong">How long</T><T as="strong" live>{cap(long(STOPS[form.stop]))}</T></View><View style={[row, gap(14), pad(0, 12)]}><Slide value={form.stop} max={STOPS.length - 1} onChange={(stop) => set({ stop })} text={long(STOPS[form.stop])} /></View></View>
      {twin ? <T as="small">Apple Health has this too, {twin.minutes} min. Saving counts it once, with that length.</T> : null}
      <View style={[wrap, { columnGap: z.s20 }]}><Link label={form.parts.length ? `Works ${partList(form.parts)}` : 'Which parts?'} after={parts ? 'chevron-up' : 'chevron-down'} open={parts} onPress={() => setParts(!parts)} />{change ? <Link label={before ? 'Show with it' : 'Show without it'} icon="eye" onPress={() => setBefore(!before)} /> : null}{form.day <= 0 ? <Link label={form.hurts ? 'No pain' : 'Something hurts'} onPress={() => set({ hurts: !form.hurts })} /> : null}</View>
      {parts ? <Rise><Many<Part> label="Parts" value={form.parts} onChange={(p) => set({ parts: p })} options={PARTS.map((p) => ({ id: p.id, name: cap(p.name) }))} /></Rise> : null}
    </Page>
  ); }

  const list = [...s.entries].filter((e) => e.day > -7).sort((x, y) => y.day - x.day), ahead = list.filter((e) => e.day > 0), behind = list.filter((e) => e.day <= 0), changed = plan.filter((w) => w.change);
  const line = (e: Entry) => <View key={e.id}><Press label={`${e.name}, ${when(e.day, 0)}. Change it`} onPress={() => edit(e)} style={[between, gap(10), high(54)]}><View style={shrink}><T as="strong">{e.name}</T><T as="small" tone="soft">{cap(when(e.day, 0))}, {long(e.minutes)}{e.effort ? `, ${e.effort}` : ''}{e.weekly ? ', weekly' : ''}</T></View><Icon name="pencil" size={18} color={c.soft} /></Press>{e.id === s.undo?.prev.entries[0]?.id ? null : null}</View>;
  return (
    <Page style={gap(18)} foot={<><View style={pad(8, 22)}><Btn label="Try something in the plan" icon="plus" onPress={() => { setForm(FRESH); setEditing(null); setParts(false); }} /></View><Tabs now="Plan" /></>}>
      <T as="title">Coming days</T>
      <View style={[round(r.panel), back(c.quiet), pad(18, 16), gap(12)]}>{strip((d) => { const w = plan.find((x) => x.day === d && !x.done); return w ? { was: w.change?.how === 'lighter' ? w.was.sets : total(w), now: total(w), name: w.name } : null; })}<T as="small" tone="soft">Sets planned each day</T></View>
      {s.undo?.where === 'plan' ? <Done text={s.undo.label} onUndo={undo} /> : null}
      {changed.map((w) => <View key={w.id} style={[between, gap(10), round(r.panel), back(c.tint), pad(12, 18)]}><View style={shrink}><T as="strong">{w.name}, {dayName(w.day)}</T><T as="small">{w.change!.how === 'later' ? `Moved from ${dayName(w.was.day)}` : `${total(w)} sets instead of ${w.was.sets}`}, because of {s.entries.find((e) => e.id === w.change!.by)?.name.toLowerCase()}</T></View><Link label={`Back to ${w.change!.how === 'later' ? dayName(w.was.day) : w.was.sets}`} icon="undo-2" onPress={() => act(null, '', (x) => keepPlan(x, w.change!.by))} /></View>)}
      {ahead.length ? <View><T as="smallStrong">Planned outside Form</T>{ahead.map((e) => <View key={e.id}>{line(e)}<View style={[wrap, { columnGap: z.s20 }, top(-6)]}><Link label="It’s off" tone="soft" onPress={() => act(`${e.name} taken off`, 'plan', (x) => removeEntry(x, e.id))} /><Link label={e.weekly ? 'Only this once' : `Every ${dayName(e.day)}`} icon="repeat" onPress={() => act(null, '', (x) => editEntry(x, e.id, { weekly: !e.weekly }))} /></View></View>)}</View> : null}
      <View style={bottom(4)}><T as="smallStrong">Done outside Form</T>{behind.length ? behind.map(line) : <T tone="soft">Nothing yet. Try something in the plan: you’ll see what it changes before you save it.</T>}</View>
    </Page>
  );
}
void [notSame, sources];
