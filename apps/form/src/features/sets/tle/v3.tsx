// 3. Standard: Coach asks when it matters. There is no logging screen. Just before a workout Coach asks one question, and
// the workout under it changes as you answer. Learned from a physiotherapist's opening question. Start is always there.
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../../shared/icons';
import { accept, addEntry, after, answer, cap, changeBy, dayName, editEntry, EFFORTS, EMPTY, entryFrom, entryOfReading, keepPlan, kindOf, list, long, partList, planNow, read, removeEntry, sameThing, sources, START, total, twinOf, when, type Effort, type Entry, type State } from './core';
import { back, between, bottom, Btn, Done, edge, Field, fill, gap, high, IconBtn, Link, pad, Page, Press, Rise, round, row, SeeSomeone, shrink, T, Tabs, top, useAnnounce, useColors, useLog, useScale, wrap } from './kit';
import { gutter, z } from './tokens';

/** It is Wednesday, just before the workout. */
const WED: State = { ...START, today: 1 };
type Ask = 'open' | 'effort' | 'plan' | 'settled' | 'none' | 'rest';
type Start = { s: State; ask: Ask; at?: 'door' | 'told' | 'going'; focus?: string };
const boxes = (effort: Effort | null) => entryFrom({ kind: 'boxes', name: 'Moving boxes', day: 0, minutes: 240, effort }, 'e1', 1);
const walk = () => entryFrom({ kind: 'walk', name: 'Long walk', day: -1, minutes: null, effort: 'medium' }, 'e1', 1);
export const states: Record<string, () => Start> = {
  start: () => ({ s: WED, ask: 'open' }), effort: () => ({ s: addEntry(WED, boxes(null)), ask: 'effort', focus: 'e1' }), suggest: () => ({ s: addEntry(WED, boxes('hard')), ask: 'plan', focus: 'e1' }),
  changed: () => ({ s: after(WED, (s) => addEntry(s, boxes('hard')), (s) => accept(s, 'e1', 'lighter')), ask: 'settled', focus: 'e1' }), health: () => ({ s: after(WED, (s) => addEntry(s, walk()), (s) => sameThing(s, 'e1', 'h-walk', true)), ask: 'plan', focus: 'e1' }),
  rest: () => ({ s: addEntry(WED, { ...boxes('hard'), pain: true, painAt: ['back'] }), ask: 'rest', focus: 'e1' }), pain: () => ({ s: addEntry(WED, { ...boxes('hard'), pain: true, painAt: ['back'] }), ask: 'plan', focus: 'e1' }), nothing: () => ({ s: WED, ask: 'none' }), later: () => ({ s: after(WED, (s) => addEntry(s, boxes('hard')), (s) => accept(s, 'e1', 'lighter')), ask: 'settled', at: 'told', focus: 'e1' }), empty: () => ({ s: { ...EMPTY, today: 1 }, ask: 'none', at: 'told' }),
};
const REPLIES = ['boxes', 'walk', 'tennis', 'garden'] as const;

