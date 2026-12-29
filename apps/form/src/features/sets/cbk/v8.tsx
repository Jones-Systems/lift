// 8. Start from the thing, not from the time. One list says where every piece is now, on the phone and on the tablet, and a press puts it there.
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { pieceIds, pieces, type PieceId } from './data';
import { AppFrame, ONLY_PAGE, Page, useApp } from './frame';
import { Btn, Changed, Chip, Link, reveal, Rise, Round, Row, st, T, useKit } from './kit';
import { apply, at, cap, has, lostIn, NORMAL, pageOn, rank, restorePiece, same, STORY, storyFor, when, type DeviceId } from './model';
import { pieceKey, Pieces } from './pieces';
import { faces } from './skin';
import { useStore } from './store';
import { gaps, radii, sizes, strokes } from './tokens';
import type { VersionProps } from './versions';

type Filter = 'missing' | 'differs' | 'all';
const other: Record<string, RegExp> = { squat: /chart|graph|weights?|strength/, walking: /steps|chart/, history: /past|log/, balance: /leg|chart/, count: /chart/ };

export function V8({ state }: VersionProps) {
  const store = useStore(storyFor(state === 'devices' ? 'start' : state)), app = useApp(store, { page: ['finding', 'devices', 'new-phone'].includes(state) ? 'find' : null }), { arr } = app, { phone, tablet } = store.now, { skin, gutter, empty, scale, style, roomy, short } = useKit();
  const [text, setText] = useState(state === 'finding' ? 'chart' : ''), [filter, setFilter] = useState<Filter>(state === 'devices' ? 'differs' : state === 'new-phone' || state === 'start' || state === 'largest' ? 'missing' : 'all'), [note, setNote] = useState<{ id: PieceId; text: string; device: DeviceId; rows: readonly PieceId[] } | null>(null), [home, setHome] = useState<{ text: string; id: PieceId | null } | null>(null);
  const old = pageOn(STORY.log, 21), before = state === 'new-phone' ? STORY.now.phone : null, fresh = !!before && !same(phone, before), had = (id: PieceId) => !!before && has(before, 'today', id), was = (id: PieceId, device: DeviceId) => (device === 'phone' && before && had(id) ? before : undefined) ?? lostIn(store.log, store.now[device], id, 'today', device)?.before ?? (device === 'phone' && has(tablet, 'today', id) ? tablet : has(phone, 'today', id) ? phone : has(old, 'today', id) ? old : NORMAL);
  const known = pieceIds.filter((id) => id !== 'workout'), ever = known.filter((id) => has(phone, 'today', id) || has(tablet, 'today', id) || had(id) || lostIn(store.log, phone, id)), missing = ever.filter((id) => !has(phone, 'today', id)), differs = known.filter((id) => has(phone, 'today', id) !== has(tablet, 'today', id));
  const typed = text.trim().toLowerCase(), found = typed ? known.filter((id) => pieces[id].name.toLowerCase().includes(typed) || other[id]?.test(typed)) : filter === 'missing' ? missing : filter === 'differs' ? differs : known;
  /** Rows stay exactly where they are until the last press is undone or the list is changed, so its Undo is never lost. */
  const seen = note ? note.rows : [...found].sort((a, b) => Number(ever.includes(b)) - Number(ever.includes(a)) || Number(has(phone, 'today', a)) - Number(has(phone, 'today', b)));

  const flip = (id: PieceId, device: DeviceId) => {
    const page = store.now[device], here = has(page, 'today', id), place = device === 'phone' ? 'this phone' : 'the tablet';
    const back = was(id, device), next = here ? apply(page, { t: 'away', screen: 'today', id }) : has(back, 'today', id) ? restorePiece(page, back, 'today', id) : apply(page, { t: 'add', screen: 'today', id, size: 's', to: 99 });
    const words = here ? `Off ${place}.` : `On ${place}, ${rank(at(next, 'today', id))} from the top.`; store.change({ [device]: next }, words); setNote({ id, text: words, device, rows: seen });
  };
  const status = (id: PieceId) => {
    const e = lostIn(store.log, phone, id), i = at(phone, 'today', id), also = has(phone, 'progress', id) ? ' Also on Progress.' : '';
    if (i >= 0) return `${cap(rank(i))} on Today.${also}`;
    if (had(id)) return `Was on your old phone.${also}`;
    return e ? `${e.kind === 'normal' ? 'Off since you went back to normal' : `Put away ${when(e.day)}, ${e.time}`}.${also}` : `${has(tablet, 'today', id) ? 'Only on the tablet' : 'Not used yet'}.${also}`;
  };
  const toggle = (id: PieceId, device: DeviceId) => { const on = has(store.now[device], 'today', id); return (
    <Pressable key={device} accessibilityRole="switch" accessibilityState={{ checked: on }} accessibilityLabel={`${pieces[id].name} on ${device === 'phone' ? 'this phone' : 'the tablet'}`} onPress={() => flip(id, device)} style={({ pressed }) => [s.toggle, { backgroundColor: on ? skin.mark : 'transparent', borderColor: on ? skin.mark : skin.tint2 }, pressed && st.pressed]} testID={`cbk-${id}-${device}`}>
      <Icon name={on ? 'check' : 'plus'} size={20} color={on ? skin.accent : skin.soft} />
    </Pressable>
  ); };
  const show = (id: PieceId) => { app.go('today'); setHome({ text: note?.text ?? 'Here it is.', id }); setNote(null); reveal(pieceKey('today', id), 200); };
  const find = (
    <Page onBack={() => { setNote(null); app.open(null); }}>
      <View style={[s.search, { backgroundColor: skin.panel, borderColor: skin.tint2 }]}><Icon name="search" size={21} color={skin.soft} /><TextInput value={text} onChangeText={(x) => { setText(x); setNote(null); }} placeholder="Find a piece, such as “chart”" placeholderTextColor={skin.soft} accessibilityLabel="Find a piece" style={[s.input, { color: skin.ink, fontFamily: faces[style].text, fontSize: 17 * Math.min(scale, 1.25) }]} />{text ? <Round icon="x" label="Clear" plain size={44} onPress={() => { setText(''); setNote(null); }} /> : null}</View>
      {typed ? null : <View accessibilityRole="radiogroup" style={s.filters}>{([['missing', missing.length, 'not here'], ['differs', differs.length, 'differ'], ['all', known.length, 'in all']] as const).map(([key, n, words]) => { const on = filter === key; return <Pressable key={key} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${n} ${words}`} onPress={() => { setFilter(key); setNote(null); }} style={({ pressed }) => [s.filter, { backgroundColor: on ? skin.mark : 'transparent' }, pressed && st.pressed]}><T k="num" s={short ? 26 : 32} c={on ? 'accent' : 'ink'} most={1.3}>{String(n)}</T><T s={16} c={on ? 'ink' : 'soft'} most={1.2}>{words}</T></Pressable>; })}</View>}
      {fresh ? <View style={[s.fresh, { backgroundColor: skin.sand }]}><T s={16}>This phone is new. Your old one’s page is ready to come over, just as it was.</T><Btn soft small label="Bring the whole page over" onPress={() => { setNote(null); store.change({ phone: STORY.now.phone }, 'Brought over from your old phone'); setHome({ text: 'This is the page from your old phone.', id: null }); app.go('today'); }} /></View> : null}
      <View>
        <Row style={s.heads}><T s={16} c="soft" style={st.fill} most={1.2}>{typed ? `${seen.length} found` : filter === 'differs' ? 'Not the same on both' : filter === 'missing' ? 'You had these on Today' : 'Everything Today can show'}</T><T s={16} c="soft" center style={s.col} most={1.1}>Phone</T><T s={16} c="soft" center style={s.col} most={1.1}>Tablet</T></Row>
        {seen.map((id) => (
          <View key={id} style={s.item}>
            <View style={[s.row]}><View style={st.fill}><T k="strong" s={18}>{pieces[id].name}</T><T s={16} c="soft">{status(id)}</T></View>{toggle(id, 'phone')}{toggle(id, 'tablet')}</View>
            {note?.id === id ? <Rise style={roomy ? st.stack : undefined}><Changed text={note.text} onUndo={() => { store.undo(); setNote(null); }} />{note.device === 'phone' && has(phone, 'today', id) ? <Link label="Show me" after="chevron-right" onPress={() => show(id)} style={s.show} testID="cbk-show" /> : null}</Rise> : null}
          </View>
        ))}
        {seen.length ? null : typed ? <View style={s.none}><T s={17}>{`Nothing here is called “${text.trim()}”.`}</T><Row wrap gap={8}>{(['chart', 'walking', 'sleep'] as const).map((x) => <Chip key={x} label={x} onPress={() => { setText(x); setNote(null); }} />)}</Row></View> : <T s={17} style={s.none}>{filter === 'differs' ? 'Phone and tablet show the same pieces.' : 'Nothing is missing. Everything you had on Today is still there.'}</T>}
      </View>
      <T s={16} c="soft">{`A press changes only the device above it. ${ONLY_PAGE.split('. ')[1]}`}</T>
    </Page>
  );
  const normal = store.log.length ? store.log[store.log.length - 1] : undefined;
  const today = <Pieces screen="today" arr={arr} ring={home?.id ? [home.id] : undefined} under={({ id }, i) => (home && (home.id === id || (!home.id && i === 0)) ? <Changed text={home.text} onUndo={store.canUndo ? () => { store.undo(); setHome(null); } : undefined} onClose={() => setHome(null)} style={s.under} /> : i === 0 && normal?.kind === 'normal' ? <Changed text="This phone is back to normal. The tablet didn’t change." undo="Put mine back" onUndo={() => { store.change({ phone: normal.before }, 'Your own page is back'); setHome({ text: 'Your own page is back.', id: null }); }} style={s.under} /> : null)} />;
  const dock = home ? null : <View style={{ paddingHorizontal: gutter, paddingTop: gaps.s6 }}><Pressable accessibilityRole="button" accessibilityLabel="Find a piece" onPress={() => app.open('find')} style={({ pressed }) => [s.search, s.door, { backgroundColor: skin.panel, borderColor: skin.tint2 }, pressed && st.pressed]} testID="cbk-find"><Icon name="search" size={21} color={skin.accent} /><T s={17} c="soft" style={st.fill}>{empty ? 'Find or add a piece' : 'Find a piece'}</T>{empty || !missing.length || roomy ? null : <T k="strong" s={16} c="accent">{`${missing.length} not here`}</T>}</Pressable></View>;
  return <AppFrame app={app} today={today} dock={dock} pages={{ find }} settings={<View style={s.none}><T k="strong" s={19}>Where everything is</T><Link label="Find a piece" after="chevron-right" onPress={() => app.open('find')} /></View>} />;
}
const s = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: gaps.s10, borderWidth: strokes.thin, borderRadius: radii.s16, paddingLeft: gaps.s16, paddingRight: gaps.s6, minHeight: sizes.s54 }, door: { paddingRight: gaps.s16, minHeight: sizes.s50 }, input: { flex: 1, minWidth: 0, minHeight: sizes.s50, outlineWidth: 0 } as object,
  filters: { flexDirection: 'row', gap: gaps.s6 }, filter: { flex: 1, borderRadius: radii.s18, paddingHorizontal: gaps.s14, paddingVertical: gaps.s8 }, fresh: { borderRadius: radii.s20, padding: gaps.s14, gap: gaps.s12 },
  heads: { minHeight: sizes.s26, gap: gaps.s8 }, col: { width: sizes.s54 }, item: { paddingVertical: gaps.s6, gap: gaps.s4 }, row: { flexDirection: 'row', alignItems: 'center', gap: gaps.s8, minHeight: sizes.s56 }, toggle: { width: sizes.s54, height: sizes.s48, borderRadius: radii.s14, borderWidth: strokes.thin, alignItems: 'center', justifyContent: 'center' }, show: { marginLeft: gaps.s14 }, none: { gap: gaps.s10, paddingVertical: gaps.s8 }, under: { marginTop: gaps.s8 },
});
