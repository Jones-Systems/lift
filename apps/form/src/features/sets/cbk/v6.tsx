// 6. An album. Form keeps a picture of the real page each time it changes; use a whole one, or press a single piece in it to take just that.
import { useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { pieces, type PieceId } from './data';
import { AppFrame, Field, ONLY_PAGE, Page, useApp } from './frame';
import { Btn, Changed, Chip, Link, Pair, reveal, Rise, Round, Row, st, T, useKit } from './kit';
import { cap, has, list, NORMAL, pageOn, restorePiece, same, STORY, storyFor, until, type Arrangement } from './model';
import { pieceKey, Pieces } from './pieces';
import { Mini } from './preview';
import { useStore } from './store';
import { gaps, radii, sizes } from './tokens';
import type { VersionProps } from './versions';

type Picture = { key: string; caption: string; line: string; arr: Arrangement };
const NAMES = ['Everyday', 'Travel weeks', 'Squat days'] as const;

export function V6({ state }: VersionProps) {
  const store = useStore(storyFor(state === 'devices' ? 'start' : state)), app = useApp(store, { page: state === 'album' || state === 'devices' || state === 'new-phone' ? 'album' : null }), { arr } = app, { gutter, empty, short, width, skin, roomy } = useKit();
  const [named, setNamed] = useState<Readonly<Record<string, string>>>(state === 'album' || state === 'normal' ? { d21: 'Squat days' } : {}), [naming, setNaming] = useState(false), [typed, setTyped] = useState(''), [at, setAt] = useState(0), [piece, setPiece] = useState<PieceId | null>(null), [both, setBoth] = useState(state === 'devices'), [note, setNote] = useState<{ text: string; id: PieceId | null } | null>(null), scroller = useRef<ScrollView>(null);
  const pageAt = (day: number) => pageOn(STORY.log, day), normalled = [...store.log].reverse().find((e) => e.kind === 'normal' && e.device === 'phone');
  const first = (key: string) => (key === 'before' || key === 'old' ? 0 : 1);
  const album: Picture[] = [
    ...(normalled ? [{ key: 'before', caption: 'Before you went back to normal', line: 'Kept at 7:52 this morning', arr: normalled.before }] : []),
    ...(state === 'new-phone' ? [{ key: 'old', caption: 'Your old phone', line: 'As it was yesterday', arr: STORY.now.phone }] : []),
    { key: 'd21', caption: `Until ${until(22)}`, line: 'With the back squat chart', arr: pageAt(21) },
    { key: 'd25', caption: `Until ${until(26)}`, line: 'Walking moved up, no balance yet', arr: pageAt(25) },
    { key: 'd16', caption: 'Until 17 December', line: 'Shoulder work lower down', arr: pageAt(16) },
    { key: 'd12', caption: 'Until 13 December', line: 'With your last workout', arr: pageAt(12) },
    { key: 'normal', caption: 'How it came', line: 'Always here', arr: NORMAL },
  ].map((x) => ({ ...x, caption: named[x.key] ?? x.caption, line: named[x.key] ? x.caption : x.line })).sort((a, b) => first(a.key) - first(b.key));
  const now = album[Math.min(at, album.length - 1)], scale = roomy ? 0.5 : short ? 0.5 : 0.6, w = 402 * scale, h = short ? 158 : roomy ? 200 : 314, step = w + 18, side = (width - w) / 2;
  const go = (i: number) => { const to = Math.max(0, Math.min(album.length - 1, i)); setAt(to); setPiece(null); setNaming(false); scroller.current?.scrollTo({ x: to * step, animated: true }); };
  const use = (next: Arrangement, text: string, id: PieceId | null = null) => { store.change({ phone: next }, text); setNote({ text, id }); setPiece(null); app.go('today'); reveal(pieceKey('today', id ?? 'workout'), 160); };
  const name = (value: string) => { if (!value.trim()) return; setNamed({ ...named, [now.key]: value.trim() }); setNaming(false); setTyped(''); };

  const foot: ReactNode = naming ? null : piece ? (
    <Rise style={s.gap}><T s={17}>{`${pieces[piece].name}, just this one. Everything else on this phone stays.`}</T><Pair>{[<Btn key="a" soft small label={has(arr, 'today', piece) ? 'Put it as it was here' : 'Put it back on Today'} onPress={() => use(restorePiece(arr, now.arr, 'today', piece), has(arr, 'today', piece) ? 'As it was in the picture. The rest stayed.' : 'Back on Today. The rest stayed.', piece)} testID="cbk-only" />, <Btn key="b" quiet small label="Not now" onPress={() => setPiece(null)} />]}</Pair></Rise>
  ) : <Row gap={10}><View style={st.fill}><Btn soft small label={same(now.arr, arr) ? 'This is how it is now' : 'Use this page'} disabled={same(now.arr, arr)} onPress={() => use(now.arr, `This phone now shows “${now.caption}”.`)} testID="cbk-use" /></View>{now.key === 'normal' ? null : <Btn quiet small label={named[now.key] ? 'Rename' : 'Name it'} onPress={() => { setNaming(true); setTyped(''); }} />}</Row>;
  const albumPage = (
    <Page onBack={() => app.open(null)} foot={both ? null : foot}>
      <View style={s.gap}>
        <T k="title" s={short ? 24 : 28} accessibilityRole="header">{state === 'new-phone' && same(arr, NORMAL) ? 'Which page to begin with?' : both ? 'Phone and tablet, now' : 'Your pages'}</T>
        {both ? null : <T s={17}>{short || roomy ? 'Press one piece to take only that.' : 'Use a whole page, or press one piece in it to take only that.'}</T>}
        <Row wrap gap={8}><Chip radio label="Earlier pages" on={!both} onPress={() => setBoth(false)} /><Chip radio label="Phone and tablet" on={both} onPress={() => { setBoth(true); setPiece(null); }} /></Row>
      </View>
      {both ? <Beside store={store} use={use} onUndo={store.undo} /> : <>
        <ScrollView ref={scroller} horizontal showsHorizontalScrollIndicator={false} {...({ dataSet: { side: '1' } } as object)} style={[st.grow, { marginHorizontal: -gutter }, { scrollSnapType: 'x mandatory' } as object]} contentContainerStyle={{ paddingHorizontal: side, gap: gaps.s18, paddingVertical: gaps.s4 }} scrollEventThrottle={48} onScroll={(e) => { const i = Math.round(e.nativeEvent.contentOffset.x / step); if (i !== at && i >= 0 && i < album.length) { setAt(i); setPiece(null); setNaming(false); } }}>
          {album.map((x, i) => <View key={x.key} style={[{ scrollSnapAlign: 'center' } as object, { opacity: i === at ? 1 : 0.62 }]}>{i === at ? <Mini plain arr={x.arr} scale={scale} height={h} label={x.caption} ring={piece ? [piece] : undefined} onPiece={(id) => setPiece(id === 'workout' ? null : id)} /> : <Pressable accessibilityRole="button" accessibilityLabel={`Show ${x.caption}`} onPress={() => go(i)}><Mini plain arr={x.arr} scale={scale} height={h} label={x.caption} /></Pressable>}</View>)}
        </ScrollView>
        <Row gap={6}><Round icon="chevron-left" label="Newer page" plain disabled={at === 0} onPress={() => go(at - 1)} /><View style={[st.fill, s.caption]}><T k="num" s={22} center>{cap(now.caption)}</T><T s={16} c="soft" center>{now.line}</T></View><Round icon="chevron-right" label="Older page" plain disabled={at === album.length - 1} onPress={() => go(at + 1)} /></Row>
        {naming ? <Rise style={s.gap}><Row wrap gap={8}>{NAMES.map((x) => <Chip key={x} label={x} onPress={() => name(x)} />)}</Row><Field value={typed} onChange={setTyped} onSend={() => name(typed)} placeholder="Or your own name" label="Name for this page" /></Rise> : null}
      </>}
    </Page>
  );
  const home = (
    <View style={s.home}>
      <Pieces screen="today" arr={arr} ring={note?.id ? [note.id] : undefined} under={({ id }, i) => (note && (note.id === id || (!note.id && i === 0)) ? <Changed text={note.text} onUndo={() => { store.undo(); setNote(null); }} onClose={() => setNote(null)} style={s.under} /> : null)} />
    </View>
  );
  const dock = empty ? null : note ? null : (
    <Pressable accessibilityRole="button" accessibilityLabel="Your earlier pages" onPress={() => app.open('album')} style={({ pressed }) => [s.shelf, { marginHorizontal: gutter, backgroundColor: skin.mark }, pressed && st.pressed]} testID="cbk-album">
      {roomy ? null : <View style={s.stack}>{[pageAt(16), pageAt(25), pageAt(21)].map((x, i) => <View key={i} style={[s.card, { left: i * 24, zIndex: i }]}><Mini plain arr={x} scale={0.13} height={58} label="" /></View>)}</View>}
      <View style={st.fill}><T k="strong" s={17}>Your earlier pages</T><T s={16} c="soft">{state === 'normal' ? 'Yours is kept here too' : 'Four pictures kept'}</T></View>
    </Pressable>
  );
  const none = empty ? <T s={16} c="soft" style={{ paddingHorizontal: gutter, paddingTop: gaps.s16 }}>Each time you change this page, a picture of how it was is kept for you. There are none yet.</T> : null;
  return <AppFrame app={app} today={<>{home}{none}</>} dock={dock} pages={{ album: albumPage }} settings={empty ? null : <View style={s.gap}><T k="strong" s={19}>{Object.keys(named).length ? `Your pages: ${list(Object.values(named))}` : 'Your pages'}</T><T s={16} c="soft">{`Pictures of your own pages, seen only by you. ${ONLY_PAGE}`}</T><Link label="Open the album" after="chevron-right" onPress={() => app.open('album')} /></View>} />;
}

/** Two pages side by side, each in its own proportions. Neither changes until one is given to the other. */
function Beside({ store, use, onUndo }: { store: ReturnType<typeof useStore>; use: (next: Arrangement, text: string) => void; onUndo: () => void }) {
  const { short, roomy } = useKit(), [given, setGiven] = useState(false), { phone, tablet } = store.now, h = short ? 170 : 270;
  const only = (a: Arrangement, b: Arrangement) => list(a.today.filter((x) => !has(b, 'today', x.id)).map((x) => pieces[x.id].inline));
  return (
    <View style={s.wide}>
      <View style={s.pair}>
        <View style={s.gap}><Mini plain arr={phone} scale={0.35} height={h} label="This phone now" /><T k="strong" s={17} center>This phone</T></View>
        <View style={s.gap}><Mini plain arr={tablet} from={620} scale={0.315} height={h} label="Your tablet now" /><T k="strong" s={17} center>Your tablet</T></View>
      </View>
      <T s={17}>{same(phone, tablet) ? 'Both show the same page now.' : `They look different because you changed each one. Only the phone has ${only(phone, tablet)}. Only the tablet has ${only(tablet, phone)}.`}</T>
      {given ? <Changed text="The tablet shows this phone’s page. Its own is kept in the album." onUndo={() => { onUndo(); setGiven(false); }} /> : same(phone, tablet) ? null : <View style={roomy ? st.stack : s.gap}>
        <Btn soft small label="Use the tablet’s page on this phone" onPress={() => use(tablet, 'This phone shows your tablet’s page. The tablet didn’t change.')} />
        <Btn quiet small label="Use this phone’s page on the tablet" onPress={() => { store.change({ tablet: phone }, 'The tablet took this phone’s page'); setGiven(true); }} />
      </View>}
      <T s={16} c="soft">Leaving them different is fine too.</T>
    </View>
  );
}
const s = StyleSheet.create({
  gap: { gap: gaps.s10 }, home: { gap: gaps.s16 }, under: { marginTop: gaps.s10 }, caption: { gap: gaps.s2, minHeight: sizes.s56, justifyContent: 'center' }, shelf: { flexDirection: 'row', alignItems: 'center', gap: gaps.s14, borderRadius: radii.s22, paddingHorizontal: gaps.s14, paddingVertical: gaps.s8, marginTop: gaps.s6, overflow: 'hidden' }, stack: { width: sizes.s102, height: sizes.s58 }, card: { position: 'absolute', top: 0 },
  pair: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: gaps.s12 }, wide: { gap: gaps.s14 },
});
