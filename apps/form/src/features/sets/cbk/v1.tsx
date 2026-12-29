// 1. A piece that leaves keeps a quiet line in its place for two weeks. There is no history page: the way back is where you look for the thing.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { pieces, type PieceId } from './data';
import { AppFrame, ONLY_PAGE, useApp } from './frame';
import { Changed, Chip, Link, reveal, Rise, Row, st, T, useKit } from './kit';
import { apply, cap, missing, NORMAL, pageOn, placeFor, restorePiece, same, STORY, storyFor, takeBack, told, until, weekday, when, type Arrangement } from './model';
import { pieceKey, Pieces } from './pieces';
import { useStore } from './store';
import { gaps, radii, sizes } from './tokens';
import type { VersionProps } from './versions';

type Note = { id: PieceId | null; text: string };
const DAYS = [[21, 'Last Monday'], [16, 'Before 17 December'], [0, 'How it came']] as const;

function Line({ text, action, onAction, open, onOpen, children }: { text: string; action: string; onAction: () => void; open?: boolean; onOpen?: () => void; children?: React.ReactNode }) {
  const { skin, roomy } = useKit();
  return (
    <View style={[s.line, { backgroundColor: skin.sand }]}>
      <View style={[st.row, roomy && st.stack, roomy && s.left, s.head]}>
        <Pressable accessibilityRole="button" accessibilityLabel={text} accessibilityHint="Opens when and where it was put away" accessibilityState={{ expanded: !!open }} disabled={!onOpen} onPress={onOpen} style={[st.fill, s.words]}><T s={16} c="soft">{text}</T></Pressable>
        <Link label={action} icon="undo-2" onPress={onAction} />
      </View>
      {open ? <Rise style={s.more}>{children}</Rise> : null}
    </View>
  );
}

