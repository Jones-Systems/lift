// 1. Standard: one sentence. You write what you did on Today; Form reads it back as a sentence whose words you can tap to
// correct. Learned from calendar quick-add: free words in, a checkable reading out. Nothing is asked that you left out.
import { useRef, useState } from 'react';
import { ScrollView, View, type TextInput } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../../shared/icons';
import { accept, addEntry, after, answer, boxes, cap, changeBy, changeLine, dayName, EFFORTS, editEntry, EMPTY, entryFrom, entryOfReading, keepPlan, kindOf, LENGTHS, long, notSame, PARTS, partList, planNow, read, removeEntry, sameThing, sources, START, total, twinOf, when, type Entry, type Part, type State } from './core';
import { at, back, between, bottom, Btn, Done, edge, Field, fill, gap, high, IconBtn, Link, Many, pad, Pick, Press, Rise, round, row, SeeSomeone, shrink, T, Tabs, top, useAnnounce, useColors, useLog, wrap } from './kit';
import { gutter, z } from './tokens';

type Word = 'day' | 'what' | 'minutes' | 'effort' | 'parts' | 'weekly';
type Piece = string | { word: Word; text: string; how: 'said' | 'guess' | 'missing' };
/** The entry as one sentence. What was not said is offered quietly, never demanded. */
function pieces(e: Entry, today: number): Piece[] {
  const out: Piece[] = [{ word: 'day', text: cap(when(e.day, today)), how: 'said' }, 'you', { word: 'what', text: e.kind ? e.did : `did “${e.name}”`, how: 'said' }];
  if (e.minutes) out.push('for', { word: 'minutes', text: long(e.minutes), how: 'said' }); else out.push({ word: 'minutes', text: 'how long?', how: 'missing' });
  if (e.pain) return out;
  out.push('and it felt', e.effort ? { word: 'effort', text: `${e.effort}.`, how: 'said' } : { word: 'effort', text: 'how hard?', how: 'missing' });
  // Each part is its own word, so a long list still runs on like a sentence.
  const parts = PARTS.filter((p) => e.parts.includes(p.id)).map((p, i, all): Piece => ({ word: 'parts', text: `${i && i === all.length - 1 ? 'and ' : ''}${p.name}${i === all.length - 1 ? '.' : i < all.length - 2 ? ',' : ''}`, how: e.src.parts === 'guess' ? 'guess' : 'said' }));
  if (parts.length) out.push('It worked your', ...parts); else out.push('It worked', { word: 'parts', text: 'which parts?', how: 'missing' });
  out.push({ word: 'weekly', text: e.weekly ? `Every ${dayName(e.day)}.` : 'Just this once.', how: 'said' });
  return out;
}
function Sentence({ e, today, open, onWord }: { e: Entry; today: number; open: Word | null; onWord: (w: Word) => void }) {
  const c = useColors();
  return (
    <View style={[wrap, { columnGap: z.s7 }]}>
      {pieces(e, today).flatMap((p, i) => typeof p === 'string' ? p.split(' ').map((w, j) => <T key={`${i}-${j}`} as="say">{w}</T>) : [
        <Press key={i} label={`${p.text} Change this`} open={open === p.word} onPress={() => onWord(p.word)} style={[shrink, open === p.word && back(c.tint), round(8)]}>
          <View style={{ borderBottomWidth: z.s1_5, borderStyle: p.how === 'said' ? 'solid' : 'dotted', borderBottomColor: p.how === 'missing' ? c.edge : c.accent }}><T as="say" tone={p.how === 'missing' ? 'soft' : open === p.word ? 'accent' : 'ink'}>{p.text}</T></View>
        </Press>])}
    </View>
  );
}
function Fix({ word, e, today, change }: { word: Word; e: Entry; today: number; change: (p: Partial<Entry>) => void }) {
  if (word === 'day') return <Pick label="Which day" value={e.day} onPick={(day) => change({ day })} options={[0, 1, 2, 3, 4].map((n) => ({ id: today - n, name: cap(when(today - n, today)) }))} />;
  if (word === 'minutes') return <Pick label="How long" value={e.minutes} onPick={(minutes) => change({ minutes })} options={LENGTHS.map((m) => ({ id: m, name: cap(long(m)) }))} />;
  if (word === 'effort') return <Pick label="How hard it felt" value={e.effort} onPick={(effort) => change({ effort })} options={EFFORTS} />;
  if (word === 'parts') return <Many<Part> label="Which parts worked" value={e.parts} onChange={(parts) => change({ parts })} options={PARTS.map((p) => ({ id: p.id, name: cap(p.name) }))} />;
  if (word === 'weekly') return <Pick label="Does it repeat" value={e.weekly ? 1 : 0} onPick={(v) => change({ weekly: !!v })} options={[{ id: 0, name: 'Just this once' }, { id: 1, name: `Every ${dayName(e.day)}` }]} />;
  return <Field accessibilityLabel="What you did" value={e.name} onChangeText={(name) => change({ name, kind: null, did: `did “${name}”` })} />;
}

