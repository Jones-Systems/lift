// 9. For a bigger rearrangement: every piece in one list beside the live page, with a line where the first screen ends.
import { useMemo, useRef, useState } from 'react';
import { PanResponder, Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { pieceIds, pieces, tabNames, type PieceId, type TabId } from './data';
import { AppFrame, PageShell, safeBottom, safeTop, useApp } from './frame';
import { Btn, Changed, Chip, Link, Pair, Rise, Round, Row, Slide, st, T, useKit } from './kit';
import { alwaysStays, apply, at, combine, differences, FULL, has, NORMAL, order, rows, same, sizeNames, step, type Arrangement, type Op, type Placed, type ScreenId } from './model';
import { Mini } from './preview';
import { Pieces } from './pieces';
import type { VersionProps } from './versions';

const ROW = 62;
/** Which pieces are whole on the first screen, from the heights the live page really has. */
export function fits(list: readonly Placed[], heights: Partial<Record<PieceId, number>>, room: number, gap: number, half: boolean): number {
  let y = 0, n = 0;
  for (const row of rows(list, (x) => !half || x.size !== 's' || x.id === 'workout' || x.id === 'week')) {
    const h = Math.max(...row.map((x) => heights[x.id] ?? 90)); if (y + h > room) break;
    n += row.length; y += h + gap;
  }
  return n;
}
function Grip({ id, onMove }: { id: PieceId; onMove: (id: PieceId, rows: number) => void }) {
  const { skin } = useKit(), from = useRef(0), move = useRef(onMove); move.current = onMove;
  const pan = useMemo(() => PanResponder.create({ onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true, onPanResponderTerminationRequest: () => false, onPanResponderGrant: () => { from.current = 0; }, onPanResponderMove: (_, g) => { const rows = Math.round(g.dy / ROW); if (rows !== from.current) { move.current(id, rows - from.current); from.current = rows; } } }), [id]);
  return <View {...pan.panHandlers} accessible={false} style={[s.grip, { touchAction: 'none', cursor: 'grab', userSelect: 'none' } as object]}><Icon name="grip-vertical" size={22} color={skin.soft} /></View>;
}
const shifted = [{ t: 'add', screen: 'today', id: 'squat', size: 'm', to: 1 }, { t: 'move', screen: 'today', id: 'shoulder', to: 2 }, { t: 'away', screen: 'today', id: 'walking' }] satisfies Op[];

export function V9({ state }: VersionProps) {
  const { skin, gutter, height, short, roomy, scale, gap } = useKit(), begin = state === 'full' ? FULL : NORMAL, changed = shifted.reduce<Arrangement>((a, op) => apply(a, op), NORMAL), app = useApp(state === 'later' ? changed : begin), { arr } = app;
  const [draft, setDraft] = useState<Arrangement>(['changed', 'leaving', 'unfinished'].includes(state) ? changed : arr), [open, setOpen] = useState(['editing', 'changed', 'leaving', 'tabs', 'full', 'full-open'].includes(state) && state !== 'full'), [part, setPart] = useState<ScreenId | 'tabs'>(state === 'tabs' ? 'tabs' : 'today'), [sel, setSel] = useState<PieceId | null>(state === 'changed' ? 'squat' : null), [leaving, setLeaving] = useState(state === 'leaving'), [unfinished, setUnfinished] = useState(state === 'unfinished');
  const [heights, setHeights] = useState<Partial<Record<string, number>>>({}), [note, setNote] = useState<{ text: string; before: Arrangement } | null>(null), [clash, setClash] = useState(state === 'phones');
  const screen: ScreenId = part === 'progress' ? 'progress' : 'today', room = height - (safeTop(short) + 60) - (short ? 74 : 72) - (64 + safeBottom(short)), hs = Object.fromEntries(draft[screen].map((x) => [x.id, heights[`${screen}:${x.id}:${x.size}`]]));
  const n = fits(draft[screen], hs, screen === 'progress' ? room + 72 : room, gap, !roomy), count = differences(arr, draft).length, act = (op: Op) => setDraft((d) => apply(d, op));
  const start = () => { setDraft(arr); setLeaving(false); setSel(null); setPart('today'); setOpen(true); };
  const keep = () => { setNote({ text: count === 1 ? '1 change kept.' : `${count} changes kept.`, before: arr }); app.set(draft, 'Arranged'); setOpen(false); setUnfinished(false); setLeaving(false); };
  const drag = (id: PieceId, rows: number) => setDraft((d) => apply(d, { t: 'move', screen, id, to: Math.max(0, at(d, screen, id) + rows) }));

  if (open) {
    const small = Math.min(0.42, (height * 0.3) / (room + 26)), tall = Math.round((room + 26) * small), away = pieceIds.filter((id) => !has(draft, screen, id) && id !== 'workout');
    const fold = <View style={s.fold} accessible accessibilityLabel={`The first screen ends here, after ${n} pieces`}><View style={[s.rule, { backgroundColor: skin.accent }]} /><T k="strong" s={16} c="accent">First screen ends</T><View style={[s.rule, { backgroundColor: skin.accent }]} /></View>;
    const cover = (
      <PageShell title="" back={count ? 'Leave' : 'Done'} onBack={() => (count ? setLeaving(true) : setOpen(false))} foot={leaving ? <Rise style={s.leave}><T k="strong">{`${count} ${count === 1 ? 'change isn’t' : 'changes aren’t'} kept yet.`}</T><Pair>{[<Btn key="k" label="Keep" onPress={keep} />, <Btn key="d" quiet label="Leave them" onPress={() => { setOpen(false); setLeaving(false); setUnfinished(true); }} />]}</Pair></Rise> : <Row><View style={st.fill}><Btn label={count ? `Keep ${count} ${count === 1 ? 'change' : 'changes'}` : 'No changes yet'} disabled={!count} onPress={keep} testID="cap-keep" /></View>{count ? <Btn quiet label="Start over" onPress={() => { setDraft(arr); setLeaving(false); }} /> : null}</Row>}>
        <Row wrap gap={6}>{(['today', 'progress', 'tabs'] as const).map((x) => <Chip key={x} radio label={x === 'tabs' ? 'Tabs' : x === 'today' ? 'Today' : 'Progress'} on={part === x} onPress={() => { setPart(x); setSel(null); }} />)}</Row>
        {part === 'tabs' ? <Tabs draft={draft} set={(tabs) => act({ t: 'tabs', tabs })} /> : <>
          <Row gap={18} style={s.top}>
            <Mini arr={draft} screen={screen} scale={small} height={tall} label={`${screen === 'today' ? 'Today' : 'Progress'}, as it will look`} onHeight={(id, h) => { const size = draft[screen].find((x) => x.id === id)?.size, key = `${screen}:${id}:${size}`; setHeights((was) => (was[key] === h ? was : { ...was, [key]: h })); }} />
            <View style={st.fill} accessibilityLiveRegion="polite"><T k="num" s={46} most={1.2}>{`${n} of ${draft[screen].length}`}</T><T c="soft">pieces fit before you scroll, on this phone{scale > 1 ? ' with larger text' : ''}.</T></View>
          </Row>
          <View>{draft[screen].map((x, i) => (
            <View key={x.id}>{i === n ? fold : null}
              <Slide style={[s.rowBox, sel === x.id && { backgroundColor: skin.tint }]}>
                <Row gap={2} style={s.row}><Grip id={x.id} onMove={drag} />
                  <Pressable accessibilityRole="button" accessibilityState={{ expanded: sel === x.id }} accessibilityLabel={`${pieces[x.id].name}, ${sizeNames[x.size]}. Press for choices`} onPress={() => setSel(sel === x.id ? null : x.id)} style={s.name}><T k="strong" s={17}>{pieces[x.id].name}</T><T s={16} c="soft">{sizeNames[x.size]}</T></Pressable>
                  <Round plain icon="chevron-up" label={`Move ${pieces[x.id].inline} up`} disabled={i === 0} onPress={() => act(step(draft, screen, x.id, -1))} /><Round plain icon="chevron-down" label={`Move ${pieces[x.id].inline} down`} disabled={i === draft[screen].length - 1} onPress={() => act(step(draft, screen, x.id, 1))} />
                </Row>
                {sel === x.id ? <Rise style={s.more}><Row wrap gap={6}>{order.map((size) => <Chip key={size} radio label={sizeNames[size]} on={x.size === size} onPress={() => act({ t: 'size', screen, id: x.id, size })} style={{ backgroundColor: x.size === size ? skin.accent : skin.panel }} />)}</Row>{alwaysStays(x.id, screen) ? <T s={16} c="soft">Always stays, so you can always start.</T> : <Link label="Put away" c="ink" onPress={() => { act({ t: 'away', screen, id: x.id }); setSel(null); }} />}</Rise> : null}
              </Slide>
            </View>
          ))}{n >= draft[screen].length ? fold : null}</View>
          {away.length ? <View style={s.away}><T k="strong">Put away</T><Row wrap gap={8}>{away.map((id) => <Chip key={id} icon="plus" label={pieces[id].name} spoken={`Add ${pieces[id].inline}`} onPress={() => { act({ t: 'add', screen, id, size: 'm', to: Math.max(1, n - 1) }); setSel(id); }} />)}</Row><T s={16} c="soft">Added pieces go in just above the line.</T></View> : null}
        </>}
      </PageShell>
    );
    return <AppFrame app={app} cover={cover} />;
  }
  const both = combine(NORMAL, changed, apply(apply(NORMAL, { t: 'add', screen: 'today', id: 'sleep', size: 's', to: 5 }), { t: 'size', screen: 'today', id: 'shoulder', size: 'm' }));
  const head = clash ? <View style={[s.head, { paddingHorizontal: gutter, backgroundColor: skin.mark }]}><T k="strong">Both phones changed Today.</T><T s={16}>Kept from both: Back squat and Sleep added, Walking put away.</T><T s={16}>Shoulder work: moved up here, made larger there.</T><Row wrap gap={18}><Link label="Do both" onPress={() => { setClash(false); setNote({ text: 'Both phones now match.', before: arr }); app.set(apply(both.result, { t: 'size', screen: 'today', id: 'shoulder', size: 'm' })); }} /><Link label="Look closer" c="ink" onPress={() => { setClash(false); setDraft(both.result); setOpen(true); }} /></Row></View>
    : unfinished ? <View style={[s.head, { paddingHorizontal: gutter, backgroundColor: skin.mark }]}><T k="strong">{`You left ${differences(arr, draft).length} changes unfinished.`}</T><Row wrap gap={18}><Link label="Carry on" onPress={() => { setOpen(true); setUnfinished(false); }} /><Link label="Forget them" c="ink" onPress={() => { setDraft(arr); setUnfinished(false); }} /></Row></View>
    : note ? <View style={{ paddingHorizontal: gutter, paddingBottom: 8 }}><Changed text={note.text} onUndo={() => { app.set(note.before); setNote(null); }} onClose={() => setNote(null)} /></View> : undefined;
  return <AppFrame app={app} head={app.tab === 'today' ? head : undefined} topRight={app.tab === 'today' || app.tab === 'progress' ? <Btn small quiet label="Arrange" onPress={() => { start(); setPart(app.tab === 'progress' ? 'progress' : 'today'); }} testID="cap-arrange" /> : undefined} today={<Pieces screen="today" arr={arr} />} />;
}
function Tabs({ draft, set }: { draft: Arrangement; set: (tabs: readonly TabId[]) => void }) {
  const move = (i: number, by: number) => { const t = [...draft.tabs]; [t[i], t[i + by]] = [t[i + by], t[i]]; set(t); }, rest = (['plan', 'coach', 'progress', 'history'] as const).filter((x) => !draft.tabs.includes(x));
  return <View style={s.tabs}><T c="soft">Left to right along the bottom. Settings and Start stay where they are.</T>{draft.tabs.map((x, i) => <Slide key={x}><Row gap={4} style={s.row}><T k="strong" s={18} style={st.fill}>{tabNames[x]}</T>{x === 'today' ? <T s={16} c="soft">Always first</T> : <><Round plain icon="chevron-up" label={`Move ${tabNames[x]} earlier`} disabled={i < 2} onPress={() => move(i, -1)} /><Round plain icon="chevron-down" label={`Move ${tabNames[x]} later`} disabled={i === draft.tabs.length - 1} onPress={() => move(i, 1)} /><Round plain icon="x" label={`Take ${tabNames[x]} out`} onPress={() => set(draft.tabs.filter((y) => y !== x))} /></>}</Row></Slide>)}<Row wrap gap={8}>{rest.map((x) => <Chip key={x} icon="plus" label={tabNames[x]} onPress={() => set([...draft.tabs, x])} />)}</Row>{same(draft, { ...draft, tabs: NORMAL.tabs }) ? null : <Link label="Tabs back to normal" icon="rotate-ccw" c="ink" onPress={() => set(NORMAL.tabs)} />}</View>;
}
const s = StyleSheet.create({
  grip: { width: 40, height: 48, alignItems: 'center', justifyContent: 'center' }, rowBox: { borderRadius: 18 }, row: { minHeight: ROW }, name: { flex: 1, minHeight: 48, justifyContent: 'center' }, more: { paddingHorizontal: 14, paddingBottom: 10, gap: 6 }, top: { alignItems: 'center' },
  fold: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 }, rule: { flex: 1, height: 2, borderRadius: 1 }, away: { gap: 10 }, leave: { gap: 10 }, head: { paddingTop: 10, paddingBottom: 6, gap: 2 }, tabs: { gap: 4 },
});