export function V1({ state }: VersionProps) {
  const store = useStore(storyFor(state)), app = useApp(store), { arr } = app, { skin, gutter } = useKit();
  const [note, setNote] = useState<Note | null>(null), [open, setOpen] = useState<PieceId | null>(null), [closed, setClosed] = useState<readonly PieceId[]>([]), [days, setDays] = useState(false), [fresh, setFresh] = useState(state === 'new-phone'), [told2, setTold2] = useState<readonly PieceId[]>(state === 'devices' ? ['sleep', 'walking'] : []);
  const change = (next: Arrangement, id: PieceId | null, text: string) => { store.change({ phone: next }, text); setNote({ id, text }); setOpen(null); setDays(false); reveal(pieceKey('today', id ?? 'workout')); };
  const undo = () => { store.undo(); setNote(null); };
  const answered = (id: PieceId) => setTold2(told2.filter((x) => x !== id));

  const normal = [...store.log].reverse().find((e) => e.device === 'phone'), isNormal = normal?.kind === 'normal' && same(arr, NORMAL);
  const all = fresh ? [] : missing(store.log, arr, 'today', 'phone', 0).filter((x) => !(isNormal && x.entry.kind === 'normal')), recent = all.filter((x) => x.entry.day >= 15 && !closed.includes(x.id)), older = all.filter((x) => x.entry.day < 15 || closed.includes(x.id));
  const lines = recent.map(({ id, entry }) => ({
    key: id, at: Math.max(1, placeFor(arr, entry.before, 'today', id)), node: (
      <Line text={`${pieces[id].name} was here until ${until(entry.day)}.`} action="Bring it back" onAction={() => change(restorePiece(arr, entry.before, 'today', id), id, 'Back where it was.')} open={open === id} onOpen={() => setOpen(open === id ? null : id)}>
        <T s={16}>{`You put it away at ${entry.time}, on this phone. This line stays for two weeks. After that you’ll find it at the foot of this page.`}</T>
        <Row wrap gap={20}><Link label="Clear the line" c="ink" onPress={() => { setClosed([...closed, id]); setOpen(null); }} />{store.log.filter((e) => e.day === entry.day && e.device === 'phone').length > 1 ? <Link label={`Take back all of ${weekday(entry.day)}`} c="ink" onPress={() => change(store.log.filter((e) => e.day === entry.day && e.device === 'phone').reverse().reduce(takeBack, arr), id, `Everything you changed on ${weekday(entry.day)} is taken back.`)} /> : null}</Row>
      </Line>
    ),
  }));
  if (isNormal && normal) lines.unshift({ key: 'workout', at: 1, node: <Line text={`This phone went back to normal at ${normal.time}. Your own page is kept.`} action="Put mine back" onAction={() => change(normal.before, null, 'Your own page is back.')} /> });
  if (fresh) lines.unshift({ key: 'workout', at: 1, node: <Line text="This phone is new, so the page is as it came. Your old phone’s page is safe." action="Use my page" onAction={() => { setFresh(false); change(STORY.now.phone, null, 'This is the page from your old phone. Nothing changed on the tablet.'); }} /> });

  const under = ({ id }: { id: PieceId }, i: number) => {
    if (note && (note.id === id || (note.id === null && i === 0))) return <Changed text={note.text} onUndo={undo} onClose={() => setNote(null)} style={s.under} />;
    if (told2.includes(id) && id === 'sleep') return <View style={[s.from, { backgroundColor: skin.mark }]}><T s={16}>You added this on your tablet on Sunday, so it’s here too.</T><Row wrap gap={18}><Link label="Keep it" onPress={() => answered(id)} /><Link label="Not on this phone" c="ink" onPress={() => { answered(id); change(apply(arr, { t: 'away', screen: 'today', id }), null, 'Sleep is put away here. It stays on the tablet.'); }} /></Row></View>;
    if (told2.includes(id) && id === 'walking') return <View style={[s.from, { backgroundColor: skin.mark }]}><T s={16}>You put this away on your tablet on Sunday. It stays on this phone.</T><Row wrap gap={18}><Link label="Fine" onPress={() => answered(id)} /><Link label="Put it away here too" c="ink" onPress={() => { answered(id); change(apply(arr, { t: 'away', screen: 'today', id }), null, 'Walking is put away on both.'); }} /></Row></View>;
    return null;
  };
  const last = [...store.log].reverse().find((e) => e.device === 'phone' && !same(e.kind === 'change' ? takeBack(arr, e) : e.before, arr));
  const page = (
    <View style={s.page}>
      <Pieces screen="today" arr={arr} inserts={lines} under={under} ring={note?.id ? [note.id] : undefined} />
      <View style={[s.foot, { paddingHorizontal: gutter }]}>
        {store.log.length ? <>
          {older.length ? <><T k="strong" s={17}>Put away earlier</T><Row wrap gap={8}>{older.map(({ id, entry }) => <Chip key={id} icon="plus" label={pieces[id].name} spoken={`Bring ${pieces[id].inline} back`} onPress={() => { setClosed(closed.filter((x) => x !== id)); change(restorePiece(arr, entry.before, 'today', id), id, 'Back where it was.'); }} />)}</Row></> : null}
          <Link label="Take this page back to a day" c="ink" after={days ? 'chevron-up' : 'chevron-down'} onPress={() => { setDays(!days); if (!days) reveal('cbk-days', 120, 'end'); }} />
          {days ? <View nativeID="cbk-days"><Rise style={s.days}><Row wrap gap={8}>{DAYS.map(([day, label]) => <Chip key={label} label={label} onPress={() => change(day ? pageOn(STORY.log, day) : NORMAL, null, day ? `This page looks like it did ${label === 'Last Monday' ? 'last Monday' : label.toLowerCase()}.` : 'This page is how it came.')} />)}</Row><T s={16} c="soft">{`On this phone only. ${ONLY_PAGE}`}</T></Rise></View> : null}
        </> : <Row gap={12}><Icon name="undo-2" size={20} color={skin.soft} /><T s={16} c="soft" style={st.fill}>When you put something away, a line stays in its place for two weeks so you can bring it back.</T></Row>}
      </View>
    </View>
  );
  return <AppFrame app={app} today={page} settings={last ? <View><T k="strong" s={19}>Your last change</T><T s={16} c="soft" style={s.last}>{`${cap(told(last))}, ${when(last.day)}, on this phone.`}</T><Link label="Take it back" icon="undo-2" onPress={() => { change(last.kind === 'change' ? takeBack(arr, last) : last.before, null, 'Your last change is taken back. The rest stayed.'); setFresh(false); app.go('today'); }} testID="cbk-last" /></View> : null} />;
}
const s = StyleSheet.create({
  page: { gap: gaps.s14 }, line: { borderRadius: radii.s18, paddingLeft: gaps.s16, paddingRight: gaps.s12, paddingVertical: gaps.s4 }, head: { columnGap: gaps.s12 }, left: { alignItems: 'flex-start' }, words: { minHeight: sizes.s48, justifyContent: 'center', paddingVertical: gaps.s4 }, more: { paddingBottom: gaps.s6, gap: gaps.s4 },
  under: { marginTop: gaps.s8 }, from: { borderRadius: radii.s18, paddingHorizontal: gaps.s14, paddingTop: gaps.s12, paddingBottom: gaps.s2, marginTop: gaps.s6 }, foot: { paddingTop: gaps.s12, gap: gaps.s10 }, last: { marginTop: gaps.s8 }, days: { gap: gaps.s10 },
});