const TRIES = ['Moved boxes all day yesterday, really tiring', 'Tennis this morning, hard', 'A long walk yesterday, an hour and a half', 'Physio exercises, 15 min, easy'];
type Start = { s: State; text?: string; focus?: string; word?: Word };
const walk = (id = 'e1') => entryFrom({ kind: 'walk', name: 'Long walk', day: -1, minutes: 90, effort: 'medium' }, id, 0);
export const states: Record<string, () => Start> = {
  start: () => ({ s: START }), reading: () => ({ s: START, text: TRIES[0] }), fix: () => ({ s: START, text: 'Tennis this morning', word: 'effort' }), other: () => ({ s: START, text: 'Built a stone wall yesterday for two hours' }), unclear: () => ({ s: START, text: 'yesterday, hard' }),
  added: () => ({ s: after(START, (s) => addEntry(s, boxes())), focus: 'e1' }), changed: () => ({ s: after(START, (s) => addEntry(s, boxes()), (s) => accept(s, 'e1', 'lighter')), focus: 'e1' }),
  health: () => ({ s: after(START, (s) => addEntry(s, walk()), (s) => sameThing(s, 'e1', 'h-walk', false)), focus: 'e1' }),
  pain: () => ({ s: after(START, (s) => addEntry(s, entryOfReading(read('Moved boxes yesterday, sharp pain in my lower back', 0), 'e1', 0))), focus: 'e1' }), empty: () => ({ s: EMPTY }),
};

