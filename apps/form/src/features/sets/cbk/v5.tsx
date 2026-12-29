// 5. Form says what is different before being asked: a few sentences at the top of the page. Press a sentence to take back just that.
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { pieces, type PieceId } from './data';
import { AppFrame, ONLY_PAGE, Page, useApp } from './frame';
import { Btn, Changed, Link, reveal, Rise, Row, st, T, useKit } from './kit';
import { apply, cap, changesIn, count, dayName, has, list, NORMAL, pageOn, restorePiece, same, STORY, storyFor, takeBack, weekday, when, type Arrangement, type Entry } from './model';
import { pieceKey, Pieces } from './pieces';
import { useStore } from './store';
import { gaps, sizes } from './tokens';
import type { VersionProps } from './versions';

type Line = { key: string; text: string; act?: string; onAct?: () => void; alt?: string; onAlt?: () => void; after?: string };
/** A paragraph whose sentences can each be pressed. The choice opens under the sentence it belongs to. */
function Passage({ lines, open, onOpen, size = 21 }: { lines: readonly Line[]; open: string | null; onOpen: (key: string | null) => void; size?: number }) {
  const { skin } = useKit();
  return <View>{lines.map((x) => (
    <View key={x.key}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open === x.key }} accessibilityLabel={x.text} onPress={() => onOpen(open === x.key ? null : x.key)} style={({ pressed }) => [s.sentence, pressed && st.pressed]}><T k="num" s={size} style={[s.said, { textDecorationColor: skin.tint2 }, open === x.key && { textDecorationColor: skin.accent }]}>{x.text}</T></Pressable>
      {open === x.key ? <Rise style={s.acts}><Row wrap gap={20}>{x.onAct ? <Link label={x.act ?? ''} icon="undo-2" onPress={x.onAct} /> : null}<Link label="Leave it" c="ink" onPress={() => onOpen(null)} />{x.onAlt ? <Link label={x.alt ?? ''} c="ink" onPress={x.onAlt} /> : null}</Row></Rise> : null}
    </View>
  ))}</View>;
}

const tidied = (['walking', 'next'] as const).reduce<Arrangement>((a, id) => apply(a, { t: 'away', screen: 'today', id }), STORY.now.phone);
const tidyStory = { now: { ...STORY.now, phone: tidied }, log: [...STORY.log, { id: 'tidy', day: 29, time: '6:00 am', device: 'phone' as const, before: STORY.now.phone, after: tidied, kind: 'tidy' as const, text: 'Form tidied Today, as you asked it to each month' }] };

