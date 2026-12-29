// 5. Refined: point at your body. It starts with where you feel it, not with the name of a sport, so a day of moving boxes
// is as easy to add as tennis. Learned from the body chart at a physiotherapist's. Form then suggests what it may have been.
import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { useReduceMotion } from '../../shared/motionProvider';
import { Body3d } from './Body3d';
import type { Body3dProps } from './body3dProps';
import { accept, addEntry, after, answer, cap, changeBy, dayName, editEntry, EMPTY, entryFrom, keepPlan, KINDS, kindOf, list, long, notSame, PARTS, partList, partName, planNow, removeEntry, sameThing, sources, START, total, twinOf, when, type Entry, type Kind, type Part, type State } from './core';
import { back, between, bottom, Btn, center, Done, Field, fill, gap, high, IconBtn, Link, pad, Page, Pick, Press, Rise, round, row, SeeSomeone, shrink, Step, T, Tabs, top, useAnnounce, useColors, useLog, useShort, wrap } from './kit';
import { z } from './tokens';

type Marks = Body3dProps['marks'];
type Mode = 'week' | 'point' | 'what' | 'plan';
type Start = { s: State; mode: Mode; marks?: Marks; focus?: string; hurts?: boolean };
const BOXES: Marks = { legs: 2, back: 2, hands: 1 };
const fromMarks = (marks: Marks, kind: string | null, name: string, day: number, minutes: number | null, id: string, hurts = false): Entry => {
  const parts = PARTS.filter((p) => marks[p.id]).map((p) => p.id);
  return entryFrom({ kind, name, did: kindOf(kind)?.did, day, minutes, effort: hurts ? null : Object.values(marks).includes(2) ? 'hard' : 'easy', parts, pain: hurts, painAt: hurts ? parts : [] }, id, 0);
};
const moved = (s: State) => addEntry(s, fromMarks(BOXES, 'boxes', 'Moving boxes', -1, 240, 'e1'));
export const states: Record<string, () => Start> = {
  start: () => ({ s: START, mode: 'week' }), point: () => ({ s: START, mode: 'point', marks: BOXES }), what: () => ({ s: START, mode: 'what', marks: BOXES }), added: () => ({ s: moved(START), mode: 'plan', focus: 'e1' }),
  changed: () => ({ s: after(START, moved, (s) => accept(s, 'e1', 'lighter')), mode: 'plan', focus: 'e1' }), health: () => ({ s: after(START, (s) => addEntry(s, fromMarks({ legs: 2, calves: 1 }, 'walk', 'Long walk', -1, null, 'e1')), (s) => sameThing(s, 'e1', 'h-walk', true)), mode: 'plan', focus: 'e1' }),
  pain: () => ({ s: START, mode: 'point', marks: { back: 2 }, hurts: true }), later: () => ({ s: after(START, moved, (s) => accept(s, 'e1', 'lighter')), mode: 'week' }), empty: () => ({ s: EMPTY, mode: 'week' }),
};
/** What it may have been, going by the parts alone. Everyday work and sport are weighed the same. */
const likely = (marks: Marks): Kind[] => [...KINDS].map((k) => ({ k, fit: k.parts.filter((p) => marks[p]).length * 2 - k.parts.filter((p) => !marks[p]).length - PARTS.filter((p) => marks[p.id] && !k.parts.includes(p.id)).length })).sort((a, b) => b.fit - a.fit).slice(0, 4).map((x) => x.k);
const strongest = (a: 1 | 2 | undefined, b: 1 | 2): 1 | 2 => (a === 2 || b === 2 ? 2 : 1);
/** Everything that worked the body on one day, Form's own workouts too. */
function dayMarks(s: State, day: number): Marks {
  const m: Marks = {}; for (const e of s.entries.filter((x) => x.day === day && !x.pain)) for (const p of e.parts) m[p] = strongest(m[p], e.effort === 'easy' ? 1 : 2);
  for (const w of planNow(s).filter((x) => x.day === day && x.done)) for (const x of w.moves) for (const p of x.parts) m[p] = strongest(m[p], 2); return m;
}

