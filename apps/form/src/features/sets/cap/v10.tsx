// 10. Three saved pages, like the memory buttons on a car seat. Press one and the page goes there. Set it how you like, then save it to a button.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { pieceIds, pieces, type PieceId } from './data';
import { AppFrame, useApp } from './frame';
import { Aside, Btn, Changed, Chip, Link, Pair, Panel, reveal, Rise, Round, Row, st, T, useKit, useReveal } from './kit';
import { alwaysStays, apply, at, differences, FULL, has, leads, NORMAL, order, same, step, type Arrangement, type Placed } from './model';
import { pieceKey, Pieces } from './pieces';
import type { VersionProps } from './versions';
import { gaps, radii, sizes, strokes } from './tokens';

const p = (text: string): Placed[] => text.split(' ').map((x) => { const [id, size] = x.split(':'); return { id, size } as Placed; });
const names = ['Training', 'Rest day', 'Short on time'] as const;
/** Numbers first, two by two. */
const training: Arrangement = { ...NORMAL, today: p('workout:m week:m squat:s shoulder:s last:s next:s sleep:s count:s') };
const sample: readonly Arrangement[] = [training, { ...NORMAL, today: p('walking:l week:m sleep:s balance:s goal:m workout:s') }, { ...NORMAL, today: p('workout:l shoulder:s next:s') }];

