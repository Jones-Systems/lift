// 7. Each device is itself. Being different is fine; copying is something you choose, one piece or a whole page, and the tablet can be lent.
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { pieces, TODAY, type PieceId } from './data';
import { AppFrame, ONLY_PAGE, Page, useApp } from './frame';
import { Btn, Changed, Chip, Link, Pair, reveal, Rise, Row, st, T, useKit } from './kit';
import { changesIn, has, list, NORMAL, restorePiece, same, STORY, storyFor, takeBack, when, type Arrangement, type DeviceId, type Pages } from './model';
import { pieceKey, Pieces } from './pieces';
import { Mini } from './preview';
import { useStore } from './store';
import { gaps, radii, sizes, strokes } from './tokens';
import type { VersionProps } from './versions';

export function V7({ state }: VersionProps) {
  const store = useStore(storyFor(state === 'devices' ? 'start' : state)), app = useApp(store, { page: ['devices', 'lent', 'new-phone'].includes(state) ? 'devices' : null }), { arr } = app, { skin, gutter, empty, short, width } = useKit();
  const [sel, setSel] = useState<DeviceId>(state === 'lent' ? 'tablet' : 'phone'), [lent, setLent] = useState(state === 'lent'), [ask, setAsk] = useState<'copy' | 'lend' | null>(null), [note, setNote] = useState<{ text: string; id: PieceId | null; undo?: boolean } | null>(null), [chosen, setChosen] = useState(state !== 'new-phone');
  const { phone, tablet } = store.now, other: DeviceId = sel === 'phone' ? 'tablet' : 'phone', me = sel === 'phone' ? phone : tablet, them = sel === 'phone' ? tablet : phone, label = { phone: 'This phone', tablet: 'Your tablet' }, inline = { phone: 'this phone', tablet: 'your tablet' };
  const act = (pages: Partial<Pages>, text: string, id: PieceId | null = null) => { store.change(pages, text); setNote({ text, id, undo: true }); setAsk(null); };
  const undo = () => { store.undo(); setNote(null); };
  const last = [...store.log].reverse().find((e) => e.device === sel && !same(e.kind === 'change' ? takeBack(me, e) : e.before, me)), theirs = them.today.filter((x) => !has(me, 'today', x.id));
  const differ = phone.today.filter((x) => !has(tablet, 'today', x.id)).length + tablet.today.filter((x) => !has(phone, 'today', x.id)).length;

  const device = (id: DeviceId, scale: number, from: number, h: number) => { const on = sel === id, away = id === 'tablet' && lent; return (
    <Pressable key={id} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={label[id]} onPress={() => { setSel(id); setAsk(null); setNote(null); }} style={({ pressed }) => [s.device, pressed && st.pressed]} testID={`cbk-${id}`}>
      <View style={[s.edge, { borderColor: on ? skin.accent : skin.tint2, backgroundColor: skin.panel }]}><Mini plain bare={away} arr={away ? NORMAL : store.now[id]} from={from} scale={scale} height={h} label={`${label[id]}, as it is now`} /></View>
      <Row gap={6} style={s.name}>{on ? <Icon name="check" size={18} color={skin.accent} /> : null}<T k={on ? 'strong' : 'text'} s={17}>{label[id]}</T></Row>
    </Pressable>
  ); };

  let body: ReactNode;
  if (sel === 'tablet' && lent) body = <Rise style={s.gap}>
    <T k="num" s={24}>Lent since this morning.</T><T s={17}>It shows a plain page and none of your numbers. Anything they arrange stays on the tablet and is cleared when you have it back.</T>
    <Btn soft small label="I have the tablet back" onPress={() => { setLent(false); setNote({ text: 'The tablet is as you left it on Sunday.', id: null }); }} testID="cbk-back-home" />
  </Rise>;
  else if (ask === 'copy') body = <Rise style={s.gap}>
    <T k="num" s={24}>{`Make ${inline[other]} look like ${inline[sel]}?`}</T><T s={17}>{`Only ${inline[other]} changes. How it looks now is kept, so you can put it back. ${ONLY_PAGE.split('. ')[1]}`}</T>
    <Pair>{[<Btn key="a" soft small label={`Change ${inline[other]}`} onPress={() => act({ [other]: me }, `${label[other]} now looks like ${inline[sel]}.`)} testID="cbk-copy" />, <Btn key="b" quiet small label="Leave it" onPress={() => setAsk(null)} />]}</Pair>
  </Rise>;
  else if (ask === 'lend') body = <Rise style={s.gap}>
    <T k="num" s={24}>Lend the tablet?</T><T s={17}>Whoever has it sees Form as it came, without your numbers, your notes or your name. Nothing they do reaches this phone or your training.</T>
    <Pair>{[<Btn key="a" soft small label="Lend it" onPress={() => { setLent(true); setSel('tablet'); setAsk(null); setNote(null); }} testID="cbk-lend" />, <Btn key="b" quiet small label="Not now" onPress={() => setAsk(null)} />]}</Pair>
  </Rise>;
  else body = <View style={s.gap}>
    {note ? <Changed text={note.text} onUndo={note.undo ? undo : undefined} onClose={() => setNote(null)} /> : null}
    {theirs.length ? <><T k="strong" s={17}>{sel === 'phone' ? 'On the tablet, not here' : 'On this phone, not there'}</T><Row wrap gap={8}>{theirs.map(({ id }) => <Chip key={id} icon="plus" label={pieces[id].name} spoken={`Have ${pieces[id].inline} on ${inline[sel]} too`} onPress={() => act({ [sel]: restorePiece(me, them, 'today', id) }, `${pieces[id].name} is on both now.`, id)} />)}</Row></> : <T s={17}>{same(phone, tablet) ? 'Both look the same now, and can still go their own way.' : 'Nothing is missing here.'}</T>}
    {last ? <View style={s.last}><T s={17}>{`Last change ${inline[sel] === 'this phone' ? 'here' : 'there'}: ${last.text ? last.text.replace(/^You /, 'you ') : `you ${list(changesIn(last).map((d) => d.did))}`}, ${when(last.day)}.`}</T><Link label={last.kind === 'normal' ? 'Put mine back' : 'Take that back'} icon="undo-2" onPress={() => act({ [sel]: last.kind === 'change' ? takeBack(me, last) : last.before }, last.kind === 'normal' ? 'Your own page is back.' : `Taken back on ${inline[sel]}. The rest stayed.`)} testID="cbk-last" /></View> : null}
    <View><Link label={`Make ${inline[other]} look like ${sel === 'phone' ? 'this one' : 'it'}`} c="ink" after="chevron-right" onPress={() => { setNote(null); setAsk('copy'); }} /><Link label="Lend the tablet to someone" c="ink" after="chevron-right" onPress={() => { setNote(null); setAsk('lend'); }} /></View>
  </View>;

  const begin = (next: Arrangement, text: string) => { store.change({ phone: next }, text); setChosen(true); setNote({ text, id: null, undo: !same(next, NORMAL) }); app.go('today'); reveal(pieceKey('today', 'workout'), 100); };
  const devices = !chosen ? (
    <Page title="A new phone. How should it look?" onBack={() => { setChosen(true); app.open(null); }}>
      <T s={17}>Your workouts and plan are already here. This only sets up the pages, and only on this phone.</T>
      {([['Like your old phone', STORY.now.phone, 'This phone looks like your old one.'], ['Like the tablet', tablet, 'This phone looks like the tablet. The tablet didn’t change.'], ['As it came', NORMAL, 'As it came. The others are in Settings whenever you want them.']] as const).map(([name, page, text]) => (
        <Pressable key={name} accessibilityRole="button" accessibilityLabel={name} onPress={() => begin(page, text)} style={({ pressed }) => [s.begin, { backgroundColor: skin.sand }, pressed && st.pressed]}>
          <Mini plain arr={page} scale={0.26} height={short ? 96 : 124} label="" /><View style={st.fill}><T k="num" s={22}>{name}</T><T s={16} c="soft">{name === 'As it came' ? 'A clean start' : `With ${list(page.today.filter((x) => !has(NORMAL, 'today', x.id)).map((x) => pieces[x.id].name.toLowerCase()))}`}</T></View>
        </Pressable>
      ))}
    </Page>
  ) : (
    <Page onBack={() => app.open(null)} title={same(phone, tablet) ? 'Two devices, one page.' : 'They differ, and both are right.'} small={short}>
      <T s={17}>{lent ? 'Your tablet is with someone else. This phone is as you had it.' : 'What you change on one stays on that one. Nothing passes between them unless you say so here.'}</T>
      <View accessibilityRole="radiogroup" style={s.pair}>{device('phone', width < 390 ? 0.29 : 0.33, 402, short ? 132 : 226)}{device('tablet', width < 390 ? 0.26 : 0.29, 620, short ? 132 : 226)}</View>
      {body}
    </Page>
  );
  const title = <Pressable accessibilityRole="button" accessibilityLabel="Phone and tablet" onPress={() => app.open('devices')} style={({ pressed }) => [s.title, pressed && st.pressed]} testID="cbk-devices"><T k="strong" s={17} most={1.3}>{TODAY}</T><Row gap={4}><T s={16} c="accent" most={1.2}>{lent ? 'This phone · tablet is lent' : differ ? 'This phone · tablet differs' : 'This phone · tablet is the same'}</T><Icon name="chevron-right" size={18} color={skin.accent} /></Row></Pressable>;
  const today = <><Pieces screen="today" arr={arr} ring={note?.id && has(arr, 'today', note.id) ? [note.id] : undefined} under={({ id }, i) => (note && (note.id === id || (!note.id && i === 0)) ? <Changed text={note.text} onUndo={note.undo ? undo : undefined} onClose={() => setNote(null)} style={s.under} /> : state === 'normal' && i === 0 && last?.kind === 'normal' ? <Changed text="This phone is back to normal. The tablet didn’t change." undo="Put mine back" onUndo={() => act({ phone: last.before }, 'Your own page is back.')} style={s.under} /> : null)} />{empty ? <T s={16} c="soft" style={{ paddingHorizontal: gutter, paddingTop: gaps.s16 }}>When you add another device, it starts like this one. After that each keeps its own page.</T> : null}</>;
  return <AppFrame app={app} title={empty ? undefined : title} today={today} pages={{ devices }} settings={empty ? null : <View style={s.gap}><T k="strong" s={19}>Phone and tablet</T><T s={16} c="soft">Each keeps its own pages. Copy a piece or a page across, or lend the tablet.</T><Link label="See both" after="chevron-right" onPress={() => app.open('devices')} /></View>} />;
}
const s = StyleSheet.create({
  title: { minHeight: sizes.s48, justifyContent: 'center' }, pair: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: gaps.s10 }, device: { gap: gaps.s6 }, edge: { borderWidth: strokes.line, borderRadius: radii.s30, padding: gaps.s3 }, name: { justifyContent: 'center', minHeight: sizes.s26 },
  gap: { gap: gaps.s10 }, last: { gap: 0 }, under: { marginTop: gaps.s10 }, begin: { flexDirection: 'row', alignItems: 'center', gap: gaps.s16, borderRadius: radii.s26, padding: gaps.s12 },
});