export default function V5({ state }: { state: string }) {
  const [start] = useState(() => (states[state] ?? states.start)()), { s, act, undo } = useLog(start.s), c = useColors(), calm = useReduceMotion(), window = useWindowDimensions(), tiny = useShort();
  const [mode, setMode] = useState<Mode>(start.mode), [marks, setMarks] = useState<Marks>(start.marks ?? {}), [side, setSide] = useState<'front' | 'back'>(start.marks?.back || start.focus ? 'back' : 'front'), [live, setLive] = useState(true), [asList, setAsList] = useState(false), [hurts, setHurts] = useState(!!start.hurts);
  const [focus, setFocus] = useState<string | null>(start.focus ?? null), [day, setDay] = useState(-1), [look, setLook] = useState(-1), [own, setOwn] = useState(false), [name, setName] = useState(''), [open, setOpen] = useState(false);
  useAnnounce(mode);
  const e = s.entries.find((x) => x.id === focus) ?? null, a = e ? answer(s, e) : null, made = e ? changeBy(s, e.id) : null, lots = PARTS.filter((p) => marks[p.id] === 2).map((p) => p.name), some = PARTS.filter((p) => marks[p.id] === 1).map((p) => p.name), any = lots.length + some.length > 0;
  const tap = (p: Part) => { if (mode === 'point') setMarks((m) => { const n = { ...m }; if (!m[p]) n[p] = 1; else if (m[p] === 1) n[p] = 2; else delete n[p]; return n; }); };
  const save = (kind: string | null, title: string) => { const id = `e${s.n + 1}`, entry = fromMarks(marks, kind, title, day, null, id); act('Added', id, (x) => { const one = addEntry(x, entry), twin = twinOf(one, entry); return twin ? sameThing(one, id, twin.id, true) : one; }); setFocus(id); setMode('plan'); setOwn(false); setName(''); setOpen(false); };
  const begin = () => { setMarks({}); setHurts(false); setFocus(null); setSide('front'); setMode('point'); };
  const w = a?.kind === 'change' ? a.workout : null, shown: Marks = mode === 'week' ? dayMarks(s, look) : mode === 'plan' && e ? Object.fromEntries((a?.kind === 'change' ? a.shared : e.parts).map((p) => [p, e.effort === 'easy' ? 1 : 2])) : marks;
  const people = Math.round(Math.max(tiny ? 176 : 210, Math.min(430, window.height * (mode === 'point' ? (hurts ? 0.36 : tiny ? 0.36 : 0.47) : mode === 'week' ? 0.42 : 0.29)))), days = [-6, -5, -4, -3, -2, -1, 0];
  const done = [...planNow(s).filter((x) => x.day === look && x.done).map((x) => ({ id: '', name: `${x.name}, with Form` })), ...s.entries.filter((x) => x.day === look).map((x) => ({ id: x.id, name: x.name }))];
  const listed = asList || !live, title = { week: 'Your week so far', point: hurts ? 'Where does it hurt?' : 'Where did you feel it work?', what: 'What was it?', plan: e ? `${e.name}, ${when(e.day, 0)}` : '' }[mode];

  return (
    <Page style={gap(12)} head={mode === 'week' ? null : <View style={[between, pad(0, 8)]}><IconBtn name="chevron-left" label="Back" onPress={() => setMode(mode === 'what' ? 'point' : 'week')} /><IconBtn name="x" label="Close" tone="soft" onPress={() => { setMode('week'); if (e) setLook(e.day); }} /></View>}
      foot={mode === 'week' ? <Tabs now="Progress" /> : mode === 'point' ? <View style={[pad(8, 22)]}>{hurts ? <Btn label="Keep a note, change nothing" off={!any} onPress={() => { const id = `e${s.n + 1}`; act('Note kept', id, (x) => addEntry(x, fromMarks(marks, null, 'Something hurts', 0, null, id, true))); setFocus(id); setMode('plan'); }} /> : <Btn label={any ? 'Next' : 'Tap a part of the body'} off={!any} onPress={() => setMode('what')} />}</View> : null}>
      <View><T as="title">{title}</T>{mode === 'point' && !hurts ? <T as="small" tone="soft">Tap once for a little, twice for a lot. Drag to turn.</T> : null}</View>
      {mode === 'week' ? <View accessibilityRole="tablist" style={[between]}>{days.map((d) => { const on = d === look, n = Object.keys(dayMarks(s, d)).length > 0 || s.entries.some((x) => x.day === d); return <Press key={d} role="tab" on={on} label={`${dayName(d)}${n ? ', something done' : ''}`} onPress={() => setLook(d)} style={[center, fill, high(54), round(14), on && back(c.quiet)]}><T as={on ? 'smallStrong' : 'small'} tone={on ? 'ink' : 'soft'}>{dayName(d).slice(0, 2)}</T><View style={[round(4), { width: z.s7, height: z.s7 }, back(n ? c.accent : c.none)]} /></Press>; })}</View> : null}
      {!listed ? (
        <View style={{ height: people, marginHorizontal: -z.s22 }}>
          <Body3d marks={shown} side={side} calm={calm} onPart={tap} onLive={setLive} label={`A person seen from the ${side}. Marked: ${partList(Object.keys(shown) as Part[]) || 'nothing'}`} />
          <View style={{ position: 'absolute', right: z.s14, bottom: z.s6 }}><Press label={side === 'front' ? 'Turn to the back' : 'Turn to the front'} onPress={() => setSide(side === 'front' ? 'back' : 'front')} style={[row, gap(6), pad(6, 12), round(22), back(c.field)]}><Icon name="rotate-cw" size={17} color={c.ink} /><T as="smallStrong">{side === 'front' ? 'Back' : 'Front'}</T></Press></View>
        </View>
      ) : mode === 'point' ? <View style={[wrap, gap(8)]}>{PARTS.map((p) => { const m = marks[p.id]; return <Press key={p.id} role="checkbox" on={!!m} label={`${p.name}${m ? m > 1 ? ', a lot' : ', a little' : ''}`} onPress={() => tap(p.id)} style={[pad(9, 14), high(50), round(12), back(m ? m > 1 ? c.accent : c.tint : c.quiet)]}><T as="label" tone={m === 2 ? 'onAccent' : 'ink'}>{cap(p.name)}{m ? m > 1 ? ' a lot' : ' a little' : ''}</T></Press>; })}</View> : null}

      {mode === 'week' ? (
        <View style={gap(10)}>
          {s.undo?.where === 'gone' ? <Done text={s.undo.label} onUndo={undo} /> : null}
          <View>{done.length ? done.map((x, i) => x.id ? <Press key={x.id} label={`${x.name}. Open`} onPress={() => { setFocus(x.id); setOpen(true); setMode('plan'); }} style={[between, high(46)]}><T as="head">{x.name}</T><Icon name="chevron-right" size={20} color={c.soft} /></Press> : <View key={i} style={[high(46), { justifyContent: 'center' }]}><T as="head">{x.name}</T></View>) : <T tone="soft">{s.entries.length ? `Nothing noted ${when(look, 0)}.` : 'Nothing here yet. If your body did something, it belongs here, whether or not it has a name.'}</T>}</View>
          <Btn label="Add what else you did" icon="plus" onPress={begin} />
        </View>
      ) : mode === 'point' ? (
        <View style={gap(4)}>
          <T as="head" live>{any ? `${cap([lots.length ? `${list(lots)} a lot` : '', some.length ? `${list(some)} a little` : ''].filter(Boolean).join(', '))}.` : ' '}</T>
          {hurts && any ? <SeeSomeone where={partList(Object.keys(marks) as Part[])} /> : null}
          <View style={[wrap, { columnGap: z.s22 }]}><Link label={hurts ? 'It doesn’t hurt, it just worked' : 'Something hurts'} onPress={() => setHurts(!hurts)} />{live ? <Link label={asList ? 'Show the body' : 'Use a list'} onPress={() => setAsList(!asList)} /> : null}</View>
        </View>
      ) : mode === 'what' ? (
        <Rise style={gap(14)}>
          <Pick label="Which day" value={day} onPick={setDay} options={[{ id: 0, name: 'Today' }, { id: -1, name: 'Yesterday' }]} />
          {own ? <View style={gap(10)}><Field autoFocus accessibilityLabel="What it was" placeholder="In your own words" value={name} onChangeText={setName} onSubmitEditing={() => name.trim() && save(null, cap(name.trim()))} /><Btn label="Add it" off={!name.trim()} onPress={() => save(null, cap(name.trim()))} /></View>
            : <View><T as="small" tone="soft" style={bottom(4)}>Going by your {partList(Object.keys(marks) as Part[])}, perhaps</T>{likely(marks).map((k) => <Press key={k.id} label={k.name} onPress={() => save(k.id, k.name)} style={[between, high(50)]}><T as="head">{k.name}</T><Icon name="chevron-right" size={20} color={c.soft} /></Press>)}<View style={[wrap, { columnGap: z.s24 }, top(6)]}><Link label="Something else" icon="pencil" onPress={() => setOwn(true)} /><Link label="It has no name" onPress={() => save(null, 'A busy day')} /></View></View>}
        </Rise>
      ) : e ? (
        <Rise id={e.id} style={gap(14)}>
          {a?.kind === 'pain' ? <SeeSomeone where={partList(e.painAt)} /> : w && !made && !s.kept.includes(e.id) && a?.kind === 'change' ? <View style={gap(12)}><T>{a.why}</T><View style={gap(8)}><Btn label={`${cap(when(w.day, 0))}: ${a.to} sets instead of ${a.from}`} onPress={() => act('Lighter', 'plan', (x) => accept(x, e.id, 'lighter'))} />{a.laterDay !== null ? <Btn kind="soft" label={`Move it to ${dayName(a.laterDay)}`} onPress={() => act('Moved', 'plan', (x) => accept(x, e.id, 'later'))} /> : null}<Btn kind="soft" label="Keep it as planned" onPress={() => act('Kept', 'plan', (x) => keepPlan(x, e.id))} /></View></View>
            : made ? <View style={[between, gap(10), pad(12, 16), round(18), back(c.tint)]}><View style={shrink}><T as="strong">Legs and hips</T><T as="small">{made.how === 'later' ? `Now on ${dayName(made.day)}` : `${made.sets.reduce((x, y) => x + y, 0)} sets instead of ${total(planNow({ ...s, changes: {} }).find((x) => x.id === 'wed')!)}`}</T></View><Link label="Undo" icon="undo-2" onPress={() => act(null, '', (x) => ({ ...keepPlan(x, e.id), kept: [] }))} /></View> : a ? <T>{s.kept.includes(e.id) ? 'Your plan stays as it was.' : a.why}</T> : null}
          <Press label="Details" open={open} onPress={() => setOpen(!open)} style={[between, high(44)]}><T as="smallStrong">Details</T><Icon name={open ? 'chevron-up' : 'chevron-down'} size={20} color={c.soft} /></Press>
          {open ? <Rise style={gap(12)}>
            {e.pain ? null : <Step label="How long" value={e.minutes ? cap(long(e.minutes)) : 'Length not given'} onLess={() => act(null, '', (x) => editEntry(x, e.id, { minutes: Math.max(15, (e.minutes ?? 60) - 15) }))} onMore={() => act(null, '', (x) => editEntry(x, e.id, { minutes: Math.min(480, (e.minutes ?? 45) + 15) }))} />}
            {e.health ? <View><T as="small">Apple Health has this too. It’s counted once.</T><Link label="They were separate" onPress={() => act(null, '', (x) => notSame(x, e.id))} /></View> : null}
            <T as="small" tone="soft">{sources(e)}</T>
            <View style={[wrap, { columnGap: z.s22 }]}>{e.pain ? null : <Link label={e.weekly ? `Every ${dayName(e.day)}: stop` : `Every ${dayName(e.day)}`} icon="repeat" onPress={() => act(null, '', (x) => editEntry(x, e.id, { weekly: !e.weekly }))} />}<Link label="Change the parts" onPress={() => { const m: Marks = {}; e.parts.forEach((p) => { m[p] = e.effort === 'easy' ? 1 : 2; }); setMarks(m); setDay(e.day); act(null, '', (x) => removeEntry(x, e.id)); setFocus(null); setMode('point'); }} /><Link label="Delete" icon="trash-2" tone="soft" onPress={() => { act(made ? 'Deleted, and your plan is back as it was' : 'Deleted', 'gone', (x) => removeEntry(x, e.id)); setLook(e.day); setFocus(null); setMode('week'); }} /></View>
          </Rise> : null}
        </Rise>
      ) : null}
    </Page>
  );
}
void partName;