export function V10({ state }: VersionProps) {
  const { skin, gutter, empty, roomy, short } = useKit(), [slots, setSlots] = useState<readonly (Arrangement | null)[]>(empty ? [NORMAL, null, null] : state === 'full' ? [FULL, sample[1], sample[2]] : sample), [on, setOn] = useState(state === 'rest' ? 1 : state === 'short' ? 2 : 0);
  const altered = apply(apply(training, { t: 'add', screen: 'today', id: 'balance', size: 'm', to: 1 }), { t: 'away', screen: 'today', id: 'sleep' }), app = useApp(state === 'changed' ? altered : slots[on] ?? NORMAL), { arr } = app;
  const [adjusting, setAdjusting] = useState(state === 'adjusting'), [last, setLast] = useState<PieceId>('week'), [saving, setSaving] = useState(state === 'saving'), [bare, setBare] = useState<number | null>(null), [ask, setAsk] = useState(state === 'ask'), [clash, setClash] = useState(state === 'phones');
  const [note, setNote] = useState<{ text: string; slots: typeof slots; on: number; arr: Arrangement } | null>(null), saved = slots[on], dirty = !!saved && !same({ ...saved, look: arr.look }, arr), count = saved ? differences(saved, arr).length : 0;
  const recall = (i: number) => { const to = slots[i]; setAsk(false); setSaving(false); if (!to) { setBare(i); return; } setBare(null); if (dirty) setNote({ text: `Unsaved changes to ${names[on]} were left behind.`, slots, on, arr }); else setNote(null); setOn(i); app.set({ ...to, look: arr.look }, names[i]); reveal(pieceKey('today', to.today[0].id), 60, 'end'); };
  const save = (i: number) => { setNote({ text: slots[i] && i !== on ? `Saved over ${names[i]}.` : `Saved to ${names[i]}.`, slots, on, arr }); setSlots(slots.map((x, n) => (n === i ? arr : x))); setOn(i); setSaving(false); setAdjusting(false); setBare(null); };
  const undo = () => { if (!note) return; setSlots(note.slots); setOn(note.on); app.set(note.arr); setNote(null); };
  const touch = (id: PieceId, next: Arrangement) => { app.set(next); setLast(id); if (has(next, 'today', id)) reveal(pieceKey('today', id)); };

  const tall = !short && !roomy, rest = leads(arr) ? skin.panel : skin.tint;
  const head = (
    <View style={[s.head, { backgroundColor: leads(arr) ? skin.calm : skin.bg, paddingHorizontal: gutter }]}>
      <View style={[roomy ? s.column : st.row, s.keys]} accessibilityRole="radiogroup" accessibilityLabel="Saved pages">{names.map((name, i) => <Pressable key={name} testID={`cap-slot-${i}`} accessibilityRole="radio" accessibilityState={{ checked: on === i }} accessibilityLabel={`${name}${slots[i] ? '' : ', empty'}`} onPress={() => recall(i)} style={({ pressed }) => [s.key, !roomy && { flexGrow: i === 2 ? 1.35 : 1, flexBasis: 0 }, tall && s.tall, { backgroundColor: on === i ? skin.accent : slots[i] ? rest : 'transparent', borderColor: on === i ? skin.accent : slots[i] ? rest : skin.tint2 }, pressed && st.pressed]}><T k="strong" s={16} c={on === i ? 'onAccent' : slots[i] ? 'ink' : 'soft'} center>{name}</T>{tall ? <T s={16} c={on === i ? 'onAccent' : 'soft'} center>{slots[i] ? `${slots[i]?.today.length} pieces` : 'Empty'}</T> : null}</Pressable>)}</View>
      {bare !== null ? <Rise style={s.bar}><T style={st.fill}>{`Nothing is saved to ${names[bare]} yet.`}</T><Btn small label="Save this page" onPress={() => save(bare)} /></Rise>
        : ask ? <Rise style={s.ask}><T k="strong">No workout is planned today. Show Rest day?</T><Pair>{[<Btn key="y" small label="Show it" onPress={() => recall(1)} />, <Btn key="n" small quiet label="Stay here" onPress={() => setAsk(false)} />]}</Pair></Rise>
        : clash ? <Rise style={s.ask}><T k="strong">Training was saved on both phones.</T><T s={16}>Here: Balance added. Other phone: From Coach added. Nothing was lost.</T><Row wrap gap={18}><Link label="Put both on it" onPress={() => { setClash(false); const next = apply(apply(arr, { t: 'add', screen: 'today', id: 'balance', size: 'm', to: 1 }), { t: 'add', screen: 'today', id: 'coach', size: 'm', to: 3 }); setNote({ text: 'Training has Balance and From Coach, on both phones.', slots, on, arr }); setSlots(slots.map((x, n) => (n === 0 ? next : x))); app.set(next); }} /><Link label="Keep this phone’s" c="ink" onPress={() => { setClash(false); setNote({ text: 'This phone’s Training is on both.', slots, on, arr }); }} /></Row></Rise>
        : note ? <Changed text={note.text} onUndo={undo} onClose={() => setNote(null)} /> : null}
    </View>
  );
  useReveal(state === 'adjusting' ? pieceKey('today', 'week') : null);
  const i = at(arr, 'today', last), size = i >= 0 ? order.indexOf(arr.today[i].size) : 0;
  const panel = saving ? (
    <Panel><T k="title" s={21}>Save this page to which button?</T><Row wrap gap={8}>{names.map((name, n) => <Chip key={name} label={slots[n] ? name : `${name} (empty)`} onPress={() => save(n)} />)}</Row><T s={16} c="soft">It replaces what that button held. You can undo it.</T><Link label="Not yet" c="ink" onPress={() => setSaving(false)} /></Panel>
  ) : adjusting ? (
    <Panel>
      {i >= 0 ? <><Row><T k="title" s={21} style={st.fill}>{pieces[last].name}</T><Round plain icon="x" label="Close" onPress={() => setAdjusting(false)} testID="cap-close" /></Row><Row wrap gap={8}>{([['chevron-up', 'up', i === 0, step(arr, 'today', last, -1)], ['chevron-down', 'down', i === arr.today.length - 1, step(arr, 'today', last, 1)]] as const).map(([icon, way, off, op]) => <Round key={way} size={50} icon={icon} label={`Move ${pieces[last].inline} ${way}`} disabled={off} onPress={() => touch(last, apply(arr, op))} />)}
        {([['minus', 'smaller', size === 0, -1], ['plus', 'larger', size === 2, 1]] as const).map(([icon, way, off, by]) => <Round key={way} size={50} icon={icon} label={`Make ${pieces[last].inline} ${way}`} disabled={off} onPress={() => touch(last, apply(arr, { t: 'size', screen: 'today', id: last, size: order[size + by] }))} />)}
        {alwaysStays(last) ? <T s={16} c="soft" style={st.shrink}>Always stays</T> : <Btn small quiet label="Put away" onPress={() => { const next = arr.today[i + 1] ?? arr.today[i - 1]; app.set(apply(arr, { t: 'away', screen: 'today', id: last })); if (next) { setLast(next.id); reveal(pieceKey('today', next.id)); } }} />}</Row></> : null}
      <Aside>{[...arr.today.map((x) => x.id), ...pieceIds.filter((id) => !has(arr, 'today', id))].map((id) => { const here = has(arr, 'today', id); return <Chip key={id} on={id === last} icon={here ? undefined : 'plus'} label={pieces[id].name} spoken={here ? `Choose ${pieces[id].inline}` : `Add ${pieces[id].inline}`} onPress={() => { if (here) { setLast(id); reveal(pieceKey('today', id)); } else touch(id, apply(arr, { t: 'add', screen: 'today', id, size: 'm', to: Math.min(i + 1, arr.today.length) })); }} />; })}</Aside>
      <T s={16} c="soft">On this page first, then more to add.</T>
    </Panel>
  ) : null;
  const dock = saving || (!dirty && !adjusting) ? null : <Row style={[s.dock, { backgroundColor: skin.panel, paddingHorizontal: gutter }]}>{dirty ? <><View style={st.fill}><Btn small label={roomy ? 'Save' : `Save to ${names[on]}`} onPress={() => save(on)} testID="cap-save" /></View><Btn small quiet label="Other" onPress={() => { setSaving(true); setAdjusting(false); }} /><Btn small quiet label="Undo all" onPress={() => { if (!saved) return; setNote({ text: `Back to the saved ${names[on]}.`, slots, on, arr }); app.set({ ...saved, look: arr.look }); setAdjusting(false); }} /></> : <View style={st.fill}><Btn small quiet label="Done" onPress={() => setAdjusting(false)} /></View>}</Row>;
  const page = <View style={s.page}><Pieces screen="today" arr={arr} ring={adjusting && i >= 0 ? [last] : undefined} />{adjusting ? null : <Row wrap style={{ paddingHorizontal: gutter }} gap={20}><Link label="Change this page" icon="settings-2" onPress={() => { setAdjusting(true); setNote(null); setLast(arr.today[Math.min(1, arr.today.length - 1)].id); }} testID="cap-adjust" />{dirty ? <T s={16} c="soft">{`${count} not saved`}</T> : null}</Row>}</View>;
  return <AppFrame app={app} head={app.tab === 'today' ? head : undefined} today={page} panel={app.tab === 'today' ? panel : null} dock={app.tab === 'today' ? dock : null} start={!panel} tabs={!adjusting} />;
}
const s = StyleSheet.create({ head: { gap: gaps.s8, paddingBottom: gaps.s12, zIndex: 2 }, keys: { gap: gaps.s8 }, column: { flexDirection: 'column' }, tall: { minHeight: sizes.s84, borderRadius: radii.s20 }, key: { minHeight: sizes.s52, borderRadius: radii.s16, borderWidth: strokes.thin, alignItems: 'center', justifyContent: 'center', paddingHorizontal: gaps.s6 }, bar: { flexDirection: 'row', alignItems: 'center', gap: gaps.s10 }, ask: { gap: gaps.s8, paddingTop: gaps.s4 }, dock: { paddingVertical: gaps.s10, gap: gaps.s8 }, page: { gap: gaps.s12 } });
