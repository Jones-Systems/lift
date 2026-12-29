// 1. Press a piece and its own choices open right there. No edit mode: each change is kept as it happens, with Undo on the spot.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon, type IconName } from '../../shared/icons';
import { pieceIds, pieces, tabNames, type PieceId, type TabId } from './data';
import { AppFrame, useApp } from './frame';
import { Changed, Chip, Link, reveal, Rise, Round, Row, st, T, useKit, useReveal } from './kit';
import { alwaysStays, apply, at, FULL, has, normalPiece, normalScreen, NORMAL, order, rank, same, screenName, step, type Arrangement, type ScreenId } from './model';
import { pieceKey, Pieces } from './pieces';
import type { VersionProps } from './versions';
import { gaps, radii, sizes } from './tokens';

type Note = { id: PieceId; screen: ScreenId; text: string; before: Arrangement; /** Where a piece that was put away used to stand. */ gone?: number; other?: boolean; undo?: string };

function Tool({ icon, label, onPress, disabled }: { icon: IconName; label: string; onPress: () => void; disabled?: boolean }) {
  const { skin, roomy } = useKit();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress} style={({ pressed }) => [s.tool, roomy && s.toolRoomy, { backgroundColor: skin.panel }, disabled && st.off, pressed && st.pressed]}><Icon name={icon} size={22} color={skin.accent} /><T k="strong" s={16} most={1.2}>{label}</T></Pressable>;
}

