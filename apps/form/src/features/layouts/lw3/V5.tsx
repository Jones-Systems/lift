// 5. A conversation. The coach talks you through it and you answer; a set is logged by a tap or in your own words.
// Something extra: type or dictate "9 at 40" and it becomes a logged set.
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { moveOf, WORKOUT } from './data';
import { c, gutter } from './look';
import { Ask, b, Btn, Credit, DoneActions, DoneList, Link, Movement, Offers, Rise, Sheet, T, Tools, useDone } from './parts';
import { answer, clock, current, logText, minutesLeft, parseSet, planText, plural, reducer, restLeft, setNumber, setsLeft, useApi, weightText, type Action, type Answer, type State, inText } from './state';

type Line = { id: number; me?: boolean; text: string; offers?: Answer['offers']; undo?: boolean; show?: boolean };
/** What the coach says about where the workout is now. */
function says(s: State): Omit<Line, 'id'> {
  const item = current(s), n = setNumber(s), m = moveOf(item.move);
  if (s.phase === 'done') return { text: 'That was the last set.' };
  if (s.phase === 'rest') return { text: n === 1 ? `Next is ${inText(item.name)}, ${weightText(item, s.draft.weight)}. Rest first.` : `Rest, then set ${n} of ${item.sets}.` };
  return { text: n === 1 ? `${item.name}, ${item.reps} reps, ${weightText(item, s.draft.weight)}. ${m.cues[0]}.` : `Set ${n} of ${item.sets}. ${m.cues[(n - 1) % 3]}.`, show: n === 1 };
}
export function V5() {
  const { s, act, now, top, bottom, height } = useApi(), done = useDone(), next = useRef(3), end = useRef<ScrollView | null>(null), item = current(s), left = restLeft(s, now), small = height < 780;
  const [lines, setLines] = useState<Line[]>(() => [...(s.phase === 'rest' && s.change ? [{ id: 1, me: true, text: `Done, ${s.change.text.split(', ').slice(1).join(', ')}` }, { id: 2, text: `${s.change.text}.`, undo: true }] : []), { id: 0, ...says(s) }]);
  const add = (...more: Omit<Line, 'id'>[]) => setLines((was) => [...was.map((l) => ({ ...l, undo: false, offers: undefined })), ...more.map((l) => ({ ...l, id: next.current++ }))]);
  const did = (mine: string, a: Action) => { const after = reducer(s, a); act(a); add({ me: true, text: mine }, ...(after.change?.where === 'log' && a.type !== 'next' ? [{ text: `${after.change.text}.`, undo: true }] : []), says(after)); };
  // A swap, a finish or a lighter weight chosen in a panel is said here too.
  const change = s.change && s.change.where !== 'log' ? s.change.text : null, said = useRef<string | null>(change);
  useEffect(() => { if (change && change !== said.current) add({ text: `${change}.`, undo: true }, says({ ...s, phase: s.phase })); said.current = change; /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [change]);
  useEffect(() => { const id = setTimeout(() => end.current?.scrollToEnd({ animated: true }), 60); return () => clearTimeout(id); }, [lines, s.phase]);
  const send = (text: string) => {
    const set = s.phase === 'set' ? parseSet(text, s.draft) : null;
    if (set) { did(text, { type: 'log-as', log: set, now: Date.now() }); return; }
    const a = answer(text, s); add({ me: true, text }, { text: a.text, offers: a.offers });
  };
  if (s.phase === 'start') return (
    <View style={b.fill}><ScrollView contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: top + 18, paddingBottom: 16, gap: small ? 12 : 18 }}>
      <T v="title" header>{s.away ? 'Shall we carry on?' : `Ready for ${inText(WORKOUT.name)}?`}</T><T>{s.away ? `You have ${plural(setsLeft(s), 'set')} left, about ${minutesLeft(s)} minutes.` : `It takes about ${minutesLeft(s)} minutes. Here is what I have for you:`}</T>
      {s.items.map((i, k) => <View key={i.key} style={{ paddingLeft: 2 }}><T v="strong">{`${k === 0 ? 'First, ' : k === s.items.length - 1 ? 'Last, ' : 'Then '}${inText(i.name)}`}</T><T color={c.soft}>{planText(i)}</T></View>)}
      {s.change ? <View style={b.row}><T v="strong" live style={b.shrink}>{`${s.change.text}.`}</T><Link icon="undo-2" label="Undo" testID="lw3-undo" onPress={() => act({ type: 'undo' })} /></View> : null}
    </ScrollView>
    <View style={[p.dock, { paddingBottom: bottom + 8 }]}><Btn testID="lw3-start" label={s.away ? 'Yes, carry on' : 'Yes, start'} onPress={() => { const a: Action = { type: 'start', now: Date.now() }; act(a); setLines([{ id: next.current++, ...says(reducer(s, a)) }]); }} />{minutesLeft(s) > 20 ? <Btn kind="quiet" label="I only have 20 minutes" onPress={() => act({ type: 'fit', minutes: 20 })} /> : null}</View></View>
  );
  const resting = s.phase === 'rest', finished = s.phase === 'done', n = setNumber(s), last = lines.length - 1, shown = lines.map((l) => !!l.show).lastIndexOf(true);
  return (
    <View style={b.fill}>
      <View style={[p.head, { paddingTop: top + 4 }]}><View style={b.fill}><T v="strong" header>{finished ? done.title : item.name}</T><T v="small" cap={1.4} color={c.soft}>{finished ? done.line : `Set ${n} of ${item.sets}. ${plural(setsLeft(s), 'set')} left`}</T></View>{finished ? null : <Tools />}</View>
      <ScrollView ref={end} style={b.fill} contentContainerStyle={p.talk} keyboardShouldPersistTaps="handled" testID="lw3-talk">
        {lines.map((l, i) => l.me ? <Rise key={l.id} style={p.mine}><T>{l.text}</T></Rise> : (
          <Rise key={l.id} style={{ gap: 8 }}>
            <T v={i === last ? 'name' : 'body'} size={i === last ? 25 : undefined} color={i === last ? c.ink : c.soft} live={i === last} testID={i === last ? 'lw3-cue' : undefined}>{l.text}</T>
            {l.show && i === shown && !finished ? <Movement style={{ height: small ? 168 : 300, borderRadius: 28 }} /> : null}
            {l.undo && s.change ? <Link icon="undo-2" label="Undo" testID="lw3-undo" onPress={() => { const back = s.change!.before; act({ type: 'undo' }); add({ me: true, text: 'Undo that' }, { text: `Taken back. ${says(back).text}` }); }} /> : null}
            {l.offers ? <Offers offers={l.offers} /> : null}
          </Rise>
        ))}
        {finished ? <DoneList /> : null}
        {finished ? <Credit /> : null}
      </ScrollView>
      <View style={[p.dock, { paddingBottom: bottom + 8 }]}>
        {finished ? <DoneActions /> : <>
          <View style={p.replies}>
            {resting ? <Btn testID="lw3-main" label={n === 1 ? `Start ${inText(item.name)}` : `Start set ${n}`} onPress={() => did('I’m ready', { type: 'next' })} style={b.fill} />
              : <Btn testID="lw3-main" label={`Done, ${logText(item, s.draft)}`} onPress={() => did(`Done, ${logText(item, s.draft)}`, { type: 'log', now: Date.now() })} style={b.fill} />}
          </View>
          <View style={[p.replies, { minHeight: 48 }]}>
            {resting ? <><T v="value" cap={1.2} testID="lw3-rest" style={{ minWidth: 72 }}>{left > 0 ? clock(left) : '0:00'}</T><Btn slim kind="line" style={b.fill} label="30 seconds more" onPress={() => act({ type: 'more-rest', now: Date.now() })} /></>
              : <><Btn slim kind="line" style={b.fill} label={`I did ${Math.max(1, s.draft.reps - 1)}`} testID="lw3-fewer" onPress={() => did(`I did ${Math.max(1, s.draft.reps - 1)}`, { type: 'log-as', log: { ...s.draft, reps: s.draft.reps - 1 }, now: Date.now() })} /><Btn slim kind="line" style={b.fill} label="Swap it" testID="lw3-swap" onPress={() => act({ type: 'panel', to: 'swap', now })} /></>}
          </View>
          <Ask onSend={send} placeholder={resting ? 'Ask me anything' : `Say it: 9 at ${s.draft.weight > 0 ? s.draft.weight : 'bodyweight'}`} />
        </>}
      </View>
      <Sheet />
    </View>
  );
}
const p = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: gutter, paddingBottom: 8 }, talk: { flexGrow: 1, justifyContent: 'flex-end', paddingHorizontal: gutter, paddingVertical: 12, gap: 18 }, mine: { alignSelf: 'flex-end', maxWidth: '84%', backgroundColor: c.mist, borderRadius: 24, borderBottomRightRadius: 8, paddingHorizontal: 18, paddingVertical: 12 },
  dock: { paddingHorizontal: gutter, paddingTop: 8, gap: 10 }, replies: { flexDirection: 'row', gap: 10, alignItems: 'center' },
});