export function V5({ state }: VersionProps) {
  const store = useStore(state === 'tidy' ? tidyStory : storyFor(state)), app = useApp(store), { arr } = app, { gutter, empty, short } = useKit();
  const [open, setOpen] = useState<string | null>(null), [read, setRead] = useState(false), [note, setNote] = useState<{ text: string; id: PieceId | null } | null>(null), [monthly, setMonthly] = useState(true);
  const change = (next: Arrangement, text: string, id: PieceId | null) => { store.change({ phone: next }, text); setNote({ text, id: id && has(next, 'today', id) ? id : null }); setOpen(null); app.go('today'); reveal(pieceKey('today', id && has(next, 'today', id) ? id : 'workout'), 140); };
  const sentence = (e: Entry): Line => {
    const d = changesIn(e), first = d[0], still = e.kind === 'change' && !same(takeBack(arr, e), arr), back = first?.kind === 'gone' ? 'Bring it back' : first?.kind === 'added' ? 'Take it off again' : 'Put it back where it was';
    return { key: e.id, text: `${cap(when(e.day))} ${e.text ? e.text.replace(/^You /, 'you ') : `you ${list(d.map((x) => x.did))}`}.`, act: still ? back : undefined, onAct: still ? () => change(takeBack(arr, e), first.kind === 'gone' ? 'Back where it was. Everything else stayed.' : 'Only that was taken back.', first.id) : undefined, alt: e.day < 29 ? `Whole page, before ${weekday(e.day)}` : undefined, onAlt: e.day < 29 ? () => change(pageOn(STORY.log, e.day - 1), `This page is as it was on ${dayName(e.day - 1)}.`, null) : undefined };
  };
  const mine = store.log.filter((e) => e.device === 'phone' && e.kind === 'change'), recent = mine.filter((e) => e.day > 21 && !same(takeBack(arr, e), arr));
  const lines: Line[] = state === 'tidy' ? (['walking', 'next'] as const).filter((id) => !has(arr, 'today', id)).map((id) => ({ key: id, text: `${pieces[id].name} is put away. You last opened it on ${pieces[id].lastOpened}.`, act: 'Bring it back', onAct: () => change(restorePiece(arr, STORY.now.phone, 'today', id), 'Back where it was.', id) }))
    : state === 'devices' ? [
      { key: 'sleep', text: 'Sleep came here from the tablet.', act: 'Not on this phone', onAct: () => change(apply(arr, { t: 'away', screen: 'today', id: 'sleep' }), 'Sleep is off this phone. It stays on the tablet.', null) },
      { key: 'balance', text: 'Balance went to the tablet from here.', act: 'Not on the tablet', onAct: () => { store.change({ tablet: apply(store.now.tablet, { t: 'away', screen: 'today', id: 'balance' }) }, 'Balance stays on this phone only'); setNote({ text: 'Balance is on this phone only.', id: 'balance' }); setOpen(null); } },
      { key: 'walking', text: 'You put walking away on the tablet. It stays here.', act: 'Put it away here too', onAct: () => change(apply(arr, { t: 'away', screen: 'today', id: 'walking' }), 'Walking is put away on both.', null) },
    ] : recent.map(sentence);
  const intro = state === 'tidy' ? 'Your monthly tidy ran this morning.' : state === 'devices' ? 'Your phone and tablet were apart on Sunday. Nothing you added was lost.' : `${cap(count(recent.length))} ${recent.length === 1 ? 'thing has' : 'things have'} changed here since last Monday.`;

  const plain = (title: string, body: string, act: ReactNode) => <View style={[s.note, { paddingHorizontal: gutter }]}><T k="title" s={26}>{title}</T><T s={17} c="soft">{body}</T><Row wrap gap={10}>{act}</Row></View>;
  let top: ReactNode = null; const back = store.log[store.log.length - 1];
  if (state === 'normal' && back?.kind === 'normal') top = plain('You went back to normal this morning.', 'Only on this phone. Your own page is kept, for as long as you like.', <><Btn soft small label="Put mine back" onPress={() => change(back.before, 'Your own page is back.', null)} /></>);
  else if (state === 'new-phone' && same(arr, NORMAL)) top = plain('This phone is new.', 'Your workouts and plan are here. The page is as it came until you say.', <><Btn soft small label="Bring my page over" onPress={() => change(STORY.now.phone, 'This is the page from your old phone.', null)} /><Btn quiet small label="Begin fresh" onPress={() => setRead(true)} /></>);
  else if (lines.length && !read && !note && !empty) top = (
    <View style={[s.note, { paddingHorizontal: gutter }]}>
      <T k="title" s={short ? 22 : 25}>{intro}</T><Passage lines={lines} open={open} onOpen={setOpen} size={short ? 19 : 20} />
      <Row wrap gap={20}><Link label="Fine as it is" c="ink" onPress={() => setRead(true)} testID="cbk-fine" />{state === 'tidy' ? <Link label="Take the tidy back" onPress={() => change(STORY.now.phone, 'The tidy is taken back. Both pieces are here again.', null)} /> : null}</Row>
    </View>
  );
  if (read && state === 'new-phone' && same(arr, NORMAL)) top = null;
  const weeks: readonly (readonly [string, number, number])[] = [['This week and last', 20, 29], ['The week before', 13, 19], ['Earlier', 1, 12]];
  const diary = (
    <Page title="What changed, and when" onBack={() => app.open(null)}>
      {mine.length ? <>{weeks.map(([name, a, b]) => { const said = store.log.filter((e) => e.device === 'phone' && e.day >= a && e.day <= b).reverse(); return said.length ? <View key={name} style={s.week}><T s={16} c="soft">{name}</T><Passage lines={said.map(sentence)} open={open} onOpen={setOpen} size={20} /></View> : null; })}<T s={16} c="soft">{`This phone only. ${ONLY_PAGE}`}</T></> : <T s={18}>Nothing yet. When you change a page, it is written down here in a sentence you can take back.</T>}
    </Page>
  );
  const today = (
    <View style={s.page}>
      {top}
      <Pieces screen="today" arr={arr} below={!!top} ring={note?.id ? [note.id] : undefined} under={({ id }, i) => (note && (note.id === id || (!note.id && i === 0)) ? <Changed text={note.text} onUndo={() => { store.undo(); setNote(null); }} onClose={() => { setNote(null); }} style={s.under} /> : null)} />
      <View style={{ paddingHorizontal: gutter, paddingTop: gaps.s10 }}>{empty ? <T s={16} c="soft">If this page ever changes, you’ll read about it at the top, in a sentence or two.</T> : <Link label="What changed, and when" after="chevron-right" c="ink" onPress={() => { setOpen(null); app.open('diary'); }} testID="cbk-diary" />}</View>
    </View>
  );
  const settings = empty ? null : <View style={s.week}><T k="strong" s={19}>A tidy each month</T><T s={16} c="soft">{monthly ? 'On the first of the month, pieces you haven’t opened for weeks are put away. You read about it first thing, and can take it back.' : 'Off. Nothing is put away unless you do it.'}</T><Btn quiet small label={monthly ? 'Turn the tidy off' : 'Tidy each month'} onPress={() => setMonthly(!monthly)} style={s.left} /></View>;
  return <AppFrame app={app} today={today} tint={!top} pages={{ diary }} settings={settings} />;
}
const s = StyleSheet.create({
  page: { gap: gaps.s18 }, note: { gap: gaps.s8 }, sentence: { minHeight: sizes.s46, justifyContent: 'center', paddingVertical: gaps.s5 }, said: { textDecorationLine: 'underline', textDecorationStyle: 'solid', textUnderlineOffset: 5 } as object, acts: { paddingBottom: gaps.s6 }, week: { gap: gaps.s6 }, under: { marginTop: gaps.s10 }, left: { alignSelf: 'flex-start' },
});