const shifted = apply(NORMAL, { t: 'move', screen: 'today', id: 'shoulder', to: 1 });
export function V1({ state }: VersionProps) {
  const begin = state === 'full' ? FULL : state === 'later' || state === 'phones' ? apply(shifted, { t: 'size', screen: 'today', id: 'walking', size: 'm' }) : state === 'moved' ? shifted : NORMAL;
  const opened = state === 'start' || state === 'largest', app = useApp(begin), { arr } = app, { skin, radius, short } = useKit(), screen: ScreenId = app.tab === 'progress' ? 'progress' : 'today';
  const [sel, setSel] = useState<PieceId | null>(opened || state === 'choices' ? 'shoulder' : null), [hint, setHint] = useState(state === 'today' || state === 'empty' || (state === 'start' && !short)), [tabsOpen, setTabsOpen] = useState(state === 'tabs');
  const [note, setNote] = useState<Note | null>(state === 'moved' ? { id: 'shoulder', screen: 'today', text: 'Moved to second', before: NORMAL } : state === 'phones' ? { id: 'walking', screen: 'today', text: 'Made larger on your other phone this morning.', before: shifted, other: true } : null);
  const [clash, setClash] = useState(state === 'phones');
  useReveal(opened || state === 'choices' ? pieceKey('today', 'shoulder') : state === 'tabs' ? 'cap-tabs' : null, opened ? 'nearest' : 'center');
  const change = (id: PieceId, next: Arrangement, text: string, gone?: number) => { if (same(next, arr)) return; setHint(false); setNote({ id, screen, text, before: arr, gone }); app.set(next, text); if (gone === undefined) reveal(pieceKey(screen, id)); };
  const undo = () => { if (!note) return; app.set(note.before, 'Undone'); if (note.gone === undefined) reveal(pieceKey(note.screen, note.id)); setNote(null); };

  const choices = (id: PieceId) => {
    const placed = arr[screen][at(arr, screen, id)], i = at(arr, screen, id), n = order.indexOf(placed.size), other: ScreenId = screen === 'today' ? 'progress' : 'today', usual = normalPiece(arr, screen, id);
    const size = (by: 1 | -1) => change(id, apply(arr, { t: 'size', screen, id, size: order[n + by] }), by > 0 ? 'Made larger' : 'Made smaller');
    const move = (by: 1 | -1) => change(id, apply(arr, step(arr, screen, id, by)), `Moved to ${rank(i + by)}`);
    return (
      <Rise style={[s.choices, { backgroundColor: skin.tint, borderRadius: radius }]} testID="cap-choices">
        <Row gap={8} wrap><Tool icon="chevron-up" label="Up" disabled={i === 0} onPress={() => move(-1)} /><Tool icon="chevron-down" label="Down" disabled={i === arr[screen].length - 1} onPress={() => move(1)} /><Tool icon="minus" label="Smaller" disabled={n === 0} onPress={() => size(-1)} /><Tool icon="plus" label="Larger" disabled={n === 2} onPress={() => size(1)} /></Row>
        {note?.id === id && note.screen === screen ? <Changed text={note.text} onUndo={undo} /> : null}
        <Row wrap gap={18}>
          {alwaysStays(id, screen) ? <T s={16} c="soft">This one always stays, so you can always start.</T> : <Link label="Put away" c="ink" onPress={() => { setSel(null); change(id, apply(arr, { t: 'away', screen, id }), `${pieces[id].name} is put away.`, i); }} />}
          {has(arr, other, id) || id === 'workout' ? null : <Link label={`Also on ${screenName(other)}`} c="ink" onPress={() => { setNote({ id, screen, text: `Added to the top of ${screenName(other)} too`, before: arr }); app.set(apply(arr, { t: 'add', screen: other, id, size: 'm', to: 1 })); }} />}
          {has(NORMAL, screen, id) && !same(usual, arr) ? <Link label="Back to normal" c="ink" onPress={() => change(id, usual, 'Back to how it came')} /> : null}
          <Link label="Done" onPress={() => setSel(null)} />
        </Row>
      </Rise>
    );
  };

  const away = pieceIds.filter((id) => !has(arr, screen, id) && id !== 'workout');
  const setTabs = (tabs: readonly TabId[]) => app.set(apply(arr, { t: 'tabs', tabs }), 'Tabs changed');
  const page = (
    <View style={s.page}>
      <Pieces screen={screen} arr={arr} onPiece={(id) => { setSel(sel === id ? null : id); setHint(false); if (sel !== id) reveal(pieceKey(screen, id), 90); }} grow={sel} label={(id) => `${pieces[id].name}. Press to change it`}
        insert={note?.gone !== undefined && note.screen === screen ? { at: note.gone, node: <Changed text={note.text} onUndo={undo} onClose={() => setNote(null)} /> } : null}
        under={({ id }, i) => (hint && i === 0 && sel !== id ? <Row style={s.hint}><T c="soft" style={st.fill}>Press any piece to move it, resize it or put it away.</T><Round icon="x" label="Close this tip" plain size={44} onPress={() => setHint(false)} /></Row> : sel === id ? choices(id) : note?.id === id && note.screen === screen && note.gone === undefined ? <Changed text={note.text} onUndo={undo} style={s.under} />
          : clash && id === 'shoulder' ? <View style={[s.clash, { backgroundColor: skin.mark }]}><T s={16}>You moved this up here. Your other phone put it away. It stays until you say.</T><Row wrap gap={18}><Link label="Keep it" onPress={() => setClash(false)} /><Link label="Put it away" c="ink" onPress={() => { setClash(false); change(id, apply(arr, { t: 'away', screen, id }), 'Shoulder work is put away on both phones.', at(arr, screen, id)); }} /></Row></View> : null)} />
      <View style={s.foot}>
        {away.length ? <><T k="strong" s={17}>{`Not on ${screenName(screen)}`}</T><Row wrap gap={8}>{away.map((id) => <Chip key={id} icon="plus" label={pieces[id].name} spoken={`Add ${pieces[id].inline} here`} onPress={() => { change(id, apply(arr, { t: 'add', screen, id, size: 'm', to: 99 }), 'Added here, at the end'); setSel(id); }} />)}</Row></> : null}
        <Row wrap gap={22}>
          <Link label={tabsOpen ? 'Done with tabs' : 'Change the tabs'} c="ink" after={tabsOpen ? 'chevron-up' : 'chevron-down'} onPress={() => { setTabsOpen(!tabsOpen); if (!tabsOpen) reveal('cap-tabs', 120); }} />
          {same(normalScreen(arr, screen), arr) ? null : <Link label={`${screenName(screen)} back to normal`} c="ink" icon="rotate-ccw" onPress={() => { const first = NORMAL[screen][0].id; setSel(null); setNote({ id: first, screen, text: `${screenName(screen)} is back to how it came.`, before: arr }); app.set(normalScreen(arr, screen)); reveal(pieceKey(screen, first)); }} />}
        </Row>
        {tabsOpen ? <View nativeID="cap-tabs"><Rise style={s.tabs}>{arr.tabs.map((tab, i) => <Row key={tab} gap={6}><T k="strong" style={st.fill}>{tabNames[tab]}</T>{tab === 'today' ? <T s={16} c="soft">Always first</T> : <><Round icon="chevron-left" label={`Move ${tabNames[tab]} left`} disabled={i < 2} onPress={() => { const t = [...arr.tabs]; [t[i - 1], t[i]] = [t[i], t[i - 1]]; setTabs(t); }} /><Round icon="chevron-right" label={`Move ${tabNames[tab]} right`} disabled={i === arr.tabs.length - 1} onPress={() => { const t = [...arr.tabs]; [t[i + 1], t[i]] = [t[i], t[i + 1]]; setTabs(t); }} /><Round icon="x" label={`Take ${tabNames[tab]} out`} onPress={() => setTabs(arr.tabs.filter((x) => x !== tab))} /></>}</Row>)}
          <Row wrap>{(['plan', 'coach', 'progress', 'history'] as const).filter((x) => !arr.tabs.includes(x)).map((x) => <Chip key={x} icon="plus" label={tabNames[x]} onPress={() => setTabs([...arr.tabs, x])} />)}{app.canUndo ? <Link label="Undo" icon="undo-2" c="ink" onPress={app.undo} /> : null}</Row></Rise></View> : null}
      </View>
    </View>
  );
  return <AppFrame app={app} today={undefined} {...(screen === 'today' ? { today: page } : { progress: page })} />;
}
const s = StyleSheet.create({
  page: { gap: gaps.s14 }, hint: { marginTop: gaps.s4 }, choices: { padding: gaps.s12, gap: gaps.s10, marginTop: gaps.s10 }, under: { marginTop: gaps.s6 }, clash: { borderRadius: radii.s18, padding: gaps.s14, paddingBottom: gaps.s6, marginTop: gaps.s6, gap: gaps.s2 },
  tool: { flex: 1, minHeight: sizes.s64, borderRadius: radii.s16, alignItems: 'center', justifyContent: 'center', gap: gaps.s4 }, toolRoomy: { flexBasis: '45%' }, foot: { paddingHorizontal: gaps.s20, paddingTop: gaps.s14, gap: gaps.s12 }, tabs: { gap: gaps.s6 },
});