export default function V3({ state }: { state: string }) {
  const [start] = useState(() => (states[state] ?? states.start)()), { s, act, undo } = useLog(start.s), c = useColors(), safe = useSafeAreaInsets(), { big } = useScale();
  const [ask, setAsk] = useState<Ask>(start.ask), [place, go] = useState(start.at ?? 'door'), [focus, setFocus] = useState<string | null>(start.focus ?? null), [text, setText] = useState(''), [opened, setOpened] = useState<string | null>(null);
  useAnnounce(`${place}-${ask}`);
  const e = s.entries.find((x) => x.id === focus) ?? null, a = e ? answer(s, e) : null, w = planNow(s).find((x) => x.id === 'wed')!, plain = planNow({ ...s, changes: {} }).find((x) => x.id === 'wed')!, moved = w.day !== 1;
  const tell = (entry: Entry) => { act('Told Coach', entry.id, (x) => { const one = addEntry(x, entry), twin = twinOf(one, entry); return twin ? sameThing(one, entry.id, twin.id, true) : one; }); setFocus(entry.id); setText(''); setAsk(entry.effort || entry.pain ? 'plan' : 'effort'); };
  const say = (t: string) => {
    if (t.trim().length < 2) return; const id = `e${s.n + 1}`, r = read(t, 1);
    if (/^(no|nothing|nope|none)\b/i.test(t.trim())) { setText(''); setAsk('none'); return; }
    if (e && ask !== 'open' && ask !== 'none') { // Something more about the same thing.
      act(null, '', (x) => editEntry(x, e.id, { ...(r.effort ? { effort: r.effort } : {}), ...(r.minutes ? { minutes: r.minutes } : {}), ...(r.parts.length ? { parts: r.parts } : {}), ...(r.pain ? { pain: true, painAt: r.painAt } : {}), note: `${e.note} ${t}`.trim() })); setText(''); setAsk(r.effort || r.pain || e.effort ? 'plan' : 'effort'); return;
    }
    tell(entryOfReading(r.saidDay ? r : { ...r, day: 0 }, id, 1, t));
  };
  const back1 = () => { if (e) act(null, '', (x) => removeEntry(x, e.id)); setFocus(null); setAsk('open'); };

  if (place === 'told') return (
    <Page style={gap(18)} head={<View style={pad(0, 8)}><IconBtn name="chevron-left" label="Back to the workout" onPress={() => go('door')} /></View>} foot={<Tabs now="Coach" onTab={{ Today: () => go('door') }} />}>
      <View style={gap(6)}><T as="title">What you’ve told Coach</T><T tone="soft">Coach asks before a workout and keeps your answers here. Change one and the plan follows.</T></View>
      {s.undo?.where === 'gone' ? <Done text={s.undo.label} onUndo={undo} /> : null}
      {s.entries.length ? [...s.entries].sort((x, y) => y.day - x.day).map((x) => { const on = opened === x.id; return (
        <View key={x.id} style={on ? [round(20), back(c.quiet), pad(10, 16), { marginHorizontal: -z.s16 }] : null}>
          <Press label={`${x.name}, ${when(x.day, 1)}`} open={on} onPress={() => setOpened(on ? null : x.id)} style={[between, gap(12), high(56)]}><View style={shrink}><T as="strong">{x.name}</T><T as="small" tone="soft">{[cap(when(x.day, 1)), x.minutes ? long(x.minutes) : '', x.effort ?? ''].filter(Boolean).join(', ')}</T></View><Icon name={on ? 'chevron-up' : 'chevron-down'} size={20} color={c.soft} /></Press>
          {on ? <Rise style={gap(12)}><View style={[wrap, gap(8)]}>{EFFORTS.map((f) => <Btn key={f.id} kind={x.effort === f.id ? 'main' : 'field'} label={f.name} style={high(46)} onPress={() => act('Changed', x.id, (z) => editEntry(z, x.id, { effort: f.id }))} />)}</View><T as="small">{sources(x)}</T>
            <View style={[wrap, { columnGap: z.s22 }]}><Link label={x.weekly ? `Every ${dayName(x.day)}: stop` : `This is every ${dayName(x.day)}`} onPress={() => act('Changed', x.id, (z) => editEntry(z, x.id, { weekly: !x.weekly }))} /><Link label="Delete" icon="trash-2" tone="soft" onPress={() => act(changeBy(s, x.id) ? 'Deleted, and Wednesday is back as planned' : 'Deleted', 'gone', (z) => removeEntry(z, x.id))} /></View>
            {x.weekly ? <T as="small">Coach will take it as done on {dayName(x.day)}s and only ask if it was different.</T> : null}</Rise> : null}
        </View>
      ); }) : <T>Nothing yet. If you did something heavy between workouts, Coach will ask before the next one.</T>}
    </Page>
  );
  if (place === 'going') return (
    <Page style={gap(16)} foot={<View style={pad(8, gutter)}><Btn label="Back to before the workout" kind="soft" onPress={() => go('door')} /></View>}>
      <T as="title">{w.moves[0].name}</T><T as="head">Set 1 of {w.moves[0].sets}, {w.moves[0].reps} reps</T><T tone="soft">The workout runs here as it always does. This preview stops at the door.</T>
    </Page>
  );

  const option = (label: string, onPress: () => void, key = label) => <Btn key={key} kind="soft" label={label} onPress={onPress} style={high(50)} />;
  const question = ask === 'open' ? { title: 'Since Monday, has anything else worked your body?', note: 'A long walk, heavy lifting at home, a class. Anything that you still feel.' }
    : ask === 'effort' && e ? { title: `${e.name}. How hard did that feel?`, note: '' }
    : ask === 'plan' && e && a ? a.kind === 'change' ? { title: `Shall we do ${a.to} sets today instead of ${a.from}?`, note: a.why } : { title: a.kind === 'pain' ? 'Let’s leave that part alone.' : 'Then today stays as planned.', note: a.kind === 'pain' ? '' : a.why }
    : ask === 'rest' ? { title: 'Then not today.', note: `${w.name} stays on your plan, unchanged, for when that part has been looked at.` }
    : ask === 'settled' ? { title: moved ? `${w.name} is on ${dayName(w.day)} now.` : w.change ? `Good. ${total(w)} sets today.` : 'As planned, then.', note: moved ? 'Today is free.' : 'You can still add a set while you train.' } : { title: 'Good. Everything as planned.', note: 'If something comes to mind, tell me here.' };

  return (
    <View style={[fill, back(c.paper)]}>
      <View style={{ height: safe.top }} />
      <ScrollView style={fill} keyboardShouldPersistTaps="handled" contentContainerStyle={[pad(6, gutter), bottom(10), gap(16)]}>
        <View style={big ? undefined : between}><T as="small" tone="soft">Before you start</T><Link label="What you’ve told Coach" onPress={() => go('told')} /></View>
        <Rise id={ask + (e?.id ?? '')} style={gap(12)}>
          <T as="title" live>{question.title}</T>{question.note ? <T tone="soft">{question.note}</T> : null}
          {ask === 'open' ? <View style={[wrap, gap(8)]}>{REPLIES.map((k) => option(kindOf(k)!.name, () => tell(entryFrom({ kind: k, name: kindOf(k)!.name, day: k === 'walk' ? -1 : 0 }, `e${s.n + 1}`, 1))))}{option('No, nothing', () => setAsk('none'))}</View> : null}
          {ask === 'effort' && e ? <View style={[wrap, gap(8)]}>{EFFORTS.map((f) => option(f.name, () => { act(null, '', (x) => editEntry(x, e.id, { effort: f.id })); setAsk('plan'); }))}{option('Rather not say', () => setAsk('plan'))}</View> : null}
          {ask === 'plan' && e && a?.kind === 'change' ? <View style={[wrap, gap(8)]}><Btn label={`Yes, ${a.to} sets`} onPress={() => { act('Lighter', 'plan', (x) => accept(x, e.id, 'lighter')); setAsk('settled'); }} />{option('No, as planned', () => { act('As planned', 'plan', (x) => keepPlan(x, e.id)); setAsk('settled'); })}{a.laterDay !== null ? option(`Do it ${dayName(a.laterDay)}`, () => { act('Moved', 'plan', (x) => accept(x, e.id, 'later')); setAsk('settled'); }) : null}</View> : null}
          {ask === 'plan' && a?.kind === 'pain' ? <><SeeSomeone where={partList(e!.painAt)} /><View style={[wrap, gap(8)]}>{option('I won’t train today', () => setAsk('rest'))}{option('It doesn’t hurt now', () => { act(null, '', (x) => editEntry(x, e!.id, { pain: false, painAt: [] })); setAsk(e!.effort ? 'plan' : 'effort'); })}</View></> : null}
          {ask === 'plan' && e?.health ? <T as="small" tone="soft">Apple Health shows it at {s.arrivals.find((x) => x.id === e.health)?.minutes} min, so I didn’t ask how long. It’s counted once.</T> : null}
          {ask !== 'open' && e ? <View style={[wrap, { columnGap: z.s22 }]}>{ask === 'settled' ? <Link label="Undo" icon="undo-2" onPress={() => { act(null, '', (x) => ({ ...keepPlan(x, e.id), kept: [] })); setAsk('plan'); }} /> : null}<Link label="That’s not right" onPress={back1} /></View> : ask === 'none' ? <Link label="Actually, there was something" onPress={() => setAsk('open')} /> : null}
        </Rise>
        <View style={[round(22), back(c.quiet), pad(16, 18), gap(4)]}>
          <View style={[between, gap(10), wrap]}><T as="head">{w.name}</T><T as="strong">{moved ? dayName(w.day) : `${total(w)} sets`}</T></View>
          {w.moves.map((m, i) => { const was = plain.moves[i].sets, soon = ask === 'plan' && a?.kind === 'change' ? a.sets[i] : null, less = m.sets < was; return (
            <View key={m.name} style={[between, gap(10), high(36)]}><T style={shrink}>{m.name}</T><View style={[row, gap(8)]}>{less || (soon !== null && soon < was) ? <T tone="soft" style={less ? { textDecorationLine: 'line-through' } : null}>{was}</T> : null}{soon !== null && soon < was ? <><Icon name="arrow-right" size={15} color={c.soft} /><T as="strong" tone="accent">{soon}</T></> : <T as="strong" tone={less ? 'accent' : 'ink'}>{m.sets}</T>}<T tone="soft">× {m.reps}</T></View></View>
          ); })}
        </View>
      </ScrollView>
      <View style={[pad(8, 14), gap(8), back(c.paper)]}>
        <View style={[row, round(26), back(c.field), edge(c.edge, 1.5), { paddingLeft: z.s6 }]}><Field bare accessibilityLabel="Tell Coach" placeholder={big ? 'Tell Coach' : ask === 'open' ? 'Or tell Coach in your words' : 'Add something'} value={text} onChangeText={setText} onSubmitEditing={() => say(text)} returnKeyType="send" style={[fill, high(50), pad(6, 14)]} />{text ? <IconBtn name="send" label="Send" tone="accent" onPress={() => say(text)} /> : null}</View>
        <Btn label={moved ? `See ${dayName(w.day)}` : ask === 'open' ? 'Start without answering' : ask === 'rest' ? 'Start after all' : 'Start the workout'} kind={ask === 'settled' || ask === 'none' || (ask === 'plan' && a?.kind === 'none') ? 'main' : 'line'} onPress={() => go('going')} />
      </View>
      <View style={{ height: safe.bottom * 0.5 }} />
    </View>
  );
}
void [list, top];
