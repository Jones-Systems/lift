// 6. Live with a page for a week. How it was stays one press away, and one question on Sunday decides.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppFrame, useApp } from './frame';
import { Btn, Changed, Chip, Link, Pair, Panel, Rise, Row, st, T, useKit } from './kit';
import { FULL, leads, NORMAL, type Arrangement, type Placed } from './model';
import { Pieces } from './pieces';
import type { VersionProps } from './versions';

type TryId = 'shoulders' | 'little' | 'progress';
const p = (text: string): Placed[] => text.split(' ').map((x) => { const [id, size] = x.split(':'); return { id, size } as Placed; });
/** The first is the one it suggests. */
const tries: Readonly<Record<TryId, { name: string; line: string; use: string; arr: Pick<Arrangement, 'today'> }>> = {
  progress: { name: 'How far I’ve come', line: 'What you’re working toward and your back squat open the page.', use: 'You opened Back squat on 4 days. The week before it was once.', arr: { today: p('goal:m squat:l workout:m week:m') } },
  shoulders: { name: 'Shoulders first', line: 'Shoulder work opens the page, with less below it.', use: 'You did shoulder work on 5 days. The week before it was 2.', arr: { today: p('shoulder:l workout:m week:m coach:m') } },
  little: { name: 'Just the workout', line: 'Today’s workout and your week. Nothing else.', use: 'You went back to look for Coming up twice.', arr: { today: p('workout:l week:m') } },
};
type Trial = { id: TryId; before: Arrangement; day: 'running' | 'sunday' };

export function V6({ state }: VersionProps) {
  const { gutter, skin, empty } = useKit(), begin = state === 'full' ? FULL : NORMAL, on = state === 'trying' || state === 'before' || state === 'sunday' || state === 'phones';
  const app = useApp(on ? { ...begin, ...tries.progress.arr } : begin), { arr } = app;
  const [trial, setTrial] = useState<Trial | null>(on ? { id: 'progress', before: begin, day: state === 'sunday' ? 'sunday' : 'running' } : null), [picking, setPicking] = useState<TryId | null>(state === 'choosing' ? 'progress' : null), [looking, setLooking] = useState(state === 'before'), [other, setOther] = useState(state === 'phones');
  const [note, setNote] = useState<{ text: string; before: Arrangement; trial: Trial | null } | null>(null), t = trial ? tries[trial.id] : null;
  const live = picking ? (looking ? arr : { ...arr, ...tries[picking].arr }) : trial && looking ? trial.before : arr;
  const begun = () => { if (!picking) return; const before = trial?.before ?? arr; setTrial({ id: picking, before, day: 'running' }); app.set({ ...arr, ...tries[picking].arr }, 'Trying'); setNote(null); setPicking(null); setLooking(false); };
  const end = (keep: boolean) => { if (!trial || !t) return; setNote({ text: keep ? `${t.name} is your Today now.` : 'Today is how it was.', before: arr, trial }); if (!keep) app.set({ ...trial.before, look: arr.look }); setTrial(null); setLooking(false); };
  const undo = () => { if (!note) return; app.set(note.before); setTrial(note.trial); setNote(null); };

  const head = picking ? undefined : trial && t ? (
    <View style={{ paddingHorizontal: gutter - 10, paddingBottom: 12, backgroundColor: leads(live) ? skin.calm : skin.bg }}><View style={[s.head, { backgroundColor: skin.mark }]}>
      {looking ? <Row style={s.between}><T k="strong" style={st.shrink}>This is how it was.</T><Link label={`Back to ${t.name.toLowerCase()}`} onPress={() => setLooking(false)} testID="cap-new" /></Row>
        : trial.day === 'sunday' ? <Rise style={s.sunday}><T k="title" s={25}>You’ve had this Today for a week. Keep it?</T><T>{t.use}</T><Pair>{[<Btn key="k" label="Keep it" onPress={() => end(true)} testID="cap-keep" />, <Btn key="g" quiet label="Go back" onPress={() => end(false)} testID="cap-goback" />]}</Pair><T s={16} c="soft">Not sure? Nothing moves until you answer.</T></Rise>
        : other ? <Rise style={s.other}><T k="strong">Your other phone is trying Just the workout.</T><T s={16}>Each phone keeps its own until Sunday, or choose one for both.</T><Row wrap gap={18}><Link label="This one on both" onPress={() => setOther(false)} /><Link label="The other on both" c="ink" onPress={() => { setOther(false); setTrial({ ...trial, id: 'little' }); app.set({ ...arr, ...tries.little.arr }); }} /></Row></Rise>
        : <><T k="strong">Trying this until Sunday 3 January</T><Row wrap gap={20} style={s.links}><Link label="See how it was" onPress={() => setLooking(true)} testID="cap-before" /><Link label="Stop now" c="ink" onPress={() => end(false)} /><Link label="Sample: go to Sunday" c="soft" onPress={() => setTrial({ ...trial, day: 'sunday' })} testID="cap-sunday" /></Row></>}
    </View></View>
  ) : undefined;
  const panel = picking ? (
    <Panel>
      <T k="title" s={22}>Which one, just for a week?</T>
      <Row wrap gap={8}>{(Object.keys(tries) as TryId[]).map((id) => <Chip key={id} radio label={tries[id].name} on={picking === id} onPress={() => { setPicking(id); setLooking(false); }} />)}</Row>
      <T c="soft">{looking ? 'This is how it is now.' : tries[picking].line}</T>
      <Pair>{[<Btn key="t" label="Try it for a week" onPress={begun} testID="cap-try" />, <Btn key="n" quiet label="Not now" onPress={() => { setPicking(null); setLooking(false); }} />]}</Pair>
      <Link label={looking ? 'Show the new one' : 'Compare with now'} c="ink" onPress={() => setLooking(!looking)} style={s.mid} />
    </Panel>
  ) : null;
  const page = <Pieces screen="today" arr={live} under={(_, i) => (i !== 0 || picking || trial ? null : note ? <Changed text={note.text} onUndo={undo} onClose={() => setNote(null)} style={s.note} /> : <Link label={empty ? 'Try another Today for a week' : 'Try a different Today for a week'} after="chevron-right" onPress={() => setPicking('progress')} style={s.note} testID="cap-week" />)} />;
  return <AppFrame app={{ ...app, arr: live }} head={app.tab === 'today' ? head : undefined} today={page} panel={app.tab === 'today' ? panel : null} start={!picking} screenKey={`${picking ?? ''}${looking}`} />;
}
const s = StyleSheet.create({ head: { paddingTop: 12, paddingBottom: 6, paddingHorizontal: 18, borderRadius: 24 }, between: { justifyContent: 'space-between', flexWrap: 'wrap', columnGap: 12 }, sunday: { gap: 12, paddingBottom: 8, paddingTop: 4 }, other: { gap: 4 }, links: { rowGap: 0 }, note: { marginTop: 10 }, mid: { alignSelf: 'center' } });
