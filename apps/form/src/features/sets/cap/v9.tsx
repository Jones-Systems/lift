// 9. For a bigger rearrangement: the live page at half size, with a line where your first screen ends. Press or drag a piece there; its tools stand beside it.
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { PanResponder, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Icon, type IconName } from '../../shared/icons';
import { pieceIds, pieces, tabNames, type PieceId, type TabId } from './data';
import { AppFrame, safeBottom, safeTop, useApp } from './frame';
import { Btn, Changed, Chip, Link, Pair, Rise, Round, Row, Slide, st, T, useKit } from './kit';
import { alwaysStays, apply, at, combine, differences, FULL, has, NORMAL, order, rows, same, step, type Arrangement, type Op, type Placed, type ScreenId } from './model';
import { Mini } from './preview';
import { Pieces } from './pieces';
import { opening, type VersionProps } from './versions';
import { fades, gaps, radii, sizes } from './tokens';

const TOP = 26;
/** How many pieces are whole on the first screen, and how tall the page is, from the heights the live page really has. */
export function measure(list: readonly Placed[], heights: Partial<Record<PieceId, number>>, room: number, gap: number, half: boolean): { fit: number; tall: number } {
  let y = 0, fit = 0, open = true;
  for (const row of rows(list, (x) => !half || x.size !== 's' || x.id === 'workout' || x.id === 'week')) {
    const h = Math.max(...row.map((x) => heights[x.id] ?? 90)); if (y + h > room) open = false;
    if (open) fit += row.length; y += h + gap;
  }
  return { fit, tall: Math.max(0, y - gap) };
}
/** The handle on the picked piece. Up and Down beside the page do the same. */
function Grip({ onMove, reach }: { onMove: (by: -1 | 1) => void; /** How far a finger goes before the piece trades places. */ reach: number }) {
  const { skin } = useKit(), from = useRef(0), now = useRef({ onMove, reach }); now.current = { onMove, reach };
  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true, onPanResponderTerminationRequest: () => false, onPanResponderGrant: () => { from.current = 0; },
    onPanResponderMove: (_, g) => { const gone = g.dy - from.current, { reach: r, onMove: move } = now.current; if (Math.abs(gone) >= r) { const by = gone > 0 ? 1 : -1; from.current += by * r; move(by); } },
  }), []);
  return <View {...pan.panHandlers} accessible={false} style={[s.grip, { backgroundColor: skin.accent, touchAction: 'none', cursor: 'grab', userSelect: 'none' } as object]}><Icon name="grip-vertical" size={36} color={skin.onAccent} /></View>;
}
function Tool({ icon, label, onPress, disabled }: { icon: IconName; label: string; onPress: () => void; disabled?: boolean }) {
  const { skin, short } = useKit();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress} style={({ pressed }) => [s.tool, { backgroundColor: skin.tint, minHeight: short ? 48 : 56 }, disabled && st.off, pressed && st.pressed]}><Icon name={icon} size={20} color={skin.accent} /><T k="strong" s={16} most={1.15}>{label}</T></Pressable>;
}
const shifted = ([{ t: 'add', screen: 'today', id: 'squat', size: 'm', to: 1 }, { t: 'move', screen: 'today', id: 'shoulder', to: 2 }, { t: 'away', screen: 'today', id: 'walking' }] satisfies Op[]).reduce<Arrangement>((a, op) => apply(a, op), NORMAL);

