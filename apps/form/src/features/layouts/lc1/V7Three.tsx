// 7. Three things, then done. One item fills the screen, every control sits under the thumb, and the list has an end.
// Useful addition: a short daily round that finishes, in place of a feed.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { nameOf, OPEN_QUESTION, SLOTS, type PersonId } from './data';
import { Bar, Btn, c, Ease, Field, HiddenNote, IconBtn, Panel, Screen, T, Undo } from './kit';
import { useStore } from './store';

type Item = { id: string; who: PersonId; from: string; big: string; small: string };
const ITEMS: Item[] = [
  { id: 'answer', who: 'mei', from: 'Mei, 63, asks the group', big: OPEN_QUESTION.text, small: 'Nobody has answered yet.' },
  { id: 'note', who: 'daniel', from: 'Daniel, 58', big: 'Back on Tuesday after 9 days off.', small: '41 min, 14 sets, all lighter.' },
  { id: 'slot', who: 'ruth', from: 'Ruth, 65, suggests', big: 'Saturday at 9:00, 20 minutes, each at home.', small: 'Mei can make it too.' },
];
export function V7() {
  const { s, act, undo, last, open, visible } = useStore(), [i, setI] = useState(0), [own, setOwn] = useState(false), [text, setText] = useState(''), items = ITEMS.filter((x) => visible(x.who)), item = items[i], next = () => { setI(i + 1); setOwn(false); setText(''); };
  const done = (label: string, patch: Partial<typeof s>) => { act('round', label, patch); next(); }, answer = (a: string) => done(`Sent to Mei: ${a}`, { answer: a }), note = (n: string) => done(`Sent to Daniel: ${n}`, { notes: { ...s.notes, daniel: n } });
  const back = () => { if (last?.where === 'round') undo(); setI(Math.max(0, i - 1)); setOwn(false); };
  const keys = !item ? (
    <><Undo at="asked" /><Btn label="Ask something" id="ask" onPress={() => open('ask')} /><Btn tone="quiet" label="Go through them again" id="again" onPress={() => setI(0)} /></>
  ) : (
    <Ease key={item.id + own} style={z.keys}>
      {own ? <Field id="own" hint="Your own words" value={text} onChange={setText} onSend={() => (item.id === 'answer' ? answer(text.trim()) : note(text.trim()))} />
        : item.id === 'answer' ? OPEN_QUESTION.starts.map((q, n) => <Btn key={q} tone="quiet" label={q} id={`key-${n}`} onPress={() => answer(q)} />)
        : item.id === 'note' ? ['Good to see you back', 'Lighter is a good plan'].map((q, n) => <Btn key={q} tone="quiet" label={q} id={`key-${n}`} onPress={() => note(q)} />)
        : <><Btn label="Join on Saturday" id="key-0" onPress={() => done('You are in, Sat 9:00', { slot: SLOTS[0].id })} /><Btn tone="quiet" label="Pick another time" id="key-1" onPress={() => open('together')} /></>}
      <View style={z.row}>{i > 0 ? <Btn small tone="bare" icon="arrow-left" label="Back" id="back" onPress={back} /> : <IconBtn icon="flag" label={`Report or hide ${nameOf(item.who)}`} id="flag" onPress={() => open('report', item.who)} />}{item.id === 'slot' ? null : <Btn small tone="bare" label={own ? 'Short answers' : 'Write my own'} id="own-toggle" onPress={() => setOwn(!own)} />}<Btn small tone="bare" label="Skip" id="skip" onPress={next} /></View>
    </Ease>
  );
  return (
    <Screen title={item ? 'For you today' : 'That is everything'} note={item ? `${i + 1} of ${items.length}` : 'Nothing new until tomorrow'} pinned={keys}>
      <Bar value={(item ? i : items.length) / items.length} high={8} />
      <View style={z.after}><Undo at="slot" /><Undo at="people" />{s.hidden.map((h) => <HiddenNote key={h} id={h} />)}
        {last?.where === 'round' ? <View style={z.last}><T r="small" soft style={z.flex}>{last.label}</T><Btn small tone="bare" icon="undo-2" label="Undo" id="undo-back" onPress={back} /></View> : null}</View>
      {item ? <Ease key={item.id} from={16} style={z.middle}><T r="strong" color={c.accent}>{item.from}</T><T r="title">{item.big}</T><T r="lead" soft>{item.small}</T></Ease>
        : <Ease style={z.middle}><Panel style={z.list}>
          <Line icon="message-square" on={!!s.answer} yes="You answered Mei" no="Mei’s question is still open" /><Line icon="heart" on={!!s.notes.daniel} yes="You wrote to Daniel" no="Daniel is back this week" /><Line icon="clock" on={!!s.slot} yes={s.slot ? 'You are in at the weekend' : ''} no="No time together yet" />
        </Panel><T soft center>Your next session is today, 32 minutes.</T></Ease>}
    </Screen>
  );
}
const Line = ({ on, yes, no }: { icon: string; on: boolean; yes: string; no: string }) => <View style={z.line}><View style={[z.tick, on && z.tickOn]} /><T r={on ? 'strong' : 'body'} soft={!on} style={z.flex}>{on ? yes : no}</T></View>;
const z = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 }, keys: { gap: 8 }, row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, after: { minHeight: 48, justifyContent: 'center' }, last: { flexDirection: 'row', alignItems: 'center' }, middle: { flex: 1, justifyContent: 'center', gap: 10 },
  list: { gap: 14, marginBottom: 14 }, line: { flexDirection: 'row', alignItems: 'center', gap: 12 }, tick: { width: 14, height: 14, borderRadius: 7, backgroundColor: c.tintDeep }, tickOn: { backgroundColor: c.accent },
});