/** The length the person gave themselves, before Apple Health's was used. */
const ownLength = (e: Entry): number => (e.note ? read(e.note, 0).minutes : null) ?? kindOf(e.kind)?.minutes ?? 60;
export default function V1({ state }: { state: string }) {
  const [start] = useState(() => (states[state] ?? states.start)()), { s, act, undo } = useLog(start.s), c = useColors(), safe = useSafeAreaInsets();
  const [text, setText] = useState(start.text ?? ''), [edits, setEdits] = useState<Partial<Entry>>({}), [word, setWord] = useState<Word | null>(start.word ?? null), [focus, setFocus] = useState<string | null>(start.focus ?? null), [trying, setTrying] = useState(false);
  const input = useRef<TextInput | null>(null), scroll = useRef<ScrollView | null>(null);
  const r = read(text, s.today), typed = text.trim().length > 2, known = r.name.length > 2 || !!edits.name;
  const draft: Entry = { ...entryOfReading(r, `e${s.n + 1}`, s.today, text), ...edits };
  useAnnounce(typed ? 'reading' : focus ? 'added' : 'today');
  const write = (t: string) => { setText(t); setEdits({}); setWord(null); setTrying(false); };
  const change = (p: Partial<Entry>) => setEdits((was) => ({ ...was, ...p, src: { ...draft.src, ...(p.parts ? { parts: 'you' as const } : {}), ...(p.minutes ? { minutes: 'you' as const } : {}), ...(p.effort ? { effort: 'you' as const } : {}) } }));
  const add = () => {
    act('Added', draft.id, (x) => { const one = addEntry(x, draft), twin = twinOf(one, draft); return twin ? sameThing(one, draft.id, twin.id, false) : one; });
    setFocus(draft.id); write(''); input.current?.blur(); scroll.current?.scrollTo({ y: 0, animated: false });
  };
  const e = s.entries.find((x) => x.id === focus) ?? null, recent = [...s.entries].filter((x) => x.id !== focus).sort((a, b) => b.day - a.day).slice(0, 2), next = planNow(s).filter((w) => !w.done && w.day >= s.today)[0];
  const a = e ? answer(s, e) : null, made = e ? changeBy(s, e.id) : null, twin = e?.health ? s.arrivals.find((x) => x.id === e.health) : null, said = s.undo?.where === 'gone' ? s.undo.label : null;

  return (
    <View style={[fill, back(c.paper)]}>
      <View style={{ height: safe.top }} />
      <ScrollView ref={scroll} style={fill} keyboardShouldPersistTaps="handled" contentContainerStyle={[pad(10, gutter), bottom(12), gap(18)]}>
        {typed ? (
          <Rise id="reading" style={gap(14)}>
            <T as="small" tone="soft">{known ? 'Form reads this as' : 'Almost there'}</T>
            {known ? <Sentence e={draft} today={s.today} open={word} onWord={(w) => setWord(word === w ? null : w)} /> : <View style={gap(10)}><T as="say">What should this be called?</T><Field autoFocus accessibilityLabel="What you did" placeholder="For example, helped a friend move" onSubmitEditing={(ev) => change({ name: ev.nativeEvent.text, kind: null, did: `did “${ev.nativeEvent.text}”` })} /><T as="small" tone="soft">Then press return. Any name is fine; it doesn’t have to be on a list.</T></View>}
            {known && word ? <Rise id={word} style={pad(4, 0)}><Fix word={word} e={draft} today={s.today} change={change} /></Rise> : null}
            {draft.pain ? <SeeSomeone where={partList(draft.painAt)} /> : null}
            {known ? <T as="small" tone="soft">{word ? 'Your change goes into the sentence straight away.' : draft.src.parts === 'guess' ? 'Tap a word to change it. A dotted line is Form’s guess, or something you can leave out.' : 'Tap a word to change it. You can leave the dotted ones out.'}</T> : null}
          </Rise>
        ) : (
          <>
            <View><T as="title">{dayName(s.today)}</T>{e ? null : <T tone="soft">{next ? `${cap(when(next.day, s.today))}: ${next.name}, ${total(next)} sets` : 'No workout planned'}</T>}</View>
            {e ? (
              <Rise id={e.id} style={gap(12)}>
                <Sentence e={e} today={s.today} open={word} onWord={(w) => setWord(word === w ? null : w)} />
                {word ? <Rise id={word}><Fix word={word} e={e} today={s.today} change={(p) => act('Changed', e.id, (x) => editEntry(x, e.id, p))} /></Rise> : null}
                {twin ? <View style={[gap(2), pad(12, 16), round(16), back(c.quiet)]}><T as="small">Apple Health has this too: {twin.minutes} min. It counts once{e.src.minutes === 'health' ? `, with Apple Health’s length.` : `, with your ${long(e.minutes)}.`}</T><View style={[wrap, { columnGap: z.s22 }]}><Link label={e.src.minutes === 'health' ? 'Use my length' : `Use ${twin.minutes} min`} onPress={() => act('Changed', e.id, (x) => e.src.minutes === 'health' ? editEntry(x, e.id, { minutes: ownLength(e) }) : sameThing(x, e.id, twin.id, true))} /><Link label="They were separate" onPress={() => act('Counted as two', e.id, (x) => notSame(x, e.id))} /></View></View> : null}
                {a?.kind === 'pain' ? <SeeSomeone where={partList(e.painAt)} /> : a?.kind === 'change' && !made && !s.kept.includes(e.id) ? (
                  <View style={gap(12)}><T>{a.why} It could be {a.to} sets instead of {a.from}.</T><View style={[wrap, gap(8)]}><Btn label="Make it lighter" onPress={() => act('Lighter', 'plan', (x) => accept(x, e.id, 'lighter'))} />{a.laterDay !== null ? <Btn kind="soft" label={`Do it ${dayName(a.laterDay)}`} onPress={() => act('Moved', 'plan', (x) => accept(x, e.id, 'later'))} /> : null}<Btn kind="soft" label="Leave it" onPress={() => act('Left as planned', 'plan', (x) => keepPlan(x, e.id))} /></View></View>
                ) : made ? <View style={[between, gap(10), pad(10, 16), round(16), back(c.tint)]}><View style={shrink}><T as="strong">{next.name}</T><T as="small">{changeLine(next)}</T></View><Link label="Undo" icon="undo-2" onPress={() => act(null, '', (x) => keepPlan(x, e.id))} /></View>
                  : a ? s.kept.includes(e.id) ? <View style={[between, wrap]}><T tone="soft">The plan stays as it is.</T>{a.kind === 'change' ? <Link label="Look at it again" onPress={() => act(null, '', (x) => ({ ...x, kept: x.kept.filter((q) => q !== e.id) }))} /> : null}</View> : <T tone="soft">{a.why}</T> : null}
                <View style={[between, gap(12)]}><T as="small" tone="soft" style={shrink}>{sources(e)}</T><IconBtn name="trash-2" label="Delete this" tone="soft" onPress={() => { act(made ? 'Deleted. Your plan is back as it was.' : 'Deleted', 'gone', (x) => removeEntry(x, e.id)); setFocus(null); setWord(null); }} /></View>
              </Rise>
            ) : null}
            {said ? <Done text={said} onUndo={() => { const was = s.undo?.prev.entries.find((x) => !s.entries.some((y) => y.id === x.id)); undo(); setFocus(was?.id ?? null); }} /> : null}
            {!e && (trying || state === 'start') ? (
              <Rise id="tries" style={[gap(2), top(8)]}><T as="head">Did something else?</T><T tone="soft" style={bottom(8)}>Write it as you’d say it. For example:</T>{TRIES.map((t) => <Press key={t} label={t} onPress={() => write(t)} style={[row, gap(10), high(50)]}><Icon name="arrow-up-right" size={18} color={c.accent} /><T style={shrink}>{t}</T></Press>)}</Rise>
            ) : recent.length ? (
              <View style={top(e ? 6 : 2)}><T as="small" tone="soft">Earlier</T>{recent.map((x) => <Press key={x.id} label={`${x.name}, ${when(x.day, s.today)}. Open`} onPress={() => { setFocus(x.id); setWord(null); }} style={high(50)}><T>{cap(when(x.day, s.today))} you {x.did}{x.minutes ? ` for ${long(x.minutes)}` : ''}.</T></Press>)}</View>
            ) : !e ? <T tone="soft">Nothing here yet. A walk, a day in the garden or a class all count. Write one line below and it’s in.</T> : null}
          </>
        )}
      </ScrollView>
      <View style={[pad(10, 14), gap(10), back(c.paper)]}>
        <View style={[row, round(26), back(c.field), edge(c.edge, 1.5), { paddingLeft: z.s6 }]}>
          <Field bare inputRef={input} accessibilityLabel="What else did you do" placeholder="What else did you do?" value={text} onChangeText={write} onFocus={() => { setTrying(true); setFocus(null); }} onSubmitEditing={() => typed && known && add()} returnKeyType="done" style={[fill, high(54), pad(8, 14)]} />
          {text ? <IconBtn name="x" label="Clear" tone="soft" onPress={() => { write(''); setTrying(true); }} /> : null}
        </View>
        {typed && known ? <Rise id="add"><Btn label={draft.pain ? 'Add it without changing the plan' : 'Add it'} onPress={add} /></Rise> : null}
      </View>
      {typed ? <View style={{ height: safe.bottom * 0.5 }} /> : <><Tabs now="Today" /><View style={{ height: safe.bottom * 0.5 }} /></>}
    </View>
  );
}
void at;