export function V9({ state }: VersionProps) {
  const { skin, gutter, height, width, short, roomy, scale, gap } = useKit(), app = useApp(state === 'later' ? shifted : state === 'full' ? FULL : NORMAL), { arr } = app;
  const [draft, setDraft] = useState<Arrangement>(['changed', 'leaving', 'unfinished'].includes(state) ? shifted : arr), [open, setOpen] = useState(opening(state) || ['editing', 'changed', 'leaving', 'tabs'].includes(state)), [part, setPart] = useState<ScreenId | 'tabs'>(state === 'tabs' ? 'tabs' : 'today'), [sel, setSel] = useState<PieceId | null>(state === 'changed' ? 'squat' : null), [leaving, setLeaving] = useState(state === 'leaving'), [unfinished, setUnfinished] = useState(state === 'unfinished');
  const [heights, setHeights] = useState<Partial<Record<string, number>>>({}), [note, setNote] = useState<{ text: string; before: Arrangement } | null>(null), [clash, setClash] = useState(state === 'phones');
  const screen: ScreenId = part === 'progress' ? 'progress' : 'today', bars = safeTop(short) + 54 + 58 + safeBottom(short) + 6, room = height - bars - (screen === 'today' ? (roomy ? 142 : 72) : 0);
  const { fit, tall } = measure(draft[screen], Object.fromEntries(draft[screen].map((x) => [x.id, heights[`${screen}:${x.id}:${x.size}`]])), room, gap, !roomy), count = differences(arr, draft).length, act = (op: Op) => setDraft((d) => apply(d, op));
  const start = (where: ScreenId) => { setDraft(arr); setLeaving(false); setSel(null); setPart(where); setOpen(true); };
  const keep = () => { setNote({ text: count === 1 ? '1 change kept.' : `${count} changes kept.`, before: arr }); app.set(draft, 'Arranged'); setOpen(false); setUnfinished(false); setLeaving(false); };

  if (open) {
    const mini = Math.min(0.6, (width - gutter * 2 - 134) / width), placed = draft[screen].find((x) => x.id === sel), i = sel ? at(draft, screen, sel) : -1, n = placed ? order.indexOf(placed.size) : 0, away = pieceIds.filter((id) => !has(draft, screen, id) && id !== 'workout'), foldAt = (TOP + room) * mini;
    const move = (by: -1 | 1) => { if (sel) setDraft((d) => apply(d, step(d, screen, sel, by))); }, size = (by: -1 | 1) => { if (sel) act({ t: 'size', screen, id: sel, size: order[n + by] }); };
    const cover = (
      <View style={[st.fill, { backgroundColor: skin.bg }]}>
        <Row style={{ paddingTop: safeTop(short), paddingHorizontal: gutter - 6 }}><Link label={count ? 'Leave' : 'Done'} icon="chevron-left" c="ink" onPress={() => (count ? setLeaving(true) : setOpen(false))} testID="cap-leave" /></Row>
        <Row wrap gap={6} style={{ paddingHorizontal: gutter, paddingBottom: gaps.s10 }}>{(['today', 'progress', 'tabs'] as const).map((x) => <Chip key={x} radio label={x === 'tabs' ? 'Tabs' : x === 'today' ? 'Today' : 'Progress'} on={part === x} onPress={() => { setPart(x); setSel(null); }} />)}</Row>
        {part === 'tabs' ? <ScrollView style={st.fill} contentContainerStyle={{ paddingHorizontal: gutter }}><Tabs draft={draft} set={(tabs) => act({ t: 'tabs', tabs })} /></ScrollView> : (
          <View style={[st.fill, s.desk, { paddingLeft: gutter - 4, paddingRight: gutter }]}>
            <ScrollView style={[st.grow, { width: width * mini + 8 }]} contentContainerStyle={s.paper} showsVerticalScrollIndicator={false}>
              <Mini arr={draft} screen={screen} scale={mini} from={width} height={Math.max((TOP + tall + 22) * mini, foldAt + 34)} label="" onPiece={(id) => setSel(sel === id ? null : id)} ring={sel ? [sel] : undefined}
                onHeight={(id, h) => { const key = `${screen}:${id}:${draft[screen].find((x) => x.id === id)?.size}`; setHeights((was) => (was[key] === h ? was : { ...was, [key]: h })); }}
                around={({ id }, body): ReactNode => (id === sel ? <View>{body}<Grip onMove={move} reach={34} /></View> : body)}>
                <View pointerEvents="none" style={[s.fold, { top: foldAt }]}><View style={[s.rule, { backgroundColor: skin.accent }]} /><View style={[st.fill, s.veil, { backgroundColor: skin.bg }]} /></View>
              </Mini>
            </ScrollView>
            <View style={[st.fill, s.side]}>
              {placed ? <Rise key={placed.id} style={s.tools}><T k="strong" s={17} most={1.15}>{pieces[placed.id].name}</T><Tool icon="chevron-up" label="Up" disabled={i === 0} onPress={() => move(-1)} /><Tool icon="chevron-down" label="Down" disabled={i === draft[screen].length - 1} onPress={() => move(1)} /><Tool icon="plus" label="Larger" disabled={n === 2} onPress={() => size(1)} /><Tool icon="minus" label="Smaller" disabled={n === 0} onPress={() => size(-1)} />{alwaysStays(placed.id, screen) ? <T s={16} c="soft" most={1.15}>Always stays, so you can always start.</T> : <Tool icon="x" label="Put away" onPress={() => { act({ t: 'away', screen, id: placed.id }); setSel(null); }} />}</Rise>
                : <View style={s.tools} accessibilityLiveRegion="polite"><T k="num" s={roomy || draft[screen].length > 9 ? 33 : 44} most={1.1}>{`${fit} of ${draft[screen].length}`}</T><T s={16} c="soft" most={1.15}>{`fit above the line, before you scroll${scale > 1 ? ', at your text size' : ''}.`}</T><T s={16} most={1.15} style={s.tip}>Press a piece to pick it up.</T></View>}
            </View>
          </View>
        )}
        <View style={[s.foot, { backgroundColor: skin.panel, boxShadow: skin.shadow, paddingBottom: safeBottom(short) + 8 }]}>
          {part !== 'tabs' && away.length && !leaving ? <ScrollView {...({ dataSet: { side: '1' } } as object)} horizontal showsHorizontalScrollIndicator={false} style={st.grow} contentContainerStyle={{ gap: gaps.s8, paddingHorizontal: gutter }}>{away.map((id) => <Chip key={id} icon="plus" label={pieces[id].name} spoken={`Add ${pieces[id].inline}`} onPress={() => { act({ t: 'add', screen, id, size: 'm', to: i >= 0 ? i + 1 : Math.max(1, fit - 1) }); setSel(id); }} />)}</ScrollView> : null}
          <View style={{ paddingHorizontal: gutter }}>{leaving ? <Rise style={s.leave}><T k="strong">{`${count} ${count === 1 ? 'change isn’t' : 'changes aren’t'} kept yet.`}</T><Pair>{[<Btn key="k" label="Keep" onPress={keep} />, <Btn key="d" quiet label="Leave them" onPress={() => { setOpen(false); setLeaving(false); setUnfinished(true); }} />]}</Pair></Rise>
            : <Row><View style={st.fill}><Btn label={count ? `Keep ${count} ${count === 1 ? 'change' : 'changes'}` : 'No changes yet'} disabled={!count} onPress={keep} testID="cap-keep" /></View>{count ? <Btn quiet label="Start over" onPress={() => { setDraft(arr); setLeaving(false); setSel(null); }} /> : null}</Row>}</View>
        </View>
      </View>
    );
    return <AppFrame app={app} cover={cover} />;
  }
  const both = combine(NORMAL, shifted, apply(apply(NORMAL, { t: 'add', screen: 'today', id: 'sleep', size: 's', to: 5 }), { t: 'size', screen: 'today', id: 'shoulder', size: 'm' })).result;
  const band = (children: ReactNode) => <View style={{ paddingHorizontal: gutter - 6, paddingBottom: gaps.s10, backgroundColor: skin.calm }}><View style={[s.head, { backgroundColor: skin.mark }]}>{children}</View></View>;
  const head = clash ? band(<><T k="strong">Both phones changed Today.</T><T s={16}>Kept from both: Back squat and Sleep added, Walking put away.</T><T s={16}>Shoulder work moved up here and was made larger there.</T><Row wrap gap={18}><Link label="Do both" onPress={() => { setClash(false); setNote({ text: 'Both phones now match.', before: arr }); app.set(apply(both, { t: 'size', screen: 'today', id: 'shoulder', size: 'm' })); }} /><Link label="Look closer" c="ink" onPress={() => { setClash(false); setDraft(both); setOpen(true); }} /></Row></>)
    : unfinished ? band(<><T k="strong">{count === 1 ? 'You left one change unfinished.' : `You left ${count} changes unfinished.`}</T><Row wrap gap={18}><Link label="Carry on" onPress={() => { setOpen(true); setUnfinished(false); }} /><Link label="Forget them" c="ink" onPress={() => { setDraft(arr); setUnfinished(false); }} /></Row></>)
    : note ? <View style={{ paddingHorizontal: gutter, paddingBottom: gaps.s8, backgroundColor: skin.calm }}><Changed text={note.text} onUndo={() => { app.set(note.before); setNote(null); }} onClose={() => setNote(null)} style={{ backgroundColor: skin.panel }} /></View> : undefined;
  return <AppFrame app={app} head={app.tab === 'today' ? head : undefined} topRight={app.tab === 'today' || app.tab === 'progress' ? <Btn small quiet label="Arrange" onPress={() => start(app.tab === 'progress' ? 'progress' : 'today')} testID="cap-arrange" /> : undefined} today={<Pieces screen="today" arr={arr} />} />;
}
function Tabs({ draft, set }: { draft: Arrangement; set: (tabs: readonly TabId[]) => void }) {
  const move = (i: number, by: number) => { const t = [...draft.tabs]; [t[i], t[i + by]] = [t[i + by], t[i]]; set(t); }, rest = (['plan', 'coach', 'progress', 'history'] as const).filter((x) => !draft.tabs.includes(x));
  return <View style={s.tabs}><T c="soft">Left to right along the bottom. Settings and Start stay where they are.</T>{draft.tabs.map((x, i) => <Slide key={x}><Row gap={4} style={s.row}><T k="strong" s={18} style={st.fill}>{tabNames[x]}</T>{x === 'today' ? <T s={16} c="soft">Always first</T> : <><Round plain icon="chevron-up" label={`Move ${tabNames[x]} earlier`} disabled={i < 2} onPress={() => move(i, -1)} /><Round plain icon="chevron-down" label={`Move ${tabNames[x]} later`} disabled={i === draft.tabs.length - 1} onPress={() => move(i, 1)} /><Round plain icon="x" label={`Take ${tabNames[x]} out`} onPress={() => set(draft.tabs.filter((y) => y !== x))} /></>}</Row></Slide>)}<Row wrap gap={8}>{rest.map((x) => <Chip key={x} icon="plus" label={tabNames[x]} onPress={() => set([...draft.tabs, x])} />)}</Row>{same(draft, { ...draft, tabs: NORMAL.tabs }) ? null : <Link label="Tabs back to normal" icon="rotate-ccw" c="ink" onPress={() => set(NORMAL.tabs)} />}</View>;
}
const s = StyleSheet.create({
  grip: { position: 'absolute', right: -gaps.s16, top: -gaps.s16, width: sizes.s78, height: sizes.s78, borderRadius: radii.s39, alignItems: 'center', justifyContent: 'center' }, tool: { borderRadius: radii.s16, flexDirection: 'row', alignItems: 'center', gap: gaps.s6, paddingHorizontal: gaps.s10 }, desk: { flexDirection: 'row', gap: gaps.s12 }, paper: { padding: gaps.s4, paddingBottom: gaps.s24 }, side: { paddingTop: gaps.s4 }, tools: { gap: gaps.s7 }, tip: { marginTop: gaps.s10 },
  fold: { position: 'absolute', left: 0, right: 0, bottom: 0 }, rule: { height: sizes.s2 }, veil: { opacity: fades.p55 }, foot: { borderTopLeftRadius: radii.s26, borderTopRightRadius: radii.s26, paddingTop: gaps.s12, gap: gaps.s12 }, leave: { gap: gaps.s10 }, head: { padding: gaps.s16, paddingBottom: gaps.s4, borderRadius: radii.s20, gap: gaps.s2 }, tabs: { gap: gaps.s4, paddingBottom: gaps.s20 }, row: { minHeight: sizes.s58 },
});
